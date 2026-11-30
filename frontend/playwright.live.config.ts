import { defineConfig, devices } from "@playwright/test";

// Live end-to-end: the real UI against a real backend, no route mocks.
// Start a backend first (backend/scripts/run_local_sqlite.py) and point LIVE_API_URL at it.
// Required on purpose, so this never runs against a shared database by accident.
const api = process.env.LIVE_API_URL;
if (!api) throw new Error("Set LIVE_API_URL, e.g. LIVE_API_URL=http://localhost:8010 npm run test:live");

const PORT = 3101;

export default defineConfig({
  testDir: "./e2e-live",
  timeout: 120_000,
  workers: 1,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, viewport: { width: 390, height: 844 }, acceptDownloads: true },
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_API_BASE_URL: api },
  },
});
