import { expect, test } from "@playwright/test";
import { observeBrowser, openApp, stubCatalogApi } from "../fixtures/browser";
import { createAttendanceSchedulesApi, matchesAttendanceScheduleApi } from "../fixtures/attendanceSchedulesApi";

test("manages saved schedules, enforces cutoff and slot release, and keeps the Dashboard demo independent", async ({
  page,
}) => {
  await page.clock.install({
    time: new Date("2026-12-25T10:00:00+07:00"),
  });
  await stubCatalogApi(page);
  const schedules = createAttendanceSchedulesApi(() => new Date("2026-12-25T10:00:00+07:00"));
  await page.route(matchesAttendanceScheduleApi, async (route) => {
    const request = route.request();
    const result = await schedules.handle(request.method(), new URL(request.url()), request.postDataJSON());
    await route.fulfill({
      status: result.status,
      ...(result.body === undefined ? {} : { json: result.body }),
      ...(result.status >= 400 ? { contentType: "application/problem+json" } : {}),
    });
  });
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page, "/attendance-schedules");

  const breadcrumb = page.getByRole("navigation", { name: "Đường dẫn" });
  await expect(
    breadcrumb.getByText("Giảng dạy", { exact: true }),
  ).toBeVisible();
  await expect(
    breadcrumb.getByText("Đăng ký lịch điểm danh", { exact: true }),
  ).toHaveAttribute("aria-current", "page");

  const heading = page.getByRole("heading", {
    name: "Đăng ký lịch điểm danh",
    exact: true,
  });
  await expect(heading).toBeVisible();
  expect(
    await heading.evaluate((element) =>
      Boolean(element.closest("section.panel")),
    ),
  ).toBe(true);

  const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
  await expect(toolbar.getByRole("button", { name: "Xóa" })).toHaveCount(0);
  await expect(
    toolbar.getByRole("button", { name: "Nhập Excel" }),
  ).toHaveCount(0);

  // Viewport fit on approved non-mobile viewports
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

  // Mobile 375px: zero horizontal overflow, 32px equal-height pagination, cumulative counts, and outer vertical scroll
  await page.setViewportSize({ width: 375, height: 730 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  const paging = page.getByRole("navigation", {
    name: "Phân trang lịch điểm danh",
  });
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

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(
    page.getByRole("button", { name: "Mở điều hướng" }),
  ).toBeHidden();
  const viewBtn = toolbar.getByRole("button", { name: "Xem", exact: true });
  const editBtn = toolbar.getByRole("button", { name: "Sửa", exact: true });
  const cancelBtn = toolbar.getByRole("button", {
    name: "Hủy lịch",
    exact: true,
  });

  // Started active schedule: View enabled, Edit & Cancel disabled
  await page
    .getByRole("row", { name: /Sinh hoạt học kỳ I — Khai giảng/ })
    .click();
  await expect(viewBtn).toBeEnabled();
  await expect(editBtn).toBeDisabled();
  await expect(cancelBtn).toBeDisabled();

  // Future eligible active schedule: View, Edit, Cancel all enabled
  await page
    .getByRole("row", { name: /Sinh hoạt học kỳ I — Khai giảng/ })
    .click();
  await page.getByRole("row", { name: /Giáo lý Mùa Chay 2027/ }).click();
  await expect(viewBtn).toBeEnabled();
  await expect(editBtn).toBeEnabled();
  await expect(cancelBtn).toBeEnabled();

  // Open detail modal and verify computed attendance window + sessions
  await viewBtn.click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByText("07:45 – 08:10")).toBeVisible();
  await expect(
    detail.getByRole("cell", { name: "07/03/2027", exact: true }),
  ).toBeVisible();
  await detail.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(detail).toBeHidden();

  // Create overlapping schedule -> rejected with conflicting date & time; touching endpoint accepted
  await toolbar.getByRole("button", { name: "Thêm mới", exact: true }).click();
  const editor = page.getByRole("dialog");
  await editor
    .getByRole("textbox", { name: "Tên lịch điểm danh" })
    .fill("Sinh hoạt thêm tháng 3");
  await editor.getByLabel("Từ ngày").fill("07/03/2027");
  await editor.getByLabel("Đến ngày").fill("14/03/2027");
  await editor.getByRole("textbox", { name: "Giờ bắt đầu" }).fill("09:00");
  await editor.getByRole("textbox", { name: "Giờ kết thúc" }).fill("11:00");
  await editor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(editor.getByText(/07\/03\/2027.*08:00–10:00/)).toBeVisible();

  await editor.getByRole("textbox", { name: "Giờ bắt đầu" }).fill("10:00");
  await editor.getByRole("textbox", { name: "Giờ kết thúc" }).fill("11:30");
  await editor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(
    page.getByText(/Đăng ký lịch điểm danh thành công/),
  ).toBeVisible();

  // Cancel "Giáo lý Mùa Chay 2027" -> frees 08:00–10:00 slot
  await cancelBtn.click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button", { name: "Hủy lịch", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText(/Hủy lịch điểm danh thành công/)).toBeVisible();
  await expect(editBtn).toBeDisabled();
  await expect(cancelBtn).toBeDisabled();

  // Reuse freed 08:00–10:00 slot on 07/03/2027
  await toolbar.getByRole("button", { name: "Thêm mới", exact: true }).click();
  const reuseEditor = page.getByRole("dialog");
  await reuseEditor
    .getByRole("textbox", { name: "Tên lịch điểm danh" })
    .fill("Lịch thay thế tháng 3");
  await reuseEditor.getByLabel("Từ ngày").fill("07/03/2027");
  await reuseEditor.getByLabel("Đến ngày").fill("07/03/2027");
  await reuseEditor.getByRole("textbox", { name: "Giờ bắt đầu" }).fill("08:00");
  await reuseEditor.getByRole("textbox", { name: "Giờ kết thúc" }).fill("10:00");
  await reuseEditor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(reuseEditor).toBeHidden();

  // Reload reads persisted registration state from the fixture API.
  await page.reload();
  await expect(page.getByRole("row", { name: /Lịch thay thế tháng 3/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Sinh hoạt thêm tháng 3/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Giáo lý Mùa Chay 2027.*Đã hủy/ })).toBeVisible();

  // The Dashboard still projects its own demo and cannot see live writes.
  await breadcrumb
    .getByRole("link", { name: "Tổng quan", exact: true })
    .click();
  const calendar = page.getByRole("region", {
    name: "Lịch bài học",
    exact: true,
  });
  await expect(calendar).toContainText("06/12/2026");
  // Navigate to March 2027 (Dec -> Jan -> Feb -> Mar)
  const nextMonth = calendar.getByRole("button", { name: "Tháng sau" });
  await nextMonth.click();
  await nextMonth.click();
  await nextMonth.click();
  await expect(calendar).not.toContainText("Lịch thay thế tháng 3");
  await expect(calendar).not.toContainText("Sinh hoạt thêm tháng 3");
  await expect(calendar).toContainText("Giáo lý Mùa Chay 2027");

  assertBrowser();
});
