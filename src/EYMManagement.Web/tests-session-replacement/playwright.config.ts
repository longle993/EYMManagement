import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "replacement.spec.ts",
  outputDir: "../test-results/session-replacement",
  reporter: "line",
  timeout: 90_000,
  workers: 1,
  use: {
    ...devices["Desktop Chrome"],
    ignoreHTTPSErrors: true,
  },
});
