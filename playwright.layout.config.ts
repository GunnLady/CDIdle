import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  testMatch: "**/*.responsive.browser.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? "github" : "line",
  outputDir: "test-results/layout-browser",
  timeout: 20_000,
  expect: { timeout: 5_000 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:3001",
    screenshot: "only-on-failure",
    trace: "off",
    // src/index.css imports Google Fonts, which holds back every page load: a slow network made tests time out.
    // The suite runs offline, with the fallback fonts.
    launchOptions: { args: ["--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND"] },
  },
  webServer: {
    command: "npm run dev:layout-browser",
    // A file written during the run must not reload the page under test.
    env: { DISABLE_HMR: "true" },
    url: "http://127.0.0.1:3001/tests/browser/fixtures/city-harness.html",
    // Explicit local opt-in keeps CI isolated while preserving a manual review harness.
    reuseExistingServer: !process.env.CI && process.env.CDIDLE_REUSE_LAYOUT_SERVER === "1",
    timeout: 30_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
