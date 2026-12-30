import { expect, test } from "@playwright/test";
import {
  observeBrowser,
  openApp,
  reloadApp,
  stubCatalogApi,
} from "../fixtures/browser";

test("manages live academic years, preserves designation, protects years with classrooms, and propagates renames to /classrooms", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const protectedYearId = catalog.academicYears[0].id;
  const currentYearId = catalog.academicYears[1].id;
  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [
      {
        method: "DELETE",
        pathname: `/api/catalog/academic-years/${protectedYearId}`,
        status: 409,
        count: 1,
      },
    ],
  });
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
  await expect(page.getByText("Dữ liệu mẫu")).toHaveCount(0);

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

  // Verify live classroom counts in details and the current-year designation.
  const currentRow = page.getByRole("row", { name: /2026–2027/ });
  await expect(currentRow.getByText("Hiện tại", { exact: true })).toBeVisible();
  await expect(currentRow.getByRole("cell", { name: "10", exact: true })).toHaveCount(0);
  await currentRow.click();
  await toolbar.getByRole("button", { name: "Xem", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("10", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).click();

  const emptyRow = page.getByRole("row", { name: /2028–2029/ });
  await expect(emptyRow.getByRole("cell", { name: "0", exact: true })).toHaveCount(0);

  // Deleting a year with classrooms is refused by live API (409 resource_in_use)
  await page.getByRole("row", { name: /2025–2026/ }).click();
  await toolbar.getByRole("button", { name: "Xóa", exact: true }).click();
  const refuseDialog = page.getByRole("alertdialog");
  await refuseDialog.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(
    refuseDialog.getByText(/Không thể xóa năm học đang có lớp học/),
  ).toBeVisible();
  await refuseDialog.getByRole("button", { name: "Hủy", exact: true }).click();
  await page.getByRole("row", { name: /2025–2026/ }).click();

  // Delete empty year 2028–2029 succeeds and persists across reload
  await page.getByRole("row", { name: /2028–2029/ }).click();
  await toolbar.getByRole("button", { name: "Xóa", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText(/Xóa năm học thành công/)).toBeVisible();
  await expect(page.getByRole("row", { name: /2028–2029/ })).toHaveCount(0);

  // Rename 2026–2027 via live PUT (preserving isCurrent) and verify propagation to live /classrooms
  await page.getByRole("row", { name: /2026–2027/ }).click();
  await toolbar.getByRole("button", { name: "Sửa", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const nameInput = dialog.getByRole("textbox", { name: "Tên năm học" });
  await nameInput.fill("2026–2027 (Cập nhật)");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Cập nhật năm học thành công/)).toBeVisible();
  const renamedRow = page.getByRole("row", { name: /2026–2027 \(Cập nhật\)/ });
  await expect(renamedRow).toBeVisible();
  await expect(renamedRow.getByText("Hiện tại", { exact: true })).toBeVisible();

  const putEntry = catalog.trace.find(
    (entry) =>
      entry.method === "PUT" &&
      entry.pathname === `/api/catalog/academic-years/${currentYearId}`,
  );
  expect(putEntry?.status).toBe(200);
  expect(putEntry?.body).toBeTruthy();
  expect("isCurrent" in (putEntry?.body as Record<string, unknown>)).toBe(false);

  await reloadApp(page);
  await expect(page.getByRole("row", { name: /2028–2029/ })).toHaveCount(0);
  await expect(
    page.getByRole("row", { name: /2026–2027 \(Cập nhật\)/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Danh mục" }).click();
  await page.getByRole("link", { name: "Lớp học", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "2026–2027 (Cập nhật)", exact: true }).first(),
  ).toBeVisible();
  assertBrowser();
});
