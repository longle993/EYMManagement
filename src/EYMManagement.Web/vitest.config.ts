import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

export default defineConfig(({ mode }) =>
  mergeConfig(viteConfig, {
    test: {
      environment: "node",
      setupFiles: ["tests/setup.ts"],
      include:
        mode === "live"
          ? ["tests/contract/children-live.test.ts"]
          : ["tests/{unit,component,contract}/**/*.test.{ts,tsx}"],
      exclude: mode === "live" ? [] : ["tests/contract/children-live.test.ts"],
    },
  }),
);
