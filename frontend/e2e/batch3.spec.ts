import { expect, test, type Page, type Route } from "@playwright/test";

const API = "http://api.legalyst.test";
const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function session(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("legalyst_token", "b3-token");
    sessionStorage.setItem(
      "legalyst_business_profile",
      JSON.stringify({ description: "rumah makan padang", businessName: "RM Uji", kbli: { code: "56101", title: "Penyediaan Makanan" } }),
    );
  });
}

const doc = (type: string, status: string, i: number) => ({
  id: i, business_profile_id: 1, document_type: type, title: "", issuer: "", status, file_url: "", created_at: "2026-12-01T00:00:00Z",
});

test.describe("documents errors", () => {
  test("server error shows list-load copy, soft tint and technical detail", async ({ page }) => {
    await session(page);
    await page.route(`${API}/**`, (route) => json(route, { detail: "boom" }, 500));
    await page.goto("/documents");
    await expect(page.getByRole("heading", { name: "Gagal memuat dokumen" })).toBeVisible();
    await expect(page.getByText("Dokumen gagal dibuat")).toHaveCount(0);
    await expect(page.getByText(/koneksi internet/i)).toHaveCount(0);
    const card = page.getByRole("alert").filter({ hasText: "Gagal memuat dokumen" });
    // Tailwind v4 may report oklch(); rasterize the color to read real RGB.
    const rgb = await card.evaluate((el) => {
      const c = document.createElement("canvas").getContext("2d")!;
      c.fillStyle = getComputedStyle(el).backgroundColor;
      c.fillRect(0, 0, 1, 1);
      return Array.from(c.getImageData(0, 0, 1, 1).data.slice(0, 3));
    });
    expect(Math.min(...rgb), "light tint, not a solid red").toBeGreaterThan(200);
    await card.getByText("Detail teknis").click();
    await expect(card.getByText(/HTTP 500: boom/)).toBeVisible();
    await expect(card.getByRole("button", { name: "Coba lagi" })).toBeEnabled();
  });

  test("unreachable server is described as a connection problem", async ({ page }) => {
    await session(page);
    await page.route(`${API}/**`, (route) => route.abort());
    await page.goto("/documents");
    await expect(page.getByText(/menghubungi server/)).toBeVisible();
  });

  test("a document that failed to generate does not blame the internet", async ({ page }) => {
    await session(page);
    await page.route(`${API}/**`, (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/api/v1/documents/generate") {
        return json(route, {
          disclaimer: "",
          documents: [
            doc("surat_pernyataan_mandiri_oss", "ready", 1),
            doc("komitmen_sanitasi_pirt", "failed", 2),
            doc("surat_ikrar_halal", "ready", 3),
          ],
        });
      }
      return json(route, { id: 1 });
    });
    await page.goto("/documents");
    const card = page.getByRole("alert").filter({ hasText: "Satu dokumen gagal dibuat" });
    await expect(card).toBeVisible();
    await expect(card).not.toContainText(/koneksi internet/i);
  });
});

const OBLIGATION = {
  obligation_id: "OSS-004",
  track: "OSS",
  title: "Urus NIB dan Sertifikat Standar",
  requirement_text: "Memperoleh Nomor Induk Berusaha (NIB) dan Sertifikat Standar melalui pengisian pernyataan mandiri kesanggupan memenuhi standar usaha di Sistem OSS.",
  issuing_agency: "BKPM",
  source_url: "https://peraturan.bpk.go.id/Details/319773/pp-no-28-tahun-2025",
  citation: "PP No. 28 Tahun 2025 Pasal 131 ayat (1)–(3) dan Pasal 221 ayat (1)–(3) jo. Peraturan BKPM No. 4 Tahun 2021 Pasal 38 ayat (1) dan Lampiran V",
  source_article: "PP No. 28 Tahun 2025 Pasal 131 ayat (1)–(3) dan Pasal 221 ayat (1)–(3) jo. Peraturan BKPM No. 4 Tahun 2021 Pasal 38 ayat (1) dan Lampiran V",
  risk_tier: "menengah rendah",
  needs_manual_verification: false,
};

test.describe("legal sheet", () => {
  test("shows a summary label, clear primary action and easy close", async ({ page }) => {
    await session(page);
    await page.route(`${API}/**`, (route) => json(route, { obligations: [OBLIGATION] }));
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /^Dasar hukum:/ }).click();
    const sheet = page.getByRole("dialog", { name: "Dasar hukum" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("Ringkasan kewajiban")).toBeVisible();
    await expect(sheet).not.toContainText(/Kutipan|Contoh/);
    await expect(sheet).not.toContainText(/\b(OSS|PIRT|HALAL|SPT)-\d{3}\b/);

    const badge = sheet.locator("span", { hasText: /PP No\. 28 Tahun 2025 Pasal 131/ }).first();
    const radius = await badge.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(radius, "badge is not a full pill").toBeLessThan(100);
    expect(await badge.evaluate((el) => getComputedStyle(el).alignItems)).toBe("flex-start");

    const primary = sheet.getByRole("link", { name: /Buka sumber resmi/ });
    const secondary = sheet.getByRole("button", { name: "Tutup" }).last();
    expect(await primary.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
    expect(await secondary.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    await expect(sheet.locator('[data-slot="sheet-handle"]')).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Tutup" })).toHaveCount(2); // X and bottom button

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });
});
