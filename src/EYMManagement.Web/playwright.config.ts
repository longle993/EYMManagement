import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4174";

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: "**/showcase-production.spec.ts",
  outputDir: "./test-results/dev",
  reporter: "line",
  use: { ...devices["Desktop Chrome"], baseURL },
  webServer: {
    command: "pnpm dev --host 127.0.0.1 --port 4174 --strictPort",
    url: baseURL + "/@vite/client",
    reuseExistingServer: false,
  },
});
