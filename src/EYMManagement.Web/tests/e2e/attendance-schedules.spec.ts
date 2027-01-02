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
    breadcrumb.getByText("Điểm danh", { exact: true }),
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

test("operations T6: edit a later occurrence after the series starts and preserve sibling hours (AC-13, AC-14, TC-07)", async ({ page }) => {
  const scheduleId = "91500000-0000-4000-8000-000000000001";
  const date = "2027-01-10";
  const laterPath = `/api/catalog/lesson-schedules/${scheduleId}/lessons/${date}`;
  const sessions = [
    { date: "2027-01-03", startTime: "09:00:12", endTime: "10:00:24" },
    { date, startTime: "09:00:12", endTime: "10:00:24" },
    { date: "2027-01-17", startTime: "09:00:12", endTime: "10:00:24" },
  ];
  const schedule = {
    id: scheduleId, name: "Started series with eligible lesson", note: "", status: "active",
    startDate: sessions[0].date, endDate: sessions[2].date, weekdays: ["sunday"],
    startTime: sessions[0].startTime, endTime: sessions[0].endTime,
    earlyAttendanceMinutes: 15, lateAttendanceMinutes: 20,
    earlyAttendanceMinutesText: "15", lateAttendanceMinutesText: "20",
    sessionCount: sessions.length, firstLesson: sessions[0], lessons: sessions,
  };
  await page.clock.setFixedTime(new Date("2027-01-08T12:00:00+07:00"));
  const writes: { path: string; body: unknown }[] = [];
  await stubCatalogApi(page);
  await page.route(matchesAttendanceScheduleApi, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "PUT" && pathname === laterPath) {
      const hours = request.postDataJSON() as { startTime: string; endTime: string };
      writes.push({ path: pathname, body: hours });
      sessions[1] = { ...sessions[1], ...hours };
      await route.fulfill({ json: schedule });
      return;
    }
    await route.fulfill({ json: pathname.endsWith(scheduleId)
      ? schedule
      : { items: [schedule], page: 1, pageSize: 25, totalCount: 1 },
    });
  });
  await openApp(page, "/attendance-schedules", {
    now: () => Date.parse("2027-01-08T12:00:00+07:00"),
    familyTtlSeconds: 7 * 24 * 3600,
  });
  await page.getByRole("row", { name: /Started series with eligible lesson/ }).click();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  const detail = page.getByRole("dialog").first();
  const dated = detail.getByRole("row").filter({ hasText: "10/01/2027" });
  await dated.getByRole("button", { name: "Sửa giờ buổi này" }).click();
  const editor = page.getByRole("dialog").last();
  await expect(editor.getByText("10/01/2027", { exact: true })).toBeVisible();
  await editor.getByLabel("Giờ bắt đầu").fill("09:30");
  await editor.getByLabel("Giờ kết thúc").fill("10:15");
  await editor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dated).toContainText("09:30");
  await expect(dated).toContainText("10:15");
  await expect(dated).toContainText("09:15");
  for (const sibling of ["03/01/2027", "17/01/2027"]) {
    const row = detail.getByRole("row").filter({ hasText: sibling });
    await expect(row).toContainText("09:00");
    await expect(row).toContainText("10:00");
  }
  expect(writes).toEqual([{ path: laterPath, body: { startTime: "09:30:00", endTime: "10:15:00" } }]);
  await page.clock.setFixedTime(new Date("2027-01-10T09:15:00+07:00"));
  await detail.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  await expect(dated.getByRole("button", { name: "Sửa giờ buổi này" }).and(page.locator(":enabled"))).toHaveCount(0);
});

test("operations T6: proposed QR cutoff blocks edits and a name change preserves saved hours (AC-14, TC-07, Q-03)", async ({ page }) => {
  const id = "91500000-0000-4000-8000-000000000002";
  const date = "2027-01-10";
  const seriesPath = `/api/catalog/lesson-schedules/${id}`;
  const override = { date, startTime: "08:00:27", endTime: "10:00:51" };
  const schedule = {
    id, name: "Fixture override series", note: "", status: "active",
    startDate: date, endDate: date, weekdays: ["sunday"],
    startTime: "09:00:00", endTime: "10:00:00",
    earlyAttendanceMinutes: 30, lateAttendanceMinutes: 10,
    earlyAttendanceMinutesText: "30", lateAttendanceMinutesText: "10",
    sessionCount: 1, firstLesson: override, lessons: [override],
  };
  const writes: { path: string; body: unknown }[] = [];
  await stubCatalogApi(page);
  await page.clock.setFixedTime(new Date(`${date}T07:15:00+07:00`));
  await page.route(matchesAttendanceScheduleApi, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "PUT") {
      const body = request.postDataJSON() as { name?: string };
      writes.push({ path: pathname, body });
      if (pathname !== seriesPath) {
        await route.fulfill({ status: 409, json: { code: "lesson_occurrence_started" } });
        return;
      }
      schedule.name = body.name!;
    }
    await route.fulfill({ json: pathname === seriesPath
      ? schedule
      : { items: [schedule], page: 1, pageSize: 25, totalCount: 1 },
    });
  });
  await openApp(page, "/attendance-schedules", { now: () => Date.parse(`${date}T07:15:00+07:00`) });
  await page.getByRole("row", { name: /Fixture override series/ }).click();
  const view = page.getByRole("button", { name: "Xem", exact: true });
  await view.click();
  const detail = page.getByRole("dialog").first();
  const dated = detail.getByRole("row", { name: /10\/01\/2027/ });
  await dated.getByRole("button", { name: "Sửa giờ buổi này" }).click();
  const occurrenceEditor = page.getByRole("dialog").last();
  await occurrenceEditor.getByLabel("Giờ bắt đầu").fill("07:30");
  await occurrenceEditor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(occurrenceEditor.getByText(/đã (mở|bắt đầu)|thời gian.*điểm danh/i)).toBeVisible();
  expect(writes).toEqual([]);
  await occurrenceEditor.getByRole("button", { name: /Hủy|Đóng/, exact: true }).first().click();
  await expect(dated).toContainText("08:00");
  await detail.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const seriesEditor = page.getByRole("dialog").last();
  await seriesEditor.getByLabel("Tên lịch điểm danh").fill("Renamed override series");
  await seriesEditor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByRole("row", { name: /Renamed override series/ })).toBeVisible();
  await expect(page.getByText(/thay thế.*(giờ|buổi)|ghi đè.*(giờ|buổi)/i)).toHaveCount(0);
  expect(writes).toEqual([{ path: seriesPath, body: expect.objectContaining({
    name: "Renamed override series", startTime: schedule.startTime, endTime: schedule.endTime, weekdays: schedule.weekdays,
  }) }]);
  await page.getByRole("row", { name: /Renamed override series/ }).click();
  await view.click();
  await expect(dated).toContainText("08:00");
  await expect(dated).toContainText("10:00");
});

const futureDate = "2027-01-10";
const futureScheduleId = "91500000-0000-4000-8000-000000000003";
const seriesPath = `/api/catalog/lesson-schedules/${futureScheduleId}`;
const occurrencePath = `${seriesPath}/lessons/${futureDate}`;
const futureSchedule = {
  id: futureScheduleId,
  name: "Series with saved override",
  note: "",
  status: "active",
  startDate: futureDate,
  endDate: futureDate,
  weekdays: ["sunday"],
  startTime: "09:00:00",
  endTime: "10:00:00",
  earlyAttendanceMinutes: 30,
  lateAttendanceMinutes: 10,
  earlyAttendanceMinutesText: "30",
  lateAttendanceMinutesText: "10",
  sessionCount: 1,
  firstLesson: { date: futureDate, startTime: "08:00:27", endTime: "09:00:51" },
  lessons: [{ date: futureDate, startTime: "08:00:27", endTime: "09:00:51" }],
};

const occurrenceConflicts = [
  {
    code: "resource_in_use",
    reason: /đã (có|được).*điểm danh|có dữ liệu điểm danh/i,
  },
  {
    code: "lesson_schedule_overlap",
    reason: /trùng.*10\/01\/2027.*10:00\s*[–-]\s*11:00/i,
    conflict: { date: futureDate, startTime: "10:00:00", endTime: "11:00:00" },
  },
  { code: "lesson_schedule_cancelled", reason: /đã hủy/i },
] as const;

for (const problem of occurrenceConflicts) {
  test(`operations T6: authoritative ${problem.code} preserves saved occurrence hours (AC-14, TC-07)`, async ({
    page,
  }) => {
    const clock = Date.parse(`${futureDate}T06:00:00+07:00`);
    await page.clock.setFixedTime(new Date(clock));
    await stubCatalogApi(page);
    let cancelled = false;
    const writes: { path: string; body: unknown }[] = [];
    await page.route(matchesAttendanceScheduleApi, (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (request.method() === "PUT") {
        writes.push({ path: pathname, body: request.postDataJSON() });
        if (problem.code === "lesson_schedule_cancelled") cancelled = true;
        return route.fulfill({
          status: 409,
          contentType: "application/problem+json",
          json: {
            code: problem.code,
            status: 409,
            ...("conflict" in problem ? { conflict: problem.conflict } : {}),
          },
        });
      }
      const detail = {
        ...futureSchedule,
        status: cancelled ? "cancelled" : "active",
      };
      return route.fulfill({
        json:
          pathname === seriesPath
            ? detail
            : { items: [detail], page: 1, pageSize: 25, totalCount: 1 },
      });
    });
    const openDetail = async () => {
      await page
        .getByRole("row", { name: /Series with saved override/ })
        .click();
      await page.getByRole("button", { name: "Xem", exact: true }).click();
    };
    const detail = page.getByRole("dialog").first();
    const dated = detail.getByRole("row", { name: /10\/01\/2027/ });
    const editHours = dated.getByRole("button", { name: "Sửa giờ buổi này" });
    await openApp(page, "/attendance-schedules", { now: () => clock });
    await openDetail();
    await editHours.click();
    const editor = page.getByRole("dialog").last();
    await editor.getByLabel("Giờ bắt đầu").fill("10:30");
    await editor.getByLabel("Giờ kết thúc").fill("11:30");
    await editor.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText(problem.reason).first()).toBeVisible();
    expect(writes).toEqual([
      {
        path: occurrencePath,
        body: { startTime: "10:30:00", endTime: "11:30:00" },
      },
    ]);
    await expect(page.getByText(/(cập nhật|lưu).*thành công/i)).toHaveCount(0);

    await page.reload();
    await openDetail();
    await expect(dated).toContainText(/08:00(?::27)?\s*[–-]\s*09:00/);
    await expect(dated).not.toContainText("10:30");
    if (cancelled) {
      await expect(detail.getByText("Đã hủy", { exact: true })).toBeVisible();
      await expect(editHours.and(page.locator(":enabled"))).toHaveCount(0);
    }
  });
}

test("operations T6: changing the series recurrence warns before replacing saved hours (AC-14, TC-07)", async ({
  page,
}) => {
  const clock = Date.parse("2027-01-09T07:15:00+07:00");
  await page.clock.setFixedTime(new Date(clock));
  await stubCatalogApi(page);
  let persisted = futureSchedule;
  const writes: { path: string; body: unknown }[] = [];
  await page.route(matchesAttendanceScheduleApi, (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "PUT" && pathname === seriesPath) {
      const body = request.postDataJSON() as {
        startTime: string;
        endTime: string;
      };
      writes.push({ path: pathname, body });
      const replacement = {
        date: futureDate,
        startTime: body.startTime,
        endTime: body.endTime,
      };
      persisted = {
        ...persisted,
        ...body,
        firstLesson: replacement,
        lessons: [replacement],
      };
    }
    return route.fulfill({
      json:
        pathname === seriesPath
          ? persisted
          : { items: [persisted], page: 1, pageSize: 25, totalCount: 1 },
    });
  });
  await openApp(page, "/attendance-schedules", { now: () => clock });
  const series = page.getByRole("row", { name: /Series with saved override/ });
  await series.click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const editor = page.getByRole("dialog").last();
  await editor.getByLabel("Giờ bắt đầu").fill("09:15");
  await editor.getByRole("button", { name: "Lưu", exact: true }).click();
  const warning = page.getByRole("alertdialog");
  await expect(
    warning
      .getByText(
        /(thay thế|ghi đè|tạo lại|mất).*(buổi|giờ|điều chỉnh)|(buổi|giờ|điều chỉnh).*(thay thế|ghi đè|tạo lại|mất)/i,
      )
      .first(),
  ).toBeVisible();
  expect(writes).toEqual([]);
  await warning
    .getByRole("button", { name: /^(Thay thế|Xác nhận|Tiếp tục|Lưu)( |$)/i })
    .click();
  await expect
    .poll(() => writes)
    .toEqual([
      {
        path: seriesPath,
        body: expect.objectContaining({
          startTime: "09:15:00",
          endTime: "10:00:00",
        }),
      },
    ]);
  await expect(editor).toBeHidden();
  await page.reload();
  await series.click();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  const dated = page
    .getByRole("dialog")
    .getByRole("row", { name: /10\/01\/2027/ });
  await expect(dated).toContainText("09:15");
  await expect(dated).not.toContainText("08:00");
});

test("operations T6: a QR opening that crosses midnight clamps to the lesson date (AC-13, AC-14, TC-07)", async ({
  page,
}) => {
  let clock = Date.parse("2027-01-09T23:45:00+07:00");
  await page.clock.setFixedTime(new Date(clock));
  await stubCatalogApi(page);
  const earlyLesson = {
    date: futureDate,
    startTime: "00:10:27",
    endTime: "01:00:00",
  };
  const schedule = {
    ...futureSchedule,
    startTime: earlyLesson.startTime,
    endTime: earlyLesson.endTime,
    firstLesson: earlyLesson,
    lessons: [earlyLesson],
  };
  await page.route(matchesAttendanceScheduleApi, (route) =>
    route.fulfill({
      json:
        new URL(route.request().url()).pathname === seriesPath
          ? schedule
          : { items: [schedule], page: 1, pageSize: 25, totalCount: 1 },
    }),
  );
  await openApp(page, "/attendance-schedules", { now: () => clock });
  await page.getByRole("row", { name: /Series with saved override/ }).click();
  const view = page.getByRole("button", { name: "Xem", exact: true });
  await view.click();
  const detail = page.getByRole("dialog");
  const dated = detail.getByRole("row", { name: /10\/01\/2027/ });
  await expect(dated).toContainText(/\b00:00\b/);
  await expect(dated).not.toContainText("23:40");
  const editHours = dated.getByRole("button", { name: "Sửa giờ buổi này" });
  await expect(editHours).toBeEnabled();
  clock = Date.parse(`${futureDate}T00:00:00+07:00`);
  await page.clock.setFixedTime(new Date(clock));
  await detail.getByRole("button", { name: "Đóng", exact: true }).click();
  await view.click();
  await expect(dated).toContainText(/\b00:00\b/);
  await expect(editHours.and(page.locator(":enabled"))).toHaveCount(0);
});

test("cancellation remains available through the last session on desktop and compact toolbars", async ({ page }) => {
  const beforeCutoff = new Date("2027-03-28T09:59:00+07:00");
  await page.clock.install({ time: beforeCutoff });
  await stubCatalogApi(page);
  const fixture = createAttendanceSchedulesApi(() => beforeCutoff);
  await page.route(matchesAttendanceScheduleApi, async (route) => {
    const request = route.request();
    const result = await fixture.handle(request.method(), new URL(request.url()), request.postDataJSON());
    await route.fulfill({ status: result.status, ...(result.body === undefined ? {} : { json: result.body }) });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, "/attendance-schedules", { now: () => beforeCutoff.getTime() });

  await page.getByRole("row", { name: /Giáo lý Mùa Chay 2027/ }).click();
  const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
  const edit = toolbar.getByRole("button", { name: "Sửa" });
  const cancel = toolbar.getByRole("button", { name: "Hủy lịch" });
  await expect(edit).toBeDisabled();
  await expect(cancel).toBeEnabled();

  await page.setViewportSize({ width: 375, height: 730 });
  await expect(edit).toBeDisabled();
  await expect(cancel).toBeEnabled();
  await page.clock.setSystemTime(new Date("2027-03-28T10:00:00+07:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(cancel).toBeDisabled();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(cancel).toBeDisabled();
});

