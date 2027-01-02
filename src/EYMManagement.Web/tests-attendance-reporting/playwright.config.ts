import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "attendance-reporting.spec.ts",
  outputDir: "../test-results/attendance-reporting",
  reporter: "line",
  timeout: 90_000,
  workers: 1,
  use: { ...devices["Desktop Chrome"], channel: "chromium", ignoreHTTPSErrors: true },
});
