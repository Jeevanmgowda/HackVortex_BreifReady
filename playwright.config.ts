import { defineConfig, devices } from "@playwright/test";

// `npm run test:e2e` starts the dev server on its own port and runs in Chromium only.
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:3100" },
  // Empty key: the API uses the rules fallback, so the tests need no network and get the same scores every run.
  webServer: { command: "npx next dev -p 3100", env: { GEMINI_API_KEY: "" }, url: "http://localhost:3100", reuseExistingServer: !process.env.CI, timeout: 120_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } },
  ],
});
