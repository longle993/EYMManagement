import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  ALL_TEST_PERMISSIONS,
  openApp,
  stubAccessApi,
  stubCatalogApi,
} from "../fixtures/browser";

const path = "/api/catalog/child-enrollments";
const sourceId = "91300000-0000-4000-8000-000000000001";
const replacementId = "91300000-0000-4000-8000-000000000002";
const permissions = ["VIEW", "CREATE", "UPDATE", "DELETE"].map((action) => ({
  function: "CHILD_ENROLLMENT",
  action,
}));

async function openParent(page: Page, rowText: string) {
  await page.getByRole("row").filter({ hasText: rowText }).first().click();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  const detail = page.getByRole("dialog").first();
  await expect(
    detail.getByText(/Ghi danh/, { exact: false }).first(),
  ).toBeVisible();
  return detail;
}

async function submitEnrollment(
  page: Page,
  parent: Locator,
  childName: string,
) {
  await parent.getByRole("button", { name: "Ghi danh", exact: true }).click();
  const dialog = page.getByRole("dialog").last();
  await dialog.getByRole("button", { name: /Thiếu nhi/ }).click();
  await page.getByRole("option", { name: new RegExp(childName) }).click();
  await dialog
    .getByRole("button", { name: /Lưu|Xác nhận|Ghi danh/, exact: true })
    .click();
}

test("operations T4: a committed transfer with a lost reply reconciles before another write (AC-07, AC-09, AC-18, TC-05, TC-10, Q-05)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const year = catalog.getCurrentAcademicYearId()!;
  const [source, destination] = catalog.classrooms.filter(
    ({ academicYearId }) => academicYearId === year,
  );
  const child = catalog.children[0];
  const sourceEnrollment = {
    id: sourceId,
    academicYearId: year,
    childId: child.id,
    classroomId: source.id,
  };
  let active = sourceEnrollment;
  let droppedResponse = false;
  let heldReads = 0;
  let release!: () => void;
  const refreshGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const writes: { pathname: string; body: unknown }[] = [];
  const reads: Record<string, string>[] = [];
  await page.route(`**${path}**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "GET" && url.pathname === path) {
      reads.push(Object.fromEntries(url.searchParams));
      if (droppedResponse) {
        heldReads += 1;
        await refreshGate;
      }
      const childFilter = url.searchParams.get("childId");
      const classroomFilter = url.searchParams.get("classroomId");
      const matches =
        (!childFilter || childFilter === active.childId) &&
        (!classroomFilter || classroomFilter === active.classroomId);
      await route.fulfill({
        headers: { "EYM-Year-Scope": "all" },
        json: {
          page: 1,
          pageSize: 25,
          items: matches ? [active] : [],
          totalCount: matches ? 1 : 0,
        },
      });
      return;
    }
    writes.push({ pathname: url.pathname, body: req.postDataJSON() });
    if (
      req.method() === "POST" &&
      url.pathname === `${path}/${sourceId}/transfer`
    ) {
      active = {
        ...sourceEnrollment,
        id: replacementId,
        classroomId: destination.id,
      };
      droppedResponse = true;
      await route.abort("failed");
      return;
    }
    await route.fulfill({ status: 405 });
  });

  await openApp(page, "/classrooms", {
    permissions: [...ALL_TEST_PERMISSIONS, ...permissions],
  });
  const parent = await openParent(page, source.classCode);
  const enrollment = parent
    .getByRole("row")
    .filter({ hasText: child.givenName });
  await expect(enrollment).toBeVisible();
  expect(reads).toContainEqual(
    expect.objectContaining({
      classroomId: source.id,
      academicYearId: year,
      page: "1",
    }),
  );
  await enrollment.getByRole("button", { name: /Chuyển lớp/ }).click();
  const transfer = page.getByRole("dialog").last();
  await transfer
    .getByRole("button", { name: /Lớp đích|Lớp chuyển đến|Chọn lớp/ })
    .click();
  await page
    .getByRole("option", { name: new RegExp(destination.classCode) })
    .click();
  try {
    await transfer.getByRole("button", { name: /Xác nhận|Chuyển lớp/ }).click();
    await expect(
      page.getByText(/Chưa thể xác nhận|Chưa xác nhận được/),
    ).toBeVisible();
    await expect(page.getByText(/Chuyển lớp thành công/)).toHaveCount(0);
    await expect.poll(() => heldReads).toBeGreaterThan(0);
    await expect(
      page
        .getByRole("button", { name: /Chuyển lớp|Rút ghi danh/ })
        .filter({ visible: true })
        .and(page.locator(":enabled")),
    ).toHaveCount(0);
    expect(writes).toEqual([
      {
        pathname: `${path}/${sourceId}/transfer`,
        body: { classroomId: destination.id },
      },
    ]);
  } finally {
    release();
  }
  await expect(enrollment).toHaveCount(0);
  await parent.getByRole("button", { name: "Đóng", exact: true }).click();
  const newClass = await openParent(page, destination.classCode);
  await expect(
    newClass.getByRole("row").filter({ hasText: child.givenName }),
  ).toBeVisible();
  await openApp(page, "/children");
  const childDetail = await openParent(page, child.givenName);
  await expect(
    childDetail.getByRole("row").filter({ hasText: destination.classCode }),
  ).toBeVisible();
  await expect(
    childDetail.getByRole("row").filter({ hasText: source.classCode }),
  ).toHaveCount(0);
  expect(reads).toContainEqual(
    expect.objectContaining({ childId: child.id, page: "1" }),
  );
});

test("operations T4: authorized classroom enrollment hides denied child labels and reads (AC-07, AC-18, TC-05, TC-10)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const academicYearId = catalog.getCurrentAcademicYearId()!;
  const classroom = catalog.classrooms.find(
    (row) => row.academicYearId === academicYearId,
  )!;
  const childId = catalog.children[0].id;
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(new URL(request.url()).pathname),
  );
  await page.route(`**${path}?*`, (route) =>
    route.fulfill({
      headers: {
        "EYM-Year-Scope": catalog.computeYearScopeMarker(academicYearId),
      },
      json: {
        items: [
          { id: sourceId, childId, classroomId: classroom.id, academicYearId },
        ],
        page: 1,
        pageSize: 25,
        totalCount: 1,
      },
    }),
  );
  await openApp(page, "/classrooms", {
    isAdministrator: false,
    permissions: [{ function: "CLASS", action: "VIEW" }, ...permissions],
  });
  const detail = await openParent(page, classroom.classCode);
  const row = detail.getByRole("row").filter({ hasText: "Không có quyền xem" });
  await expect(row).toBeVisible();
  await expect(row).not.toContainText(childId);
  await expect(
    row
      .getByRole("button", { name: /Chuyển lớp|Rút ghi danh/ })
      .and(page.locator(":enabled")),
  ).toHaveCount(0);
  expect(
    requests.filter((request) => request.startsWith("/api/catalog/children")),
  ).toEqual([]);
});

test("operations T4: a failed read after a committed transfer keeps enrollment writes unavailable until explicit retry (CV-03, TC-10)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const academicYearId = catalog.getCurrentAcademicYearId()!;
  const [source, destination] = catalog.classrooms.filter(
    (room) => room.academicYearId === academicYearId,
  );
  const child = catalog.children[0];
  let active = { id: sourceId, childId: child.id, classroomId: source.id, academicYearId };
  let failReads = false;
  let failedReads = 0;
  const writes: { pathname: string; body: unknown }[] = [];
  await page.route(`**${path}**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === path) {
      if (failReads) {
        failedReads += 1;
        await route.fulfill({ status: 503, json: { status: 503, code: "unavailable" } });
        return;
      }
      const matches = url.searchParams.get("classroomId") === active.classroomId;
      await route.fulfill({
        headers: { "EYM-Year-Scope": "all" },
        json: { items: matches ? [active] : [], page: 1, pageSize: 25, totalCount: matches ? 1 : 0 },
      });
      return;
    }
    writes.push({ pathname: url.pathname, body: request.postDataJSON() });
    if (request.method() === "POST" && url.pathname === `${path}/${sourceId}/transfer`) {
      active = { ...active, id: replacementId, classroomId: destination.id };
      failReads = true;
      await route.abort("failed");
      return;
    }
    await route.fulfill({ status: 405 });
  });

  await openApp(page, "/classrooms", { permissions: [...ALL_TEST_PERMISSIONS, ...permissions] });
  const parent = await openParent(page, source.classCode);
  const enrollment = parent.getByRole("row").filter({ hasText: child.givenName });
  await enrollment.getByRole("button", { name: "Chuyển lớp" }).click();
  const transfer = page.getByRole("dialog").last();
  await transfer.getByRole("button", { name: /Lớp đích|Lớp chuyển đến|Chọn lớp/ }).click();
  await page.getByRole("option", { name: new RegExp(destination.classCode) }).click();
  await transfer.getByRole("button", { name: /Xác nhận|Chuyển lớp/ }).click();

  const retry = parent.getByRole("button", { name: "Thử lại", exact: true });
  await expect.poll(() => failedReads).toBeGreaterThan(0);
  await expect(retry).toBeVisible();
  await expect(parent.getByText(/Chưa thể xác nhận|Chưa xác nhận được/)).toBeVisible();
  await expect(
    parent
      .getByRole("button", { name: /^(Ghi danh|Chuyển lớp|Rút ghi danh)$/ })
      .and(page.locator(":enabled")),
  ).toHaveCount(0);
  await expect(page.getByText("Chuyển lớp thành công.")).toHaveCount(0);

  failReads = false;
  await retry.click();
  await expect(parent.getByText("Chưa có bản ghi ghi danh nào.")).toBeVisible();
  await expect(parent.getByRole("button", { name: "Ghi danh", exact: true })).toBeEnabled();
  await expect(enrollment).toHaveCount(0);
  expect(writes).toEqual([
    { pathname: `${path}/${sourceId}/transfer`, body: { classroomId: destination.id } },
  ]);
});

test("operations T4: a scope downgrade hides cached classroom labels and actions until verification (CV-02, TC-10)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const academicYearId = catalog.getCurrentAcademicYearId()!;
  const room = catalog.classrooms.find((item) => item.academicYearId === academicYearId)!;
  const child = catalog.children[0];
  const initialLabel = "Nhãn lớp đã lưu trước khi thu hẹp phạm vi";
  const verifiedLabel = "Nhãn lớp đã xác minh lại";
  const restrictedPermissions = [
    { function: "CHILD", action: "VIEW" },
    { function: "CLASS", action: "VIEW" },
    ...permissions,
  ];
  const initialAccess = {
    isAdministrator: false,
    permissions: [...restrictedPermissions, { function: "ACADEMIC_YEAR", action: "UPDATE" }],
  };
  const access = await stubAccessApi(page, initialAccess);
  let restricted = false;
  let heldReads = 0;
  let release!: () => void;
  const freshLabelGate = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**${path}?*`, (route) =>
    route.fulfill({
      headers: {
        "EYM-Year-Scope": restricted ? catalog.computeYearScopeMarker(academicYearId) : "all",
      },
      json: {
        items: [{ id: sourceId, childId: child.id, classroomId: room.id, academicYearId }],
        page: 1, pageSize: 25, totalCount: 1,
      },
    }),
  );
  await page.route(`**/api/catalog/classrooms/${room.id}`, async (route) => {
    if (restricted) {
      heldReads += 1;
      await freshLabelGate;
    }
    await route.fulfill({ json: { ...room, name: restricted ? verifiedLabel : initialLabel } });
  });

  await openApp(page, "/children", initialAccess);
  const parent = await openParent(page, child.givenName);
  const section = parent.getByRole("region", { name: "Ghi danh thiếu nhi" });
  await expect(section.getByText(initialLabel, { exact: false })).toBeVisible();
  await expect(section.getByRole("button", { name: "Chuyển lớp" })).toBeEnabled();
  const sessionId = access.getActiveSessionId();
  expect(sessionId).toBeTruthy();
  restricted = true;
  access.setPermissions(restrictedPermissions);
  try {
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await expect.poll(() => heldReads).toBeGreaterThan(0);
    expect(access.getActiveSessionId()).toBe(sessionId);
    await expect(section.getByText(initialLabel, { exact: false })).toHaveCount(0);
    await expect(
      section
        .getByRole("button", { name: /Chuyển lớp|Rút ghi danh/ })
        .and(page.locator(":enabled")),
    ).toHaveCount(0);
  } finally {
    release();
  }
  await expect(section.getByText(verifiedLabel, { exact: false })).toBeVisible();
  await expect(section.getByRole("button", { name: "Chuyển lớp" })).toBeEnabled();
});

test("operations T4: a mismatched enrollment year scope clears rows and their actions until retry (AC-07, AC-18, TC-05, TC-10)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const initialYear = catalog.getCurrentAcademicYearId()!;
  const nextYear = catalog.academicYears.find(
    ({ id }) => id !== initialYear,
  )!.id;
  const initialRoom = catalog.classrooms.find(
    (room) => room.academicYearId === initialYear,
  )!;
  const nextRoom = catalog.classrooms.find(
    (room) => room.academicYearId === nextYear,
  )!;
  const child = catalog.children[0];
  const initial = {
    id: sourceId,
    childId: child.id,
    classroomId: initialRoom.id,
    academicYearId: initialYear,
  };
  const next = {
    id: replacementId,
    childId: child.id,
    classroomId: nextRoom.id,
    academicYearId: nextYear,
  };
  let currentReply = initial;
  let marker = catalog.computeYearScopeMarker(initialYear);
  let readCount = 0;
  await page.route(`**${path}?*`, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    readCount += 1;
    const items = params.get("childId") === child.id ? [currentReply] : [];
    await route.fulfill({
      headers: {
        "EYM-Year-Scope": marker,
      },
      json: { items, page: 1, pageSize: 25, totalCount: items.length },
    });
  });
  await openApp(page, "/children", {
    isAdministrator: false,
    permissions: [
      { function: "CHILD", action: "VIEW" },
      { function: "CLASS", action: "VIEW" },
      ...permissions,
    ],
  });
  const parent = await openParent(page, child.givenName);
  const initialRow = parent
    .getByRole("row")
    .filter({ hasText: initialRoom.classCode });
  await expect(initialRow).toBeVisible();
  const readsBeforeReconnect = readCount;
  catalog.setCurrentAcademicYearId(nextYear);
  marker = catalog.computeYearScopeMarker(nextYear);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
  });
  await expect.poll(() => readCount).toBeGreaterThan(readsBeforeReconnect);
  const retry = parent.getByRole("button", { name: "Thử lại", exact: true });
  await expect(retry).toBeVisible();
  await expect(initialRow).toHaveCount(0);
  await expect(
    parent
      .getByRole("button", { name: /Chuyển lớp|Rút ghi danh/ })
      .and(page.locator(":enabled")),
  ).toHaveCount(0);
  currentReply = next;
  await retry.click();
  await expect(
    parent.getByRole("row").filter({ hasText: nextRoom.classCode }),
  ).toBeVisible();
  await expect(initialRow).toHaveCount(0);
});

test("operations T4: repeated enrollment stays active once and withdrawal targets its exact ID (AC-08, AC-09, TC-05)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const academicYearId = catalog.getCurrentAcademicYearId()!;
  const classroom = catalog.classrooms.find(
    (row) => row.academicYearId === academicYearId,
  )!;
  const child = catalog.children[0];
  const record = {
    id: sourceId,
    childId: child.id,
    classroomId: classroom.id,
    academicYearId,
  };
  let enrolled = false;
  const writes: string[] = [];
  await page.route(`**${path}**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === path) {
      const items = enrolled ? [record] : [];
      await route.fulfill({
        headers: { "EYM-Year-Scope": "all" },
        json: {
          items,
          page: 1,
          pageSize: 25,
          totalCount: items.length,
        },
      });
      return;
    }
    const write = `${request.method()} ${url.pathname}`;
    writes.push(write);
    if (write === `PUT ${path}/${child.id}/classrooms/${classroom.id}`) {
      enrolled = true;
      await route.fulfill({ json: record });
    } else if (write === `DELETE ${path}/${record.id}`) {
      enrolled = false;
      await route.fulfill({ status: 204 });
    } else {
      await route.fulfill({ status: 405 });
    }
  });
  await openApp(page, "/classrooms", {
    permissions: [...ALL_TEST_PERMISSIONS, ...permissions],
  });
  const parent = await openParent(page, classroom.classCode);
  const enrollment = parent
    .getByRole("row")
    .filter({ hasText: child.givenName });
  await submitEnrollment(page, parent, child.givenName);
  await expect(enrollment).toHaveCount(1);
  await submitEnrollment(page, parent, child.givenName);
  await expect(enrollment).toHaveCount(1);
  await enrollment
    .getByRole("button", { name: /Rút ghi danh|Hủy ghi danh/ })
    .click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(child.givenName);
  await confirm
    .getByRole("button", { name: /Xác nhận|Rút ghi danh|Hủy ghi danh/ })
    .click();
  await expect(enrollment).toHaveCount(0);
  expect(writes).toEqual([
    `PUT ${path}/${child.id}/classrooms/${classroom.id}`,
    `PUT ${path}/${child.id}/classrooms/${classroom.id}`,
    `DELETE ${path}/${record.id}`,
  ]);
});

test("operations T4: enrollment in a second same-year classroom requires an explicit transfer (AC-08, TC-05)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const academicYearId = catalog.getCurrentAcademicYearId()!;
  const [source, destination] = catalog.classrooms.filter(
    (room) => room.academicYearId === academicYearId,
  );
  const child = catalog.children[0];
  const record = {
    id: sourceId,
    childId: child.id,
    classroomId: source.id,
    academicYearId,
  };
  const writes: string[] = [];
  const attemptedEnrollment = `PUT ${path}/${child.id}/classrooms/${destination.id}`;
  await page.route(`**${path}**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === path) {
      const items =
        url.searchParams.get("classroomId") === source.id ? [record] : [];
      await route.fulfill({
        headers: { "EYM-Year-Scope": "all" },
        json: { items, page: 1, pageSize: 25, totalCount: items.length },
      });
      return;
    }
    const write = `${request.method()} ${url.pathname}`;
    writes.push(write);
    if (write === attemptedEnrollment) {
      await route.fulfill({
        status: 409,
        json: { status: 409, code: "resource_in_use" },
      });
      return;
    }
    await route.fulfill({ status: 405 });
  });

  await openApp(page, "/classrooms", {
    permissions: [...ALL_TEST_PERMISSIONS, ...permissions],
  });
  const parent = await openParent(page, destination.classCode);
  await submitEnrollment(page, parent, child.givenName);
  await expect(
    page
      .getByText(/phải chuyển lớp|cần chuyển lớp|đã ghi danh.*lớp khác/i)
      .first(),
  ).toBeVisible();
  await expect(page.getByText(/ghi danh thành công/i)).toHaveCount(0);
  await expect(
    parent.getByRole("row").filter({ hasText: child.givenName }),
  ).toHaveCount(0);
  await openApp(page, "/classrooms");
  const original = await openParent(page, source.classCode);
  await expect(
    original.getByRole("row").filter({ hasText: child.givenName }),
  ).toHaveCount(1);
  expect(writes).toEqual([attemptedEnrollment]);
});

test("operations T4: later enrollments and same-year transfer reconcile a stale source (AC-07–09, TC-05)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const year = catalog.getCurrentAcademicYearId()!;
  const [source, destination] = catalog.classrooms.filter(
    (room) => room.academicYearId === year,
  );
  const otherYearRoom = catalog.classrooms.find(
    (room) => room.academicYearId !== year && room.classCode.startsWith("CC-"),
  )!;
  const children = catalog.children.slice(0, 26);
  const active = children.map((child, index) => ({
    id: `92300000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    classroomId: source.id,
    academicYearId: year,
    childId: child.id,
  }));
  const last = active[25];
  const reads: Record<string, string>[] = [];
  const writes: { path: string; body: unknown }[] = [];
  await page.route(`**${path}**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === path) {
      const params = url.searchParams;
      reads.push(Object.fromEntries(params));
      const number = Number(params.get("page"));
      const size = Number(params.get("pageSize"));
      const classroomId = params.get("classroomId");
      const childId = params.get("childId");
      const matching = active.filter(
        (record) =>
          (!classroomId || record.classroomId === classroomId) &&
          (!childId || record.childId === childId),
      );
      await route.fulfill({
        headers: { "EYM-Year-Scope": "all" },
        json: {
          items: matching.slice((number - 1) * size, number * size),
          page: number,
          pageSize: size,
          totalCount: matching.length,
        },
      });
      return;
    }
    writes.push({ path: url.pathname, body: request.postDataJSON() });
    if (
      request.method() === "POST" &&
      url.pathname === `${path}/${last.id}/transfer`
    ) {
      active[25] = { ...last, id: replacementId, classroomId: destination.id };
      await route.fulfill({ status: 409, json: { code: "resource_in_use" } });
      return;
    }
    await route.fulfill({ status: 405 });
  });

  await openApp(page, "/classrooms", {
    permissions: [...ALL_TEST_PERMISSIONS, ...permissions],
  });
  const parent = await openParent(page, source.classCode);
  await expect(
    parent.getByRole("row").filter({ hasText: children[0].givenName }),
  ).toBeVisible();
  const lateRow = parent
    .getByRole("row")
    .filter({ hasText: children[25].givenName });
  await expect(lateRow).toHaveCount(0);
  expect(reads).toEqual([
    expect.objectContaining({
      classroomId: source.id,
      academicYearId: year,
      page: "1",
    }),
  ]);
  await parent.getByRole("button", { name: "Trang sau" }).press("Enter");
  await expect(lateRow).toBeVisible();
  expect(reads).toContainEqual(
    expect.objectContaining({
      classroomId: source.id,
      academicYearId: year,
      page: "2",
    }),
  );
  await lateRow.getByRole("button", { name: /Chuyển lớp/ }).click();
  const form = page.getByRole("dialog").last();
  await form
    .getByRole("button", { name: /Lớp đích|Lớp chuyển đến|Chọn lớp/ })
    .click();
  await expect(
    page.getByRole("option", { name: new RegExp(otherYearRoom.classCode) }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("option", { name: new RegExp(`^${source.classCode}\\b`) }),
  ).toHaveCount(0);
  await page
    .getByRole("option", { name: new RegExp(`^${destination.classCode}\\b`) })
    .click();
  await form.getByRole("button", { name: /Xác nhận|Chuyển lớp/ }).click();
  await expect(
    page
      .getByText(
        /ghi danh.*(?:thay đổi|không còn hiệu lực)|không thể chuyển lớp/i,
      )
      .first(),
  ).toBeVisible();
  await expect(page.getByText(/chuyển lớp thành công/i)).toHaveCount(0);
  await expect(lateRow).toHaveCount(0);
  expect(
    reads.filter(({ classroomId }) => classroomId === source.id).length,
  ).toBeGreaterThan(2);
  expect(writes).toEqual([
    {
      path: `${path}/${last.id}/transfer`,
      body: { classroomId: destination.id },
    },
  ]);
  await openApp(
    page,
    "/children?q=" + encodeURIComponent(children[25].givenName),
  );
  const child = await openParent(page, children[25].givenName);
  await expect(
    child.getByRole("row").filter({ hasText: destination.classCode }),
  ).toBeVisible();
  await expect(
    child.getByRole("row").filter({ hasText: source.classCode }),
  ).toHaveCount(0);
});
