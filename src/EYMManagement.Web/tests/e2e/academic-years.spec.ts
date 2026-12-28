import { expect, test } from "@playwright/test";
import {
  observeBrowser,
  openApp,
  stubCatalogApi,
} from "../fixtures/browser";

test("manages academic years, protects years with classrooms, and fits desktop viewports", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  await stubCatalogApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, "/academic-years");

  const breadcrumb = page.getByRole("navigation", { name: "Đường dẫn" });
  await expect(breadcrumb.getByText("Danh mục", { exact: true })).toBeVisible();
  await expect(
    breadcrumb.getByText("Năm học", { exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Năm học", exact: true }),
  ).toBeVisible();

  const docMetrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(docMetrics.scrollHeight).toBeLessThanOrEqual(docMetrics.innerHeight);
  expect(docMetrics.scrollWidth).toBeLessThanOrEqual(docMetrics.innerWidth);

  const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
  await expect(toolbar.getByRole("button", { name: "Nhập Excel" })).toHaveCount(
    0,
  );
  await expect(toolbar.getByRole("button", { name: "Xuất Excel" })).toHaveCount(
    0,
  );

  // Delete empty year 2028–2029 succeeds
  await page.getByRole("row", { name: /2028–2029/ }).click();
  await toolbar.getByRole("button", { name: "Xóa", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText(/Xóa năm học thành công/)).toBeVisible();
  await expect(page.getByRole("row", { name: /2028–2029/ })).toHaveCount(0);

  // Rename 2026–2027 in demo store and verify live /classrooms stays isolated (AC-14)
  await page.getByRole("row", { name: /2026–2027/ }).click();
  await toolbar.getByRole("button", { name: "Sửa", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const nameInput = dialog.getByRole("textbox", { name: "Tên năm học" });
  await nameInput.fill("2026–2027 (Cập nhật)");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Cập nhật năm học thành công/)).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "2026–2027 (Cập nhật)", exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Danh mục" }).click();
  await page.getByRole("link", { name: "Lớp học", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "2026–2027", exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "2026–2027 (Cập nhật)", exact: true }),
  ).toHaveCount(0);
  assertBrowser();
});
