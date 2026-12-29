import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "qr-attendance.spec.ts",
  outputDir: "../test-results/qr-attendance",
  reporter: "line",
  timeout: 90_000,
  workers: 1,
  use: { ...devices["Desktop Chrome"], channel: "chromium", ignoreHTTPSErrors: true },
});
