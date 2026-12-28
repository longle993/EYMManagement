import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "cutover.spec.ts",
  outputDir: "../test-results/cutover",
  reporter: "line",
  timeout: 60_000,
  workers: 1,
  use: {
    ...devices["Desktop Chrome"],
    ignoreHTTPSErrors: true,
  },
});
