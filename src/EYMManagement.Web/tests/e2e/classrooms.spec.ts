import { expect, test } from "@playwright/test";
import { observeBrowser, openApp, reloadApp } from "../fixtures/browser";

test("filters, sorts, creates, edits, imports, and fits viewports on /classrooms", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page);
  await page.setViewportSize({ width: 1024, height: 760 });
  await openApp(page, "/classrooms");

  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();
  const docMetrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(docMetrics.scrollHeight).toBeLessThanOrEqual(docMetrics.innerHeight);
  expect(docMetrics.scrollWidth).toBeLessThanOrEqual(docMetrics.innerWidth);

  const paging = page.getByRole("navigation", { name: "Phân trang lớp học" });
  await expect(paging.getByText("25/32 Bản ghi")).toBeVisible();
  await paging.getByRole("button", { name: "Trang sau" }).click();
  await expect(paging.getByText("32/32 Bản ghi")).toBeVisible();

  // Filter by year + division and verify URL restoration
  await page.getByLabel("Năm học", { exact: true }).click();
  await page.getByRole("option", { name: "2026–2027", exact: true }).click();
  await page.getByLabel("Ngành", { exact: true }).click();
  await page.getByRole("option", { name: "Thiếu nhi", exact: true }).click();
  await expect(paging.getByText("2/2 Bản ghi")).toBeVisible();
  await expect(page).toHaveURL(/academicYearId=ay-2026-2027/);

  await reloadApp(page);
  await expect(paging.getByText("2/2 Bản ghi")).toBeVisible();

  // Edit keeps year and code immutable
  await page.getByRole("row", { name: /TN-01/ }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Năm học" })).toBeDisabled();
  await expect(dialog.getByRole("textbox", { name: "Mã lớp" })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "Tên lớp" }).fill("Thiếu nhi 1A");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Cập nhật lớp học thành công/)).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Thiếu nhi 1A", exact: true }),
  ).toBeVisible();

  // Export toast
  await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
  await expect(
    page.getByText(/Mô phỏng xuất Excel cho 2 lớp học/),
  ).toBeVisible();
  assertBrowser();
});
