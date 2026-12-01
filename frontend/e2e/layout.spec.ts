import { expect, test, type Page } from "@playwright/test";

const API = "http://api.legalyst.test";

const OBLIGATIONS = Array.from({ length: 7 }, (_, i) => ({
  obligation_id: `OSS-00${i + 1}`,
  track: ["OSS", "PIRT", "HALAL", "SPT"][i % 4],
  title: i === 2 ? "Judul yang sangat panjang sekali untuk menguji apakah kartu tetap rapi di layar kecil dan tidak merusak tata letak" : `Kewajiban uji ${i + 1}`,
  requirement_text:
    "Ringkasan kewajiban yang cukup panjang supaya baris kedua muncul dan kita bisa melihat apakah teks dipotong dengan benar di beranda maupun di kartu checklist pengguna.",
  issuing_agency: "Kementerian Investasi/BKPM",
  source_url: "https://oss.go.id",
  citation: "PP No. 28 Tahun 2025 Pasal 130",
  source_article: "PP No. 28 Tahun 2025 Pasal 130 dan Pasal 220 ayat (1)–(2)",
  risk_tier: "rendah",
  needs_manual_verification: false,
}));

async function seed(page: Page, obligations = OBLIGATIONS) {
  await page.route(`${API}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/v1/compliance/checklist") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ obligations }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "Not found" }) });
  });
  await page.addInitScript(() => {
    localStorage.setItem("legalyst_token", "layout-token");
    sessionStorage.setItem(
      "legalyst_business_profile",
      JSON.stringify({ description: "rumah makan padang", businessName: "RM Uji", kbli: { code: "56101", title: "Penyediaan Makanan" } }),
    );
  });
}

test.describe("bottom nav", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) >= 1024, "bottom nav is mobile only");
  test("is docked, slim and has no pill", async ({ page }) => {
    await seed(page);
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Menu utama" });
    await expect(nav).toBeVisible();
    const box = (await nav.boundingBox())!;
    const vh = page.viewportSize()!.height;
    expect(Math.round(box.y + box.height)).toBe(vh);
    expect(box.height).toBeLessThanOrEqual(72);
    const css = await nav.evaluate((el) => {
      const s = getComputedStyle(el);
      const active = el.querySelector('[aria-current="page"]')!;
      return { bg: s.backgroundColor, border: s.borderTopWidth, activeBg: getComputedStyle(active).backgroundColor };
    });
    expect(css.bg).not.toBe("rgba(0, 0, 0, 0)");
    expect(css.border).not.toBe("0px");
    expect(css.activeBg).toBe("rgba(0, 0, 0, 0)");
  });

  test("last content clears the nav", async ({ page }) => {
    await seed(page);
    await page.goto("/dashboard");
    await expect(page.getByText("Kewajiban uji 1").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const nav = (await page.getByRole("navigation", { name: "Menu utama" }).boundingBox())!;
    const last = (await page.locator("main p").last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(nav.y);
  });
});

test.describe("dashboard checklist", () => {
  test("items are bordered cards and filter chips hint at scrolling", async ({ page }) => {
    await seed(page);
    await page.goto("/dashboard");
    await expect(page.getByText("Kewajiban uji 1").first()).toBeVisible();
    const card = await page.locator("main ul > li").first().evaluate((el) => {
      const s = getComputedStyle(el);
      return { border: s.borderTopWidth, bg: s.backgroundColor, page: getComputedStyle(document.body).backgroundColor };
    });
    expect(card.border).not.toBe("0px");
    expect(card.bg).not.toBe(card.page);
    const filter = page.getByRole("group", { name: "Filter jenis kewajiban" });
    const mask = await filter.evaluate((el) => {
      const s = getComputedStyle(el);
      return s.maskImage || s.webkitMaskImage;
    });
    if ((page.viewportSize()?.width ?? 0) < 1024) expect(mask).not.toBe("none");
    const li = page.locator("main ul > li").first();
    const badge = (await li.getByRole("button", { name: /PP No\./ }).boundingBox())!;
    const done = (await li.getByRole("button", { name: /Tandai selesai/ }).boundingBox())!;
    if ((page.viewportSize()?.width ?? 0) < 1024) expect(done.y - (badge.y + badge.height), "gap between citation badge and buttons").toBeGreaterThanOrEqual(8);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    if ((page.viewportSize()?.width ?? 0) >= 1024) return;
    const nav = (await page.getByRole("navigation", { name: "Menu utama" }).boundingBox())!;
    const btn = (await page.getByRole("link", { name: /Generate Dokumen/ }).boundingBox())!;
    expect(btn.y + btn.height).toBeLessThanOrEqual(nav.y);
  });
});

test.describe("beranda", () => {
  test("quick actions are above the fold, progress bar and card list", async ({ page }) => {
    await seed(page);
    await page.goto("/");
    const tanya = page.getByRole("link", { name: /Tanya soal aturan/ });
    await expect(tanya).toBeVisible();
    const box = (await tanya.boundingBox())!;
    if ((page.viewportSize()?.width ?? 0) < 1024) {
      const nav = (await page.getByRole("navigation", { name: "Menu utama" }).boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
    }
    const bar = page.getByRole("progressbar", { name: "Kemajuan kewajiban" });
    await expect(bar).toHaveAttribute("aria-valuenow", "0");
    const item = page.locator("main section", { has: page.getByRole("heading", { name: "Berikutnya" }) }).locator("li").first();
    const css = await item.evaluate((el) => ({ border: getComputedStyle(el).borderTopWidth }));
    expect(css.border).not.toBe("0px");
    const clamp = await item.locator("p").last().evaluate((el) => getComputedStyle(el).webkitLineClamp);
    expect(clamp).toBe("1");
  });

  test("progress fill follows done items and Berikutnya lists NIB/OSS first", async ({ page }) => {
    await seed(page);
    await page.addInitScript(() => localStorage.setItem("legalyst_checklist_done:56101", JSON.stringify(["OSS-001", "OSS-002"])));
    await page.goto("/");
    const bar = page.getByRole("progressbar", { name: "Kemajuan kewajiban" });
    await expect(bar).toHaveAttribute("aria-valuenow", "29");
    await expect(bar).toHaveAttribute("aria-valuetext", /29 persen/);
    const ratio = await bar.evaluate((el) => (el.firstElementChild as HTMLElement).getBoundingClientRect().width / el.getBoundingClientRect().width);
    expect(ratio).toBeGreaterThan(0.25);
    expect(ratio).toBeLessThan(0.35);
    const first = page.locator("main section", { has: page.getByRole("heading", { name: "Berikutnya" }) }).locator("li").first();
    await expect(first).toContainText("Kewajiban uji 5"); // OSS track ahead of HALAL/SPT
  });
});

test("beranda keeps quick actions reachable when the checklist fails", async ({ page }) => {
  await page.route(`${API}/**`, (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
  );
  await page.addInitScript(() => {
    localStorage.setItem("legalyst_token", "layout-token");
    sessionStorage.setItem(
      "legalyst_business_profile",
      JSON.stringify({ description: "rumah makan padang", kbli: { code: "56101", title: "Penyediaan Makanan" } }),
    );
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Coba Lagi" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Tanya soal aturan/ })).toBeVisible();
});
