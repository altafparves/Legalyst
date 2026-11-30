import { expect, test } from "@playwright/test";

const API = process.env.LIVE_API_URL!;
const email = `live-${Date.now()}@uji.id`;
const password = "rahasia123";

test("every endpoint through the UI, real backend", async ({ page, request }) => {
  // GET /health, /health/db
  expect((await request.get(`${API}/health`)).ok()).toBe(true);
  expect((await request.get(`${API}/health/db`)).ok()).toBe(true);

  // POST /auth/register, POST /auth/login
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Kata sandi$/).fill(password);
  await page.getByLabel("Ulangi kata sandi").fill(password);
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/login|\/onboarding|\/$/);
  if (/\/login/.test(page.url())) {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel(/^Kata sandi$/).fill(password);
    await page.locator('form button[type="submit"]').click();
  }

  // GET /business-profile (404, none yet) -> Beranda sends us to onboarding
  await expect(page).toHaveURL(/\/onboarding/);

  // POST /profiler/match
  await page
    .locator("#description")
    .fill("Saya bikin keripik pisang aneka rasa dari dapur rumah lalu dijual lewat WhatsApp dan titip di warung");
  await page.locator("#businessName").fill("Dapur Keripik Uji");
  await page.locator("#location").fill("Sleman, DI Yogyakarta");
  await page.getByRole("button", { name: /Cari jenis usaha/ }).click();
  // Strong match -> candidate list; weak match (no Gemini key) -> manual search, GET /kbli.
  const proceed = page.getByRole("button", { name: /Lanjut ke checklist/ });
  const manual = page.getByRole("searchbox", { name: "Cari jenis usaha" });
  await expect(proceed.or(manual)).toBeVisible({ timeout: 30_000 });
  if (await manual.isVisible()) {
    await manual.fill("10794");
    await page.getByRole("button", { name: /^KBLI 10794/ }).click();
  } else {
    await proceed.click();
  }

  // POST /business-profile on confirm, POST /compliance/checklist
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: /Perlu dikerjakan|Perlu dicek sendiri/ }).first()).toBeVisible({
    timeout: 30_000,
  });

  // Dasar hukum sheet + mark done
  await page.getByRole("button", { name: /^Dasar hukum:/ }).first().click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Tandai selesai:/ }).first().click();
  await expect(page.getByRole("heading", { name: /^Selesai \(1\)/ })).toBeVisible();

  // POST /chat/ask
  await page.goto("/tanya");
  await page.getByLabel("Pertanyaan Anda").fill("Apa saja izin untuk usaha keripik pisang rumahan?");
  await page.getByRole("button", { name: "Tanya" }).click();
  await expect(page.getByRole("region", { name: "Jawaban" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Dasar hukum").first()).toBeVisible();

  // POST /documents/generate, GET /documents, GET /documents/download/{type}
  await page.goto("/documents");
  await expect(page.getByText(/dokumen siap diunduh/)).toBeVisible({ timeout: 60_000 });
  const pdf = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Unduh PDF:/ }).first().click();
  expect((await pdf).suggestedFilename()).toMatch(/\.pdf$/);

  // GET /documents/download-zip
  const zip = page.waitForEvent("download");
  await page.getByRole("button", { name: /Unduh semua/ }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);

  // GET /auth/me, GET /health on Profil
  await page.goto("/profil");
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("Terhubung")).toBeVisible();
  await expect(page.getByText("Dapur Keripik Uji")).toBeVisible();
});
