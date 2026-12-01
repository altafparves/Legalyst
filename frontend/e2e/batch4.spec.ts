import { expect, test, type Page } from "@playwright/test";

const API = "http://api.legalyst.test";

const mk = (id: string, track: string) => ({
  obligation_id: id,
  track,
  title: `Kewajiban ${id}`,
  requirement_text: "Ringkasan kewajiban.",
  issuing_agency: "BKPM",
  source_url: "https://oss.go.id",
  citation: "PP No. 28 Tahun 2025 Pasal 130",
  source_article: "PP No. 28 Tahun 2025 Pasal 130",
  risk_tier: "rendah",
  needs_manual_verification: false,
});

async function seed(page: Page, counter: { checklist: number }) {
  await page.route(`${API}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/v1/compliance/checklist") {
      counter.checklist += 1;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ obligations: [mk("OSS-003", "OSS"), mk("OSS-011", "OSS"), mk("SPT-001", "SPT")] }),
      });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "x" }) });
  });
  await page.addInitScript(() => {
    localStorage.setItem("legalyst_token", "t");
    sessionStorage.setItem(
      "legalyst_business_profile",
      JSON.stringify({ description: "perdagangan logam", kbli: { code: "46722", title: "Logam" } }),
    );
  });
}

test("checklist API is called once while moving between tabs", async ({ page }) => {
  const counter = { checklist: 0 };
  await seed(page, counter);
  await page.goto("/");
  await expect(page.getByText("kewajiban selesai").first()).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Menu utama" });
  await nav.getByRole("link", { name: "Checklist" }).click();
  await expect(page.getByText("Kewajiban OSS-003").first()).toBeVisible();
  await nav.getByRole("link", { name: "Dokumen" }).click();
  await nav.getByRole("link", { name: "Checklist" }).click();
  await expect(page.getByText("Kewajiban OSS-003").first()).toBeVisible();
  expect(counter.checklist).toBe(1);
});

test("checklist shows 'Buat dokumen' only where a draft exists and hides empty track chips", async ({ page }) => {
  await seed(page, { checklist: 0 });
  await page.goto("/dashboard");
  const withDoc = page.getByRole("listitem").filter({ hasText: "Kewajiban OSS-003" });
  const without = page.getByRole("listitem").filter({ hasText: "Kewajiban OSS-011" });
  await expect(withDoc.getByRole("link", { name: "Buat dokumen" })).toBeVisible();
  await expect(without.getByRole("link", { name: "Buat dokumen" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Halal" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "OSS-RBA" })).toBeVisible();
});

test("login button shows loading and cannot be submitted twice", async ({ page }) => {
  let calls = 0;
  await page.route(`${API}/**`, async (route) => {
    if (new URL(route.request().url()).pathname === "/auth/login") {
      calls += 1;
      await new Promise((r) => setTimeout(r, 1200));
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "t", token_type: "bearer" }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill("a@b.co");
  await page.getByLabel("Kata sandi").fill("Passw0rd!demo");
  const submit = page.getByRole("button", { name: /Masuk|Memproses/ });
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  expect(calls).toBe(1);
});
