import { defineConfig, devices } from "@playwright/test";

// Set E2E_PORT if 3100 is taken by another app; otherwise the tests would run against that app.
const port = process.env.E2E_PORT ?? "3100";

// `npm run test:e2e` starts the dev server on its own port and runs in Chromium only.
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: `http://localhost:${port}` },
  // Empty key: the API uses the rules fallback, so the tests need no network and get the same scores every run.
  webServer: { command: `npx next dev -p ${port}`, env: { GEMINI_API_KEY: "" }, url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI, timeout: 120_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } },
  ],
});
