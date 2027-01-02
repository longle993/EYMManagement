import { expect, test, type Page } from "@playwright/test";
import {
  ALL_TEST_PERMISSIONS,
  openApp,
  stubAccessApi,
  stubCatalogApi,
} from "../fixtures/browser";

const path = "/api/catalog/catechist-attendance";
const schedulePath = "/api/catalog/lesson-schedules";
const qrPath = "/api/catalog/qr-attendance/lessons";
const scheduleId = "91400000-0000-4000-8000-000000000001";
const secondScheduleId = "91400000-0000-4000-8000-000000000002";
const lessonDate = "2026-12-30";
const now = "2026-12-31T17:30:00Z";
const decemberNow = "2026-12-30T10:30:00+07:00";
const grants = ["VIEW", "CREATE", "UPDATE", "DELETE"].map((action) => ({
  function: "CATECHIST_ATTENDANCE",
  action,
}));

test.use({ timezoneId: "America/Los_Angeles" });

async function selectOption(page: Page, label: RegExp, option: RegExp) {
  await page
    .getByRole("dialog")
    .last()
    .getByRole("button", { name: label })
    .click();
  await page.getByRole("option", { name: option }).click();
}

const lesson = { date: lessonDate, startTime: "09:00:00", endTime: "10:00:00" };
const priorLesson = { ...lesson, date: "2026-12-23" };
const decemberSchedule = {
  id: scheduleId,
  name: "December fixture lesson",
  note: "",
  status: "active",
  startDate: priorLesson.date,
  endDate: lessonDate,
  weekdays: ["wednesday"],
  startTime: lesson.startTime,
  endTime: lesson.endTime,
  earlyAttendanceMinutes: 0,
  lateAttendanceMinutes: 0,
  earlyAttendanceMinutesText: "0",
  lateAttendanceMinutesText: "0",
  sessionCount: 2,
  firstLesson: priorLesson,
  lessons: [priorLesson, lesson],
};

async function stubSchedules(page: Page) {
  const other = {
    ...decemberSchedule,
    id: secondScheduleId,
    name: "Other fixture lesson",
  };
  await page.route(`**${schedulePath}**`, (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({
      json:
        pathname === schedulePath
          ? {
              items: [decemberSchedule, other],
              page: 1,
              pageSize: 25,
              totalCount: 2,
            }
          : pathname.endsWith(secondScheduleId)
            ? other
            : decemberSchedule,
    });
  });
}

const checkInTimeLabel = /Thời (gian|điểm) điểm danh/;

function attendanceRecord(catechistId: string, index: number) {
  return {
    id: `91400000-0000-4000-8000-${String(100 + index).padStart(12, "0")}`,
    month: "202612",
    catechistId,
    scheduleId,
    lessonDate,
    checkedInAt: `${lessonDate}T08:15:${String(index).padStart(2, "0")}`,
  };
}

test("operations T5: Vietnam rollover and exact-second backfill, read, correction and deletion (AC-10–12, TC-06, Q-02)", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(now));
  const catalog = await stubCatalogApi(page);
  const catechist = catalog.catechists[0];
  const created: {
    id: string;
    month: string;
    catechistId: string;
    scheduleId: string;
    lessonDate: string;
    checkedInAt: string;
  }[] = [];
  const writes: { method: string; path: string; body: unknown }[] = [];
  const details: string[] = [];
  const monthPages: string[] = [];
  await stubSchedules(page);
  await page.route(`**${path}**`, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const [, month, id] = pathname.slice(path.length).split("/");
    const method = request.method();
    if (method === "GET" && !id) {
      monthPages.push(month);
      const items = created.filter((record) => record.month === month);
      await route.fulfill({
        json: { items, page: 1, pageSize: 25, totalCount: items.length },
      });
      return;
    }
    if (method === "GET") {
      details.push(pathname);
      const match = created.find(
        (record) => record.id === id && record.month === month,
      );
      await route.fulfill(
        match
          ? { json: match }
          : { status: 404, json: { code: "resource_not_found" } },
      );
      return;
    }
    const body = request.postDataJSON();
    writes.push({ method, path: pathname, body });
    if (method === "POST" && pathname === path) {
      const input = body as Omit<(typeof created)[number], "id" | "month">;
      if (
        created.some(
          (record) =>
            record.checkedInAt === input.checkedInAt &&
            record.catechistId === input.catechistId &&
            record.scheduleId === input.scheduleId,
        )
      ) {
        await route.fulfill({
          status: 409,
          json: { code: "duplicate_attendance" },
        });
        return;
      }
      const record = {
        ...input,
        month: "202612",
        id: `91400000-0000-4000-8000-${String(10 + created.length).padStart(12, "0")}`,
      };
      created.push(record);
      await route.fulfill({ status: 201, json: record });
      return;
    }
    const record = created.find(
      (item) => item.id === id && item.month === month,
    );
    if (!record) {
      await route.fulfill({
        status: 404,
        json: { code: "resource_not_found" },
      });
      return;
    }
    if (method === "PUT") {
      record.checkedInAt = (body as { checkedInAt: string }).checkedInAt;
      await route.fulfill({ json: record });
    } else if (method === "DELETE") {
      created.splice(created.indexOf(record), 1);
      await route.fulfill({ status: 204 });
    } else {
      await route.fulfill({ status: 405 });
    }
  });

  await openApp(page, "/catechist-attendance", {
    permissions: [...ALL_TEST_PERMISSIONS, ...grants],
    now: () => Date.parse(now),
  });
  await expect.poll(() => monthPages[0]).toBe("202701");

  const add = page.getByRole("button", { name: /Thêm mới|Thêm điểm danh/ });
  const rowAt = (time: string) =>
    page.getByRole("row").filter({ hasText: time });
  const enter = async (time: string) => {
    await add.click();
    await selectOption(page, /Giáo lý viên/, new RegExp(catechist.givenName));
    await selectOption(page, /Lịch điểm danh/, /December fixture lesson/);
    await selectOption(page, /Buổi học|Ngày học/, /30\/12\/2026/);
    const form = page.getByRole("dialog").last();
    await form.getByLabel(checkInTimeLabel).fill(time);
    await form.getByRole("button", { name: "Lưu", exact: true }).click();
  };
  const firstTime = `${lessonDate}T07:20:14`;
  const secondTime = `${lessonDate}T07:20:47`;
  await enter(firstTime);
  await expect(rowAt("07:20:14")).toBeVisible();
  expect(monthPages).toContain("202612");
  await enter(secondTime);
  await expect(rowAt("07:20:47")).toBeVisible();
  for (const record of created) {
    const time = record.checkedInAt.slice(-8);
    await rowAt(time).click();
    await page.getByRole("button", { name: "Xem", exact: true }).click();
    const detail = page.getByRole("dialog");
    await expect(detail.getByText(new RegExp(time))).toBeVisible();
    expect(details).toContain(`${path}/202612/${record.id}`);
    await detail.getByRole("button", { name: "Đóng", exact: true }).click();
  }
  await enter(firstTime);
  const duplicate = page.getByRole("dialog").last();
  await expect(duplicate.getByText(/đã có|đã tồn tại|trùng/i)).toBeVisible();
  await duplicate
    .getByRole("button", { name: /Hủy|Đóng/, exact: true })
    .first()
    .click();
  await expect(rowAt("07:20:14")).toBeVisible();
  await expect(rowAt("07:20:47")).toBeVisible();
  expect(writes).toEqual(
    [firstTime, secondTime, firstTime].map((checkedInAt) => ({
      method: "POST",
      path,
      body: { catechistId: catechist.id, scheduleId, lessonDate, checkedInAt },
    })),
  );

  const [first, second] = created;
  await rowAt("07:20:14").click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const editor = page.getByRole("dialog").last();
  const corrected = `${lessonDate}T07:21:05`;
  await editor.getByLabel(checkInTimeLabel).fill(corrected);
  await editor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(rowAt("07:21:05")).toBeVisible();
  expect(writes.at(-1)).toEqual({
    method: "PUT",
    path: `${path}/202612/${first.id}`,
    body: { checkedInAt: corrected },
  });
  await rowAt("07:20:47").click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: /Xóa|Xác nhận/ })
    .click();
  await expect(rowAt("07:20:47")).toHaveCount(0);
  await expect(rowAt("07:21:05")).toBeVisible();
  expect(writes.at(-1)).toMatchObject({
    method: "DELETE",
    path: `${path}/202612/${second.id}`,
  });
});

test("operations T5: create-only access can open the composer without reading the register (AC-18, TC-06, TC-10)", async ({
  page,
}) => {
  await stubCatalogApi(page);
  const reads: string[] = [];
  await page.route(`**${path}**`, (route) => {
    reads.push(route.request().method());
    return route.fulfill({ status: 403, json: { code: "forbidden" } });
  });
  await openApp(page, "/catechist-attendance", {
    isAdministrator: false,
    permissions: [
      { function: "CATECHIST_ATTENDANCE", action: "CREATE" },
      { function: "CATECHIST", action: "VIEW" },
      { function: "LESSON_SCHEDULE", action: "VIEW" },
    ],
  });
  await page.getByRole("button", { name: /Thêm mới|Thêm điểm danh/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(reads).toEqual([]);
  await openApp(page, "/qr-attendance", { isAdministrator: false });
  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
});

test("operations T5: page and filter the register and open a pre-existing QR check-in (AC-10, TC-06)", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(decemberNow));
  const catalog = await stubCatalogApi(page);
  const [catechist, otherCatechist] = catalog.catechists;
  await stubSchedules(page);
  // QR and manual check-ins have the same response shape and share the register.
  const qrRecord = {
    ...attendanceRecord(catechist.id, 51),
    checkedInAt: `${lessonDate}T09:00:42`,
  };
  const records = [
    ...Array.from({ length: 50 }, (_, index) =>
      attendanceRecord(otherCatechist.id, index),
    ),
    qrRecord,
    { ...attendanceRecord(catechist.id, 52), scheduleId: secondScheduleId },
    {
      ...attendanceRecord(catechist.id, 53),
      lessonDate: "2026-12-23",
      checkedInAt: "2026-12-23T08:15:53",
    },
  ];
  const filters = ["catechistId", "scheduleId", "lessonDate"] as const;
  const pages: Record<string, string>[] = [];
  const details: string[] = [];
  await page.route(`**${path}/202612**`, (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname !== `${path}/202612`) {
      details.push(pathname);
      const item = records.find((record) => pathname.endsWith(record.id));
      return route.fulfill(item ? { json: item } : { status: 404 });
    }
    pages.push(Object.fromEntries(searchParams));
    const pageSize = Number(searchParams.get("pageSize") ?? "25");
    const pageNumber = Number(searchParams.get("page") ?? "1");
    const matches = records.filter((record) =>
      filters.every(
        (key) =>
          !searchParams.has(key) || searchParams.get(key) === record[key],
      ),
    );
    return route.fulfill({
      json: {
        items: matches.slice(
          (pageNumber - 1) * pageSize,
          pageNumber * pageSize,
        ),
        page: pageNumber,
        pageSize,
        totalCount: matches.length,
      },
    });
  });
  await openApp(page, "/catechist-attendance", {
    now: () => Date.parse(decemberNow),
    isAdministrator: false,
    permissions: [
      { function: "CATECHIST_ATTENDANCE", action: "VIEW" },
      { function: "CATECHIST", action: "VIEW" },
      { function: "LESSON_SCHEDULE", action: "VIEW" },
    ],
  });
  const qrRow = page.getByRole("row").filter({ hasText: "09:00:42" });
  await expect(
    page.getByRole("row").filter({ hasText: "08:15:00" }),
  ).toBeVisible();
  await expect(qrRow).toHaveCount(0);
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect.poll(() => pages.some(({ page }) => page === "2")).toBe(true);

  await page.getByRole("button", { name: /Giáo lý viên/i }).click();
  await page
    .getByRole("option", { name: new RegExp(catechist.givenName) })
    .click();
  await expect(qrRow).toBeVisible();
  await expect.poll(() => pages.at(-1)?.catechistId).toBe(catechist.id);
  expect(pages.at(-1)?.page ?? "1").toBe("1");
  await expect(
    page.getByRole("row").filter({ hasText: "08:15:52" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Lịch điểm danh/i }).click();
  await page.getByRole("option", { name: "December fixture lesson" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "08:15:52" }),
  ).toHaveCount(0);
  await expect.poll(() => pages.at(-1)?.scheduleId).toBe(scheduleId);
  await expect(
    page.getByRole("row").filter({ hasText: "08:15:53" }),
  ).toBeVisible();

  const dateFilter = page.getByLabel(/Buổi học|Ngày học/i);
  const nativeDate = (await dateFilter.getAttribute("type")) === "date";
  await dateFilter.fill(nativeDate ? lessonDate : "30/12/2026");
  await dateFilter.press("Tab");
  await expect
    .poll(() => pages.at(-1))
    .toMatchObject({
      catechistId: catechist.id,
      scheduleId,
      lessonDate,
    });
  await expect(
    page.getByRole("row").filter({ hasText: "08:15:53" }),
  ).toHaveCount(0);
  const beforeReload = pages.length;
  await page.reload();
  await expect
    .poll(() => pages[beforeReload])
    .toMatchObject({
      catechistId: catechist.id,
      scheduleId,
      lessonDate,
    });
  await expect(
    page.getByRole("row").filter({ hasText: "08:15:53" }),
  ).toHaveCount(0);
  await qrRow.click();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  await expect(page.getByRole("dialog").getByText(/09:00:42/)).toBeVisible();
  expect(details).toContain(`${path}/202612/${qrRecord.id}`);

  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đóng", exact: true })
    .click();
  await dateFilter.fill(nativeDate ? "2026-12-29" : "29/12/2026");
  await dateFilter.press("Tab");
  await expect.poll(() => pages.at(-1)?.lessonDate).toBe("2026-12-29");
  await expect(
    page.getByText(/Không có (dữ liệu|bản ghi|kết quả|điểm danh)/i).first(),
  ).toBeVisible();
  await expect(qrRow).toHaveCount(0);
});

test("operations T5: a wrong lesson date and a future wall time cannot create a check-in (AC-11, TC-06)", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(decemberNow));
  const {
    catechists: [catechist],
  } = await stubCatalogApi(page);
  await stubSchedules(page);
  const existing = attendanceRecord(catechist.id, 1);
  const wrongDate = "2026-12-29T08:15:02";
  const future = `${lessonDate}T11:00:16`;
  const invalid: Partial<Record<string, string>> = {
    [wrongDate]: "Thời điểm điểm danh phải cùng ngày với buổi học.",
    [future]: "Thời điểm điểm danh không được ở trong tương lai.",
  };
  const attempts: string[] = [];
  await page.route(`**${path}**`, (route) => {
    const request = route.request();
    if (request.method() === "GET")
      return route.fulfill({
        json: { items: [existing], page: 1, pageSize: 25, totalCount: 1 },
      });
    const { checkedInAt } = request.postDataJSON() as { checkedInAt: string };
    attempts.push(checkedInAt);
    const reason = invalid[checkedInAt];
    return route.fulfill(
      reason
        ? {
            status: 400,
            contentType: "application/problem+json",
            json: {
              code: "validation_failed",
              errors: { checkedInAt: [reason] },
            },
          }
        : {
            status: 201,
            json: { ...existing, id: secondScheduleId, checkedInAt },
          },
    );
  });
  await openApp(page, "/catechist-attendance", {
    now: () => Date.parse(decemberNow),
    permissions: [...ALL_TEST_PERMISSIONS, ...grants],
  });
  const existingRow = page
    .getByRole("row", { includeHidden: true })
    .filter({ hasText: "08:15:01" });
  await expect(existingRow).toBeVisible();
  await page.getByRole("button", { name: /Thêm mới|Thêm điểm danh/ }).click();
  await selectOption(page, /Giáo lý viên/, new RegExp(catechist.givenName));
  await selectOption(page, /Lịch điểm danh/, /December fixture lesson/);
  await selectOption(page, /Buổi học|Ngày học/, /30\/12\/2026/);
  const form = page.getByRole("dialog").last();
  const time = form.getByLabel(checkInTimeLabel);
  await time.fill(wrongDate);
  await form.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(
    form.getByText(/(phải|không được).*(ngày|buổi)|khác ngày/i).first(),
  ).toBeVisible();
  await time.fill(future);
  await form.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(
    form.getByText(/tương lai|sau thời điểm hiện tại/i).first(),
  ).toBeVisible();
  await expect(time).toHaveValue(future);
  expect(attempts.every((attempt) => attempt in invalid)).toBe(true);
  await expect(existingRow).toBeVisible();
  await expect(page.getByText(/điểm danh thành công/i)).toHaveCount(0);
});

for (const method of ["PUT", "DELETE"] as const) {
  test(`operations T5: stale ${method} reports failure and reloads the selected check-in's month (AC-12, TC-06, TC-10)`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date(decemberNow));
    const {
      catechists: [catechist],
    } = await stubCatalogApi(page);
    await stubSchedules(page);
    const kept = attendanceRecord(catechist.id, 1);
    const stale = attendanceRecord(catechist.id, 2);
    const exactPath = `${path}/202612/${stale.id}`;
    const writes: { method: string; path: string; body: unknown }[] = [];
    let monthReads = 0;
    let removedElsewhere = false;
    await page.route(`**${path}**`, (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (request.method() === "GET" && pathname === `${path}/202612`) {
        monthReads += 1;
        const items = removedElsewhere ? [kept] : [kept, stale];
        return route.fulfill({
          json: { items, page: 1, pageSize: 25, totalCount: items.length },
        });
      }
      if (
        request.method() === "GET" &&
        !removedElsewhere &&
        pathname === exactPath
      )
        return route.fulfill({ json: stale });
      if (request.method() !== "GET") {
        writes.push({
          method: request.method(),
          path: pathname,
          body: request.postDataJSON(),
        });
        removedElsewhere = true;
      }
      return route.fulfill({
        status: 404,
        contentType: "application/problem+json",
        json: { code: "resource_not_found", status: 404 },
      });
    });
    await openApp(page, "/catechist-attendance", {
      now: () => Date.parse(decemberNow),
      permissions: [...ALL_TEST_PERMISSIONS, ...grants],
    });
    await page.getByRole("row").filter({ hasText: "08:15:02" }).click();
    const before = monthReads;
    const checkedInAt = `${lessonDate}T08:16:03`;
    if (method === "PUT") {
      await page.getByRole("button", { name: "Sửa", exact: true }).click();
      const editor = page.getByRole("dialog").last();
      await editor.getByLabel(checkInTimeLabel).fill(checkedInAt);
      await editor.getByRole("button", { name: "Lưu", exact: true }).click();
    } else {
      await page.getByRole("button", { name: "Xóa", exact: true }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: /Xóa|Xác nhận/ })
        .click();
    }
    await expect(
      page
        .getByText(
          /không (tìm thấy|còn tồn tại)|không thể (lưu|cập nhật|xóa)|đã bị xóa/i,
        )
        .first(),
    ).toBeVisible();
    expect(writes).toEqual([
      {
        method,
        path: exactPath,
        body: method === "PUT" ? { checkedInAt } : null,
      },
    ]);
    await expect.poll(() => monthReads).toBeGreaterThan(before);
    const rows = page.getByRole("row", { includeHidden: true });
    await expect(rows.filter({ hasText: "08:15:02" })).toHaveCount(0);
    await expect(rows.filter({ hasText: "08:15:01" })).toBeVisible();
    await expect(
      page.getByText(/(điểm danh|cập nhật|xóa) thành công/i),
    ).toHaveCount(0);
  });
}

for (const { action, button, role } of [
  { action: "VIEW", button: "Xem", role: "dialog" },
  { action: "UPDATE", button: "Sửa", role: "dialog" },
  { action: "DELETE", button: "Xóa", role: "alertdialog" },
] as const) {
  test(`operations T5: revoking attendance ${action} closes an open dialog in the same session (CV-01)`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date(decemberNow));
    const {
      catechists: [catechist],
    } = await stubCatalogApi(page);
    await stubSchedules(page);
    const options = {
      now: () => Date.parse(decemberNow),
      isAdministrator: false,
      permissions: [
        ...grants,
        { function: "CATECHIST", action: "VIEW" },
        { function: "LESSON_SCHEDULE", action: "VIEW" },
      ],
    };
    const access = await stubAccessApi(page, options);
    const entry = attendanceRecord(catechist.id, 17);
    const attempts: string[] = [];
    await page.route(`**${path}**`, (route) => {
      const request = route.request();
      if (request.method() !== "GET") {
        attempts.push(request.method());
        return route.fulfill({ status: 403, json: { code: "forbidden" } });
      }
      return route.fulfill({
        json: new URL(request.url()).pathname.endsWith(entry.id)
          ? entry
          : { items: [entry], page: 1, pageSize: 25, totalCount: 1 },
      });
    });
    await openApp(page, "/catechist-attendance", options);
    const sessionId = access.getActiveSessionId();
    expect(sessionId).toBeTruthy();

    const record = page.getByRole("row").filter({ hasText: "08:15:17" });
    await record.click();
    const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
    const actionButton = toolbar.getByRole("button", { name: button, exact: true });
    await actionButton.click();
    const dialog = page.getByRole(role);
    await expect(dialog).toBeVisible();
    if (action === "VIEW") {
      await expect(dialog.getByText(/08:15:17/)).toBeVisible();
    } else if (action === "UPDATE") {
      await expect(dialog.getByLabel(checkInTimeLabel)).toHaveValue(entry.checkedInAt);
    } else {
      await expect(dialog.getByRole("button", { name: "Xóa", exact: true })).toBeEnabled();
    }

    access.setPermissions(
      options.permissions.filter(
        (grant) =>
          grant.function !== "CATECHIST_ATTENDANCE" || grant.action !== action,
      ),
    );
    const accessRead = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/access/me" && response.ok(),
    );
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    const revised = await (await accessRead).json();
    expect(revised.permissions).not.toContainEqual({
      function: "CATECHIST_ATTENDANCE",
      action,
    });
    await expect(dialog).toHaveCount(0);
    await expect(actionButton).toHaveCount(0);
    if (action === "VIEW") {
      await expect(record).toHaveCount(0);
      await expect(page.getByRole("button", { name: /Thêm mới|Thêm điểm danh/ })).toBeVisible();
    } else {
      await expect(record).toBeVisible();
    }
    expect(access.getActiveSessionId()).toBe(sessionId);
    expect(attempts).toEqual([]);
  });
}

for (const method of ["POST", "PUT"] as const) {
  test(`operations T5: an unconfirmed attendance ${method} waits for a successful recovery read (CV-03)`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date(decemberNow));
    const {
      catechists: [catechist],
    } = await stubCatalogApi(page);
    await stubSchedules(page);
    const original = attendanceRecord(catechist.id, 31);
    const attemptedTime = `${lessonDate}T08:16:32`;
    const committed = {
      ...original,
      id: method === "POST" ? attendanceRecord(catechist.id, 32).id : original.id,
      checkedInAt: attemptedTime,
    };
    const recordPath = `${path}/202612/${original.id}`;
    const writes: { method: string; pathname: string }[] = [];
    let didCommit = false;
    let allowRecovery = false;
    let failedReads = 0;
    let recoveredReads = 0;
    await page.route(`**${path}**`, async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const verb = request.method();
      if (verb !== "GET") {
        writes.push({ method: verb, pathname });
        didCommit = true;
        await route.abort("failed");
        return;
      }
      if (didCommit && !allowRecovery) {
        failedReads += 1;
        await route.fulfill({ status: 503, json: { code: "unavailable" } });
        return;
      }
      if (didCommit) recoveredReads += 1;
      const current = didCommit ? committed : original;
      const items = method === "POST" && didCommit ? [original, current] : [current];
      await route.fulfill({
        json: pathname === recordPath
          ? current
          : { items, page: 1, pageSize: 25, totalCount: items.length },
      });
    });
    await openApp(page, "/catechist-attendance", {
      now: () => Date.parse(decemberNow),
      permissions: [...ALL_TEST_PERMISSIONS, ...grants],
    });
    const row = page.getByRole("row").filter({ hasText: "08:15:31" });
    await expect(row).toBeVisible();
    if (method === "POST") {
      await page.getByRole("button", { name: /Thêm mới|Thêm điểm danh/ }).click();
      await selectOption(page, /Giáo lý viên/, new RegExp(catechist.givenName));
      await selectOption(page, /Lịch điểm danh/, /December fixture lesson/);
      await selectOption(page, /Buổi học|Ngày học/, /30\/12\/2026/);
    } else {
      await row.click();
      await page.getByRole("button", { name: "Sửa", exact: true }).click();
    }
    const dialog = page.getByRole("dialog").last();
    await dialog.getByLabel(checkInTimeLabel).fill(attemptedTime);
    const save = dialog.getByRole("button", { name: "Lưu", exact: true });
    await save.click();
    await expect.poll(() => writes).toEqual([
      { method, pathname: method === "POST" ? path : recordPath },
    ]);
    await expect.poll(() => failedReads).toBeGreaterThan(0);
    await expect(save).toBeDisabled();
    const retry = dialog.getByRole("button", { name: "Thử lại", exact: true });
    // An explicit retry that still fails must not permit the same write to be sent again.
    const beforeFailedRetry = failedReads;
    await retry.click();
    await expect.poll(() => failedReads).toBeGreaterThan(beforeFailedRetry);
    await expect(save).toBeDisabled();
    expect(writes).toHaveLength(1);
    await expect(page.getByText(/điểm danh thành công/i)).toHaveCount(0);

    allowRecovery = true;
    await retry.click();
    await expect.poll(() => recoveredReads).toBeGreaterThan(0);
    await expect(
      page.getByRole("row", { includeHidden: true }).filter({ hasText: "08:16:32" }),
    ).toBeVisible();
    expect(writes).toHaveLength(1);
  });
}

test("operations T5: scan the second eligible QR candidate (AC-03, AC-10, Q-01)", async ({
  page,
}) => {
  const token = "synthetic-attendance-qr";
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 32;
        const stream = canvas.captureStream(15);
        const track =
          stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
        const timer = setInterval(() => {
          const context = canvas.getContext("2d")!;
          context.fillStyle = "#fff";
          context.fillRect(0, 0, 32, 32);
          track.requestFrame();
        }, 65);
        const stop = track.stop.bind(track);
        track.stop = () => {
          clearInterval(timer);
          stop();
        };
        return stream;
      },
    });
  });
  await page.route(/\/jsqr(?:\.js|\/dist\/jsQR\.js)(?:\?|$)/i, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export default () => ({ data: ${JSON.stringify(token)} });`,
    }),
  );
  const candidates = [scheduleId, secondScheduleId].map((id, index) => ({
    scheduleId: id,
    lessonDate,
    name: `QR candidate ${index + 1}`,
    startsAt: `${lessonDate}T09:00:00+07:00`,
    endsAt: `${lessonDate}T10:00:00+07:00`,
    checkInOpensAt: `${lessonDate}T08:30:00+07:00`,
    checkInClosesAt: `${lessonDate}T09:15:00+07:00`,
    windowStatus: "open",
  }));
  const scans: { path: string; body: unknown }[] = [];
  const receipt = {
    displayName: "Synthetic catechist",
    checkedInAt: `${lessonDate}T09:00:01+07:00`,
  };
  await page.route(`**${qrPath}**`, (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "POST") {
      scans.push({ path: pathname, body: request.postDataJSON() });
      return route.fulfill({ status: 201, json: receipt });
    }
    return route.fulfill({
      json:
        pathname === qrPath
          ? { serverNow: receipt.checkedInAt, items: candidates }
          : { total: scans.length, recent: scans.length ? [receipt] : [] },
    });
  });
  await openApp(page, "/qr-attendance", {
    permissions: [{ function: "QR_ATTENDANCE", action: "SCAN" }],
    isAdministrator: false,
  });
  await page
    .locator("#workspace")
    .getByRole("button", { name: "Điểm danh", exact: true }).click();
  await page.getByRole("radio", { name: /QR candidate 2/ }).click();
  await page.getByRole("button", { name: "Mở camera" }).click();
  const confirmation = page
    .getByRole("dialog")
    .getByText("Điểm danh thành công", { exact: true });
  await expect(confirmation).toBeVisible();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("paragraph")
      .filter({ hasText: receipt.displayName }),
  ).toBeVisible();
  expect(scans).toEqual([
    {
      path: `${qrPath}/${secondScheduleId}/${lessonDate}/scan`,
      body: { token },
    },
  ]);
});
