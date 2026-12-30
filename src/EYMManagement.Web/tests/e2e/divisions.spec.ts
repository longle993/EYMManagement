import { expect, test } from "@playwright/test";
import {
  observeBrowser,
  openApp,
  stubCatalogApi,
} from "../fixtures/browser";

test("manages live divisions, propagates renames to /classrooms, guards deletion, and fits viewports", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const auNhiId = catalog.divisions[1].id;
  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [
      {
        method: "POST",
        pathname: "/api/catalog/divisions",
        status: 409,
        count: 1,
      },
      {
        method: "DELETE",
        pathname: `/api/catalog/divisions/${auNhiId}`,
        status: 409,
        count: 1,
      },
    ],
  });
  await page.setViewportSize({ width: 1024, height: 760 });
  await openApp(page, "/divisions");

  const breadcrumb = page.getByRole("navigation", { name: "Đường dẫn" });
  await expect(
    breadcrumb.getByRole("link", { name: "Tổng quan", exact: true }),
  ).toHaveAttribute("href", "/");
  await expect(breadcrumb.getByText("Danh mục", { exact: true })).toBeVisible();
  await expect(breadcrumb.getByText("Ngành", { exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  const heading = page.getByRole("heading", { name: "Ngành", exact: true });
  await expect(heading).toBeVisible();
  expect(
    await heading.evaluate((element) =>
      Boolean(element.closest("section.panel")),
    ),
  ).toBe(true);

  const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
  await expect(
    toolbar.getByRole("button", { name: "Nhập Excel" }),
  ).toHaveCount(0);
  await expect(
    toolbar.getByRole("button", { name: "Xuất Excel" }),
  ).toHaveCount(0);

  // Viewport fit on non-mobile viewports
  for (const viewport of [
    { width: 768, height: 1024 },
    { width: 1024, height: 760 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    const metrics = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  }

  // Mobile zero horizontal overflow, 32px equal-height pagination, and outer vertical scroll when overflowing
  await page.setViewportSize({ width: 375, height: 730 });
  const mobileMetrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(mobileMetrics.scrollWidth).toBeLessThanOrEqual(
    mobileMetrics.innerWidth,
  );
  const paging = page.getByRole("navigation", { name: "Phân trang ngành" });
  const sizeTrigger = paging.getByRole("button", {
    name: "Số dòng",
    exact: true,
  });
  const prevButton = paging.getByRole("button", { name: "Trang trước" });
  const jump = paging.getByRole("textbox", { name: "Đến trang" });
  const nextButton = paging.getByRole("button", { name: "Trang sau" });
  await expect(paging.getByText("5/5 Bản ghi")).toBeVisible();
  const pagingRow = (await paging.boundingBox())!;
  expect(
    await paging.evaluate((element) => element.scrollWidth),
  ).toBeLessThanOrEqual(Math.round(pagingRow.width));
  for (const box of [
    (await sizeTrigger.boundingBox())!,
    (await prevButton.boundingBox())!,
    (await jump.boundingBox())!,
    (await nextButton.boundingBox())!,
  ]) {
    expect(Math.abs(box.height - 32)).toBeLessThanOrEqual(1);
  }
  for (const box of [
    (await prevButton.boundingBox())!,
    (await jump.boundingBox())!,
    (await nextButton.boundingBox())!,
  ]) {
    expect(Math.abs(box.width - 32)).toBeLessThanOrEqual(1);
  }

  await page.setViewportSize({ width: 375, height: 420 });
  const mobileOverflow = await page.evaluate(() => {
    window.scrollTo(0, 120);
    const result = {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollY: window.scrollY,
    };
    window.scrollTo(0, 0);
    return result;
  });
  expect(mobileOverflow.scrollWidth).toBeLessThanOrEqual(
    mobileOverflow.innerWidth,
  );
  expect(mobileOverflow.scrollHeight).toBeGreaterThan(
    mobileOverflow.innerHeight,
  );
  expect(mobileOverflow.scrollY).toBeGreaterThan(0);

  // Desktop workflow
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(
    page.getByRole("button", { name: "Mở điều hướng" }),
  ).toBeHidden();

  // Reject duplicate trimmed/case-insensitive name
  await toolbar.getByRole("button", { name: "Thêm mới", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const nameInput = dialog.getByRole("textbox", { name: "Tên ngành" });
  await nameInput.fill(" ấu nhi ");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog.getByText(/Tên ngành đã tồn tại/)).toBeVisible();

  // Create a division and verify its empty classroom total in detail.
  await nameInput.fill("Dự trưởng");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Thêm ngành thành công/)).toBeVisible();
  await expect(paging.getByText("6/6 Bản ghi")).toBeVisible();
  const newRow = page.getByRole("row", { name: /Dự trưởng/ });
  await expect(newRow.getByRole("cell", { name: "0", exact: true })).toHaveCount(0);
  await newRow.click();
  await toolbar.getByRole("button", { name: "Xem", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("0", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Đóng", exact: true }).click();

  // Rename Ấu nhi -> Ấu nhi E2E and verify live propagation to /classrooms
  await page.getByRole("row", { name: /Ấu nhi/ }).click();
  await toolbar.getByRole("button", { name: "Sửa", exact: true }).click();
  const editDialog = page.getByRole("dialog");
  await editDialog.getByRole("textbox", { name: "Tên ngành" }).fill("Ấu nhi E2E");
  await editDialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(editDialog).toBeHidden();
  await expect(page.getByText(/Cập nhật ngành thành công/)).toBeVisible();

  // Navigate to /classrooms via desktop menu and verify live division rename agrees across pages
  await page.getByRole("button", { name: "Danh mục" }).hover();
  await page.getByRole("link", { name: "Lớp học", exact: true }).click();
  await expect(page).toHaveURL(/\/classrooms$/);
  await expect(page.getByText("Ấu nhi E2E", { exact: true }).first()).toBeVisible();

  // Navigate back to /divisions: protected delete refused (409), empty division delete succeeds (204)
  await page.getByRole("button", { name: "Danh mục" }).hover();
  await page.getByRole("link", { name: "Ngành", exact: true }).click();
  await expect(page).toHaveURL(/\/divisions$/);
  await expect(
    page.getByRole("heading", { name: "Ngành", exact: true }),
  ).toBeVisible();

  await page.getByRole("row", { name: /Ấu nhi E2E/ }).click();
  await toolbar.getByRole("button", { name: "Xóa", exact: true }).click();
  const refuseDialog = page.getByRole("alertdialog");
  await refuseDialog.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(
    refuseDialog.getByText(/Không thể xóa ngành đang có lớp học/),
  ).toBeVisible();
  await refuseDialog.getByRole("button", { name: "Hủy", exact: true }).click();

  await page.getByRole("row", { name: /Ấu nhi E2E/ }).click();
  await page.getByRole("row", { name: /Dự trưởng/ }).click();
  await toolbar.getByRole("button", { name: "Xóa", exact: true }).click();
  const allowDialog = page.getByRole("alertdialog");
  await allowDialog.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(allowDialog).toBeHidden();
  await expect(page.getByText(/Xóa ngành thành công/)).toBeVisible();
  await expect(paging.getByText("5/5 Bản ghi")).toBeVisible();
  assertBrowser();
});
