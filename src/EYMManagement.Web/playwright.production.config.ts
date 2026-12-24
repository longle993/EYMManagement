import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4175";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/showcase-production.spec.ts",
  outputDir: "./test-results/production",
  reporter: "line",
  use: { ...devices["Desktop Chrome"], baseURL },
  webServer: {
    command:
      "pnpm build && pnpm preview --host 127.0.0.1 --port 4175 --strictPort",
    url: baseURL,
    reuseExistingServer: false,
  },
});
