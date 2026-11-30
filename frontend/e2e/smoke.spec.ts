import { expect, test, type Page } from "@playwright/test";

const API = "http://api.legalyst.test";

const CANDIDATES = [
  {
    kode: "10794",
    judul: "Industri Makanan Ringan Lainnya",
    deskripsi: "Pembuatan keripik, kerupuk dan makanan ringan sejenis.",
    score: 0.91,
    risk_tier: "menengah rendah",
  },
  {
    kode: "47241",
    judul: "Perdagangan Eceran Roti, Kue Kering, Serta Kue Basah",
    deskripsi: "Penjualan eceran roti dan kue.",
    score: 0.62,
    risk_tier: "rendah",
  },
];

const OBLIGATIONS = [
  {
    obligation_id: "OSS-001",
    track: "OSS",
    title: "Nomor Induk Berusaha (NIB)",
    requirement_text: "Daftarkan usaha di Sistem OSS untuk mendapatkan NIB.",
    issuing_agency: "Kementerian Investasi/BKPM",
    source_url: "https://oss.go.id",
    citation: "PP No. 28 Tahun 2025 Pasal 12",
    source_article: "PP No. 28 Tahun 2025 Pasal 12",
    risk_tier: "rendah",
    needs_manual_verification: false,
  },
];

const DOCUMENT_TYPES = ["surat_pernyataan_mandiri_oss", "komitmen_sanitasi_pirt", "surat_ikrar_halal"];

async function mockApi(page: Page) {
  let savedProfile = false;
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const { pathname } = new URL(req.url());
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

    if (pathname === "/auth/login") return json({ access_token: "smoke-token", token_type: "bearer" });
    if (pathname === "/api/v1/profiler/match") return json({ candidates: CANDIDATES });
    if (pathname === "/api/v1/business-profile") {
      if (req.method() === "POST") {
        savedProfile = true;
        return json({ id: 1 });
      }
      return savedProfile ? json({ description: "x", kbli_code: "10794", kbli_title: "y" }) : json({ detail: "Not found" }, 404);
    }
    if (pathname === "/api/v1/compliance/checklist") return json({ obligations: OBLIGATIONS });
    if (pathname === "/api/v1/documents/generate") {
      return json({
        disclaimer: "",
        documents: DOCUMENT_TYPES.map((type, i) => ({
          id: i + 1,
          business_profile_id: 1,
          document_type: type,
          title: "",
          issuer: "",
          status: "ready",
          file_url: "",
          created_at: "2026-11-30T00:00:00Z",
        })),
      });
    }
    return json({ detail: `Unmocked ${req.method()} ${pathname}` }, 500);
  });
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page should not scroll horizontally").toBeLessThanOrEqual(0);
}

test("protected pages redirect to login without a session", async ({ page }) => {
  await mockApi(page);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});

test("login -> onboarding -> dashboard -> documents", async ({ page }) => {
  await mockApi(page);

  await page.goto("/login");
  await page.getByLabel("Email").fill("pemilik@warung.test");
  await page.getByLabel(/^Kata sandi$/i).fill("rahasia123");
  await page.locator('form button[type="submit"]').click();

  // Login lands on "/", which sends a profile-less user on to onboarding (S05).
  await expect(page).toHaveURL(/\/onboarding/);
  await expectNoHorizontalScroll(page);
  await page
    .locator("#description")
    .fill("Saya bikin keripik pisang aneka rasa dari dapur rumah lalu dijual lewat WhatsApp dan titip di warung");
  await page.locator("#businessName").fill("Dapur Keripik Uji");
  await page.locator("#location").fill("Sleman, DI Yogyakarta");
  await page.getByRole("button", { name: /Cari jenis usaha/ }).click();
  await expect(page.getByText("Industri Makanan Ringan Lainnya").first()).toBeVisible();
  await page.getByRole("button", { name: /Lanjut ke checklist/ }).click();

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText("Nomor Induk Berusaha (NIB)")).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.getByRole("link", { name: /Generate Dokumen Kepatuhan Saya/ }).click();

  await expect(page).toHaveURL(/\/documents/);
  await expect(page.getByText("3 Dokumen Berhasil Dibuat")).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("dashboard shows a cold-start message and retries", async ({ page }) => {
  await mockApi(page);
  let calls = 0;
  await page.route(`${API}/api/v1/compliance/checklist`, (route) => {
    calls += 1;
    return calls === 1
      ? route.fulfill({ status: 503, contentType: "application/json", body: "{}" })
      : route.fallback();
  });
  await page.addInitScript(() => {
    localStorage.setItem("legalyst_token", "smoke-token");
    sessionStorage.setItem(
      "legalyst_business_profile",
      JSON.stringify({ description: "keripik pisang", kbli: { code: "10794", title: "Makanan Ringan" } }),
    );
  });

  await page.goto("/dashboard");
  await expect(page.getByRole("alert").filter({ hasText: "dinyalakan ulang" })).toBeVisible();
  await page.getByRole("button", { name: "Coba Lagi" }).click();
  await expect(page.getByText("Nomor Induk Berusaha (NIB)")).toBeVisible();
});

test("returning user: Beranda loads profile from API, checklist toggle, legal sheet, Profil", async ({ page }) => {
  await mockApi(page);
  await page.route(`${API}/api/v1/business-profile`, (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        business_name: "Dapur Keripik Uji",
        description: "keripik pisang",
        location: null,
        kbli_code: "10794",
        kbli_title: "Industri Makanan Ringan Lainnya",
        business_scale: "mikro",
      }),
    }),
  );
  await page.route(`${API}/auth/me`, (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ id: 1, email: "pemilik@warung.test" }) }),
  );
  await page.addInitScript(() => localStorage.setItem("legalyst_token", "smoke-token"));

  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Yang perlu Anda urus" })).toBeVisible();
  await expect(page.getByText("0 dari 1 kewajiban selesai")).toBeVisible();
  await expectNoHorizontalScroll(page);

  await page.getByRole("link", { name: "Lihat checklist" }).click();
  await page.getByRole("button", { name: /^Dasar hukum:/ }).click();
  await expect(page.getByRole("link", { name: /Buka sumber resmi/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Tandai selesai:/ }).click();
  await expect(page.getByText("1 dari 1 kewajiban selesai")).toBeVisible();

  await page.getByRole("link", { name: "Profil" }).click();
  await expect(page.getByText("pemilik@warung.test")).toBeVisible();
  await expect(page.getByText("10794 · Industri Makanan Ringan Lainnya")).toBeVisible();
  await expectNoHorizontalScroll(page);
});
