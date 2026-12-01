import { expect, test, type Page } from "@playwright/test";

const API = "http://api.legalyst.test";
const json = (body: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

const OBLIGATIONS = Array.from({ length: 7 }, (_, i) => ({
  obligation_id: `OSS-00${i + 1}`,
  track: ["OSS", "PIRT", "HALAL", "SPT"][i % 4],
  title: i === 2 ? "Judul yang sangat panjang sekali ".repeat(6) : `Kewajiban uji ${i + 1}`,
  requirement_text: "Ringkasan kewajiban yang cukup panjang supaya baris kedua muncul.",
  issuing_agency: "Kementerian Investasi/BKPM",
  source_url: "https://oss.go.id",
  citation: "PP No. 28 Tahun 2025 Pasal 130",
  source_article: "PP No. 28 Tahun 2025 Pasal 130",
  risk_tier: "rendah",
  needs_manual_verification: i === 5,
}));

async function seed(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.route(`${API}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/v1/compliance/checklist") return route.fulfill(json({ obligations: OBLIGATIONS }));
    if (pathname === "/api/v1/chat/ask") {
      return route.fulfill(
        json({
          answer: "Anda perlu NIB.",
          citations: [{ source_article: "UU No. 33 Tahun 2014", source_url: "https://oss.go.id" }],
          disclaimer: "Panduan awal.",
        }),
      );
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
  await page.addInitScript(() => {
    localStorage.setItem("legalyst_token", "desktop-token");
    localStorage.setItem("legalyst_checklist_done:56101", JSON.stringify(["OSS-001", "OSS-002"]));
    sessionStorage.setItem(
      "legalyst_business_profile",
      JSON.stringify({ description: "rumah makan", businessName: "RM Uji", kbli: { code: "56101", title: "Penyediaan Makanan" } }),
    );
  });
}

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name === "mobile-360", "desktop viewports are set per test");
});

const noHScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.describe("app shell", () => {
  test("sidebar at 1024, bottom nav at 1023", async ({ page }) => {
    await seed(page, 1024);
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Menu utama" });
    const box = (await nav.boundingBox())!;
    expect(Math.round(box.x)).toBe(0);
    expect(Math.round(box.width)).toBe(264);
    await expect(nav.getByRole("link", { name: "Tanya aturan" })).toBeVisible();
    const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(h1.x).toBeGreaterThanOrEqual(264);

    await page.setViewportSize({ width: 1023, height: 900 });
    const m = (await nav.boundingBox())!;
    expect(Math.round(m.y + m.height)).toBe(900);
    await expect(nav.getByRole("link", { name: "Tanya aturan" })).toBeHidden();
  });

  test("onboarding has no desktop sidebar", async ({ page }) => {
    await seed(page, 1280);
    await page.goto("/onboarding");
    await expect(page.getByRole("heading", { name: "Ceritakan usaha Anda" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Menu utama" })).toBeHidden();
    const aside = (await page.getByText("Contoh cepat").boundingBox())!;
    const field = (await page.getByLabel("Nama usaha").boundingBox())!;
    expect(aside.x).toBeGreaterThan(field.x + field.width);
    expect(await noHScroll(page)).toBe(true);
  });
});

test("auth shows the brand panel beside the form on desktop only", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/login");
  const brand = page.getByTestId("auth-brand");
  const bw = (await brand.boundingBox())!;
  expect(Math.round(bw.width)).toBe(640);
  const submit = (await page.getByRole("button", { name: "Masuk" }).boundingBox())!;
  expect(submit.x).toBeGreaterThan(bw.x + bw.width);
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(brand).toBeHidden();
});

test("beranda hero stat and tiles", async ({ page }) => {
  await seed(page, 1440);
  await page.goto("/");
  const hero = page.getByText("2 dari 7", { exact: true });
  await expect(hero).toBeVisible();
  expect(await hero.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(56);
  const tiles = page.getByRole("list", { name: "Ringkasan status" });
  await expect(tiles).toContainText("Perlu dikerjakan");
  await expect(tiles).toContainText("Perlu dicek");
  await expect(tiles.getByRole("listitem").nth(2)).toContainText("2");
  expect(await noHScroll(page)).toBe(true);
});

test("checklist rows are single table rows and the sheet is centered", async ({ page }) => {
  await seed(page, 1440);
  await page.goto("/dashboard");
  await expect(page.getByText("Kewajiban uji 1").first()).toBeVisible();
  await expect(page.getByText("Dasar hukum", { exact: true }).first()).toBeVisible();
  const row = page.locator("main ul > li").filter({ hasText: "Kewajiban uji 4" });
  const title = (await row.getByRole("heading").boundingBox())!;
  const done = (await row.getByRole("button", { name: /Tandai selesai/ }).boundingBox())!;
  expect(done.y).toBeLessThan(title.y + title.height + 40);
  expect(done.x).toBeGreaterThan(title.x + title.width);
  expect(await noHScroll(page)).toBe(true);
  await row.getByRole("button", { name: /Dasar hukum:/ }).click();
  const panel = (await page.getByRole("dialog").locator("> div").boundingBox())!;
  expect(panel.x).toBeGreaterThan(200);
  expect(panel.width).toBeLessThanOrEqual(560);
});

test("tanya puts sources in a side column", async ({ page }) => {
  await seed(page, 1280);
  await page.goto("/tanya");
  await page.getByLabel("Pertanyaan Anda").fill("Apakah saya perlu NIB untuk usaha ini?");
  await page.getByRole("button", { name: "Tanya" }).click();
  const heading = (await page.getByRole("heading", { name: "Dasar hukum" }).boundingBox())!;
  const answer = (await page.getByText("Anda perlu NIB.").boundingBox())!;
  expect(heading.x).toBeGreaterThan(answer.x + 200);
});

test("profil cards sit side by side", async ({ page }) => {
  await seed(page, 1280);
  await page.goto("/profil");
  const a = (await page.getByRole("heading", { name: "Usaha Anda" }).boundingBox())!;
  const b = (await page.getByRole("heading", { name: "Akun" }).boundingBox())!;
  expect(Math.abs(a.y - b.y)).toBeLessThan(8);
  expect(b.x).toBeGreaterThan(a.x);
});
