import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { openApp } from "../fixtures/browser";

test("production falls back and does not ship the development showcase (AC-12)", async ({
  page,
}) => {
  await openApp(page, "/design-system");
  await expect(
    page.getByRole("heading", { name: /Không tìm thấy/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Hệ thống thiết kế", exact: true }),
  ).toHaveCount(0);
  const manifest = await readFile("dist/.vite/manifest.json", "utf8");
  expect(manifest).not.toMatch(/DesignSystemPage|design-system/i);
  const assets = await readdir("dist/assets");
  const scripts = assets.filter((name) => name.endsWith(".js"));
  expect(scripts.length).toBeGreaterThan(0);
  for (const script of scripts) {
    expect(await readFile(join("dist/assets", script), "utf8")).not.toMatch(
      /Biến thể nút|Hành động mẫu/,
    );
  }
});
