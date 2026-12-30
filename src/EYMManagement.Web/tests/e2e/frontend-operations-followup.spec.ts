import { expect, test, type Page } from "@playwright/test";
import {
  ALL_TEST_PERMISSIONS,
  openApp,
  stubCatalogApi,
} from "../fixtures/browser";

const catalogPath = "/api/catalog";

test("operations T1: visible classroom labels and selected fields resolve beyond loaded options (AC-01, TC-01, TC-10)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  for (let i = 0; i < 27; i += 1) {
    const suffix = String(i + 1).padStart(12, "0");
    catalog.academicYears.push({
      id: `92000000-0000-4000-8000-${suffix}`,
      name: `Fixture year ${i + 1}`,
      startDate: "2030-08-01",
      endDate: "2031-07-31",
      isCurrent: false,
    });
    catalog.divisions.push({
      id: `92100000-0000-4000-8000-${suffix}`,
      name: `Fixture division ${i + 1}`,
    });
  }
  const year = catalog.academicYears.at(-1)!;
  const division = catalog.divisions.at(-1)!;
  const laterDivision = catalog.divisions.at(-2)!;
  year.name = "ZZZ Off-page year";
  division.name = "ZZZ Off-page division";
  laterDivision.name = "ZZY Later division option";
  catalog.setCurrentAcademicYearId(year.id);
  const room = {
    id: "92200000-0000-4000-8000-000000000001",
    classCode: "AA-EXACT",
    name: "Exact label classroom",
    academicYearId: year.id,
    divisionId: division.id,
  };
  catalog.classrooms.push(room);
  await openApp(page, "/classrooms?q=AA-EXACT");
  const row = page.getByRole("row").filter({ hasText: room.classCode });
  await expect(row).toContainText(year.name);
  await expect(row).toContainText(division.name);
  for (const path of [
    `academic-years/${year.id}`,
    `divisions/${division.id}`,
  ]) {
    expect(catalog.trace).toContainEqual(
      expect.objectContaining({
        method: "GET",
        pathname: `${catalogPath}/${path}`,
        status: 200,
      }),
    );
  }
  await row.click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const editor = page.getByRole("dialog");
  await expect(editor.getByText(year.name, { exact: true })).toBeVisible();
  await expect(editor.getByText(division.name, { exact: true })).toBeVisible();
  const laterOptionReads = () =>
    catalog.trace.filter(
      ({ pathname, search }) =>
        /\/(academic-years|divisions)\/paged$/.test(pathname) &&
        Number(new URLSearchParams(search).get("page")) > 1,
    );
  expect(laterOptionReads()).toEqual([]);
  await editor.getByRole("button", { name: "Ngành", exact: true }).click();
  const laterOption = page.getByRole("option", {
    name: laterDivision.name,
    exact: true,
  });
  await expect(laterOption).toHaveCount(0);
  await page
    .getByRole("button", { name: "Xem thêm", exact: true })
    .press("Enter");
  await expect(laterOption).toBeVisible();
  expect(laterOptionReads()).toHaveLength(1);
  expect(laterOptionReads()[0].pathname).toBe(`${catalogPath}/divisions/paged`);
  expect(
    Object.fromEntries(new URLSearchParams(laterOptionReads()[0].search)),
  ).toEqual({
    page: "2",
    pageSize: "25",
  });
});

async function routePagedCatalog(
  page: Page,
  collection: "academic-years" | "divisions",
  rows: readonly { id: string; name: string }[],
) {
  const calls: Record<string, string>[] = [];
  await page.route(`**${catalogPath}/${collection}/paged?*`, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    calls.push(Object.fromEntries(params));
    const pageNumber = Number(params.get("page"));
    const pageSize = Number(params.get("pageSize"));
    await route.fulfill({
      headers:
        collection === "academic-years" ? { "EYM-Year-Scope": "all" } : {},
      json: {
        items: rows.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
        page: pageNumber,
        pageSize,
        totalCount: rows.length,
      },
    });
  });
  return calls;
}

for (const collection of ["academic-years", "divisions"] as const) {
  test(`operations T1: ${collection} read only the requested page (AC-01, TC-01)`, async ({
    page,
  }) => {
    const catalog = await stubCatalogApi(page);
    const rows = Array.from({ length: 32 }, (_, i) => ({
      id: `91000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      name: `Paged record ${String(i + 1).padStart(2, "0")}`,
      ...(collection === "academic-years"
        ? {
            isCurrent: i === 30,
            startDate: "2030-09-01",
            endDate: "2031-07-01",
          }
        : {}),
    }));
    const calls = await routePagedCatalog(page, collection, rows);
    if (collection === "academic-years") {
      await page.route("**/api/catalog/academic-years/current", (route) =>
        route.fulfill({ json: rows[30] }),
      );
    }
    await openApp(page, `/${collection}?q=obsolete&sort=name-desc`);
    const renderedNames = page.getByRole("cell", {
      name: /^Paged record \d{2}$/,
    });
    await expect(renderedNames).toHaveText(
      rows.slice(0, 25).map(({ name }) => name),
    );
    expect(calls).toEqual([{ page: "1", pageSize: "25" }]);
    expect(
      catalog.trace.filter(
        ({ pathname }) => pathname === `${catalogPath}/${collection}`,
      ),
    ).toEqual([]);
    expect(
      catalog.trace.filter(
        ({ pathname }) => pathname === `${catalogPath}/classrooms/paged`,
      ),
    ).toEqual([]);
    if (collection === "academic-years") {
      await expect(
        page.getByText(/Năm học hiện tại.*Paged record 31/),
      ).toBeVisible();
    }
    const next = page.getByRole("button", { name: "Trang sau" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(renderedNames).toHaveText(
      rows.slice(25).map(({ name }) => name),
    );
    expect(calls).toEqual([
      { page: "1", pageSize: "25" },
      { page: "2", pageSize: "25" },
    ]);
  });
}

test("operations T2: classroom detail shows a fresh record, and stale year blocks update (AC-04, TC-03)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const target = catalog.classrooms.find(
    ({ academicYearId }) =>
      academicYearId === catalog.getCurrentAcademicYearId(),
  )!;
  const row = page.getByRole("row", { name: new RegExp(target.classCode) });
  const detailPath = `${catalogPath}/classrooms/${target.id}`;
  const detailReads: string[] = [];
  const writes: string[] = [];
  const permissions = ALL_TEST_PERMISSIONS.filter(
    ({ function: area, action }) =>
      area !== "ACADEMIC_YEAR" || action === "VIEW",
  );
  await page.route(`**${detailPath}`, async (route) => {
    const method = route.request().method();
    if (method !== "GET") {
      writes.push(method);
      await route.fulfill({ status: 204 });
      return;
    }
    const year = catalog.getCurrentAcademicYearId()!;
    detailReads.push(year);
    if (year !== target.academicYearId) {
      await route.fulfill({
        status: 404,
        json: { code: "resource_not_found" },
      });
      return;
    }
    await route.fulfill({ json: { ...target, name: "Fresh classroom name" } });
  });
  await openApp(page, "/classrooms", { permissions, isAdministrator: false });
  await row.click();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  const detail = page.getByRole("dialog");
  await expect(
    detail.getByText("Fresh classroom name", { exact: true }),
  ).toBeVisible();
  await detail.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const editor = page.getByRole("dialog");
  await expect(editor.getByLabel(/Tên lớp/)).toHaveValue(
    "Fresh classroom name",
  );
  const alternate = catalog.academicYears.find(
    ({ id }) => id !== target.academicYearId,
  )!;
  catalog.setCurrentAcademicYearId(alternate.id);
  await editor.getByLabel(/Tên lớp/).fill("Attempt after year change");
  await editor.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect.poll(() => detailReads.at(-1)).toBe(alternate.id);
  await expect(
    page.getByText("Attempt after year change", { exact: true }),
  ).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("operations T2: dashboard uses the scoped classroom total from one result (AC-05, TC-03)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const calls: Record<string, string>[] = [];
  await page.route("**/api/catalog/classrooms/paged?*", async (route) => {
    const { searchParams } = new URL(route.request().url());
    calls.push(Object.fromEntries(searchParams));
    await route.fulfill({
      headers: { "EYM-Year-Scope": "all" },
      json: {
        items: [catalog.classrooms[0]],
        page: 1,
        pageSize: 1,
        totalCount: 57,
      },
    });
  });
  await openApp(page, "/");
  await expect(page.getByText("57", { exact: true })).toBeVisible();
  expect(calls).toEqual([{ page: "1", pageSize: "1" }]);
});

test("operations T2: changing the current year after selecting two classrooms blocks deletion (AC-06, TC-04)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const year = catalog.getCurrentAcademicYearId()!;
  const targets = catalog.classrooms
    .filter((item) => item.academicYearId === year)
    .slice(0, 2);
  const nextYear = catalog.academicYears.find(({ id }) => id !== year)!;
  const detailPaths = targets
    .map(({ id }) => `${catalogPath}/classrooms/${id}`)
    .sort();
  await openApp(page, "/classrooms", {
    isAdministrator: false,
    permissions: [
      { function: "CLASS", action: "VIEW" },
      { function: "CLASS", action: "DELETE" },
    ],
  });
  for (const { classCode } of targets) {
    await page
      .getByRole("row")
      .filter({
        has: page.getByRole("cell", { name: classCode, exact: true }),
      })
      .getByRole("checkbox")
      .check();
  }
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: "Xóa", exact: true })
    .click();
  const confirmation = page
    .getByRole("dialog")
    .or(page.getByRole("alertdialog"));
  await expect(confirmation).toBeVisible();
  const before = catalog.trace.length;
  catalog.setCurrentAcademicYearId(nextYear.id);
  await confirmation.getByRole("button", { name: "Xóa", exact: true }).click();
  const laterRequests = () => catalog.trace.slice(before);
  await expect
    .poll(() =>
      laterRequests()
        .filter(
          ({ method, pathname, status }) =>
            method === "GET" &&
            status === 404 &&
            detailPaths.includes(pathname),
        )
        .map(({ pathname }) => pathname)
        .sort(),
    )
    .toEqual(detailPaths);
  for (const classroom of targets) {
    await expect(
      page.getByRole("cell", { name: classroom.classCode, exact: true }),
    ).toHaveCount(0);
    expect(catalog.classrooms).toContainEqual(classroom);
  }
  expect(
    laterRequests().filter(
      ({ method }) => method === "DELETE" || method === "POST",
    ),
  ).toEqual([]);
});

for (const { outcome, status, code } of [
  { outcome: "missing", status: 404, code: "resource_not_found" },
  { outcome: "denied", status: 403, code: "forbidden" },
  { outcome: "unavailable", status: 503, code: "storage_busy" },
]) {
  test(`operations T2: a classroom with a ${outcome} fresh editor read cannot be saved (AC-04, TC-03)`, async ({
    page,
  }) => {
    const catalog = await stubCatalogApi(page);
    const room = catalog.classrooms.find(
      (item) => item.academicYearId === catalog.getCurrentAcademicYearId(),
    )!;
    const methods: string[] = [];
    await page.route(
      `**${catalogPath}/classrooms/${room.id}`,
      async (route) => {
        methods.push(route.request().method());
        await route.fulfill({ status, json: { status, code } });
      },
    );
    await openApp(page, "/classrooms?q=" + encodeURIComponent(room.classCode));
    await page
      .getByRole("row", { name: new RegExp(room.classCode) })
      .first()
      .click();
    await page.getByRole("button", { name: "Sửa", exact: true }).click();
    await expect.poll(() => methods).toEqual(["GET"]);
    await expect(
      page
        .getByText(
          /không tìm thấy lớp|không thể tải.*lớp|lớp học.*không còn|không có quyền/i,
        )
        .first(),
    ).toBeVisible();
    await expect(
      page
        .getByRole("button", { name: "Lưu", exact: true })
        .and(page.locator(":enabled")),
    ).toHaveCount(0);
    expect(methods).toEqual(["GET"]);
  });
}

for (const { outcome, status, code } of [
  {
    outcome: "absent",
    status: 404,
    code: "current_academic_year_not_selected",
  },
  {
    outcome: "unavailable (different 404)",
    status: 404,
    code: "resource_not_found",
  },
  { outcome: "unavailable (503)", status: 503, code: "storage_busy" },
]) {
  test(`operations T2: current year is ${outcome} after its read (AC-05, TC-03)`, async ({
    page,
  }) => {
    await stubCatalogApi(page);
    const methods: string[] = [];
    await page.route("**/api/catalog/academic-years/current", async (route) => {
      methods.push(route.request().method());
      await route.fulfill({ status, json: { status, code } });
    });
    const missing = page
      .getByText(/chưa (có|chọn|thiết lập).*năm học hiện tại/i)
      .first();
    const unavailable = page
      .getByText(/không thể (tải|xác định).*năm học hiện tại/i)
      .first();
    await openApp(page, "/academic-years");
    if (outcome === "absent") {
      await expect(missing).toBeVisible();
      await expect(unavailable).toHaveCount(0);
    } else {
      await expect(unavailable).toBeVisible();
      await expect(missing).toHaveCount(0);
    }
    expect(methods).toEqual(["GET"]);
  });
}

test("operations T3: assignment GET waits for a verified current year (AC-02, TC-02)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const year = catalog.academicYears.find(({ isCurrent }) => isCurrent)!;
  let currentStarted = false;
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const assignmentReads: { path: string; params: Record<string, string> }[] =
    [];
  await page.route("**/api/catalog/academic-years/current", async (route) => {
    currentStarted = true;
    await hold;
    await route.fulfill({ json: year });
  });
  await page.route(
    /\/api\/catalog\/(?:academic-years\/[^/]+\/)?catechist-assignments(?:\/paged)?(?:\?|$)/,
    async (route) => {
      const url = new URL(route.request().url());
      assignmentReads.push({
        path: url.pathname,
        params: Object.fromEntries(url.searchParams),
      });
      await route.fulfill({
        headers: { "EYM-Year-Scope": "all" },
        json: { items: [], page: 1, pageSize: 25, totalCount: 0 },
      });
    },
  );
  try {
    await openApp(page, "/catechist-assignments?q=obsolete&sort=obsolete");
    await expect.poll(() => currentStarted).toBe(true);
    expect(assignmentReads).toEqual([]);
  } finally {
    release();
  }
  await expect
    .poll(() => assignmentReads)
    .toEqual([
      {
        path: `${catalogPath}/academic-years/${year.id}/catechist-assignments/paged`,
        params: { page: "1", pageSize: "25" },
      },
    ]);
});

for (const count of [1, 2]) {
  test(`operations T2: deleting ${count} selected children dispatches the correct action (AC-06, TC-04)`, async ({
    page,
  }) => {
    const catalog = await stubCatalogApi(page);
    const children = catalog.children.slice(0, count);
    const unselected = catalog.children[count];
    const rowFor = ({
      saintName,
      surnameAndMiddleName,
      givenName,
    }: typeof unselected) =>
      page.getByRole("row").filter({
        has: page.getByRole("cell", {
          name: [saintName, surnameAndMiddleName, givenName]
            .filter(Boolean)
            .join(" "),
          exact: true,
        }),
      });
    const writes: { method: string; path: string; body: unknown }[] = [];
    await page.route("**/api/catalog/children/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (!["DELETE", "POST"].includes(request.method())) {
        await route.fallback();
        return;
      }
      writes.push({
        method: request.method(),
        path,
        body: request.postDataJSON(),
      });
      if (request.method() === "DELETE") {
        await route.fulfill({ status: 409, json: { code: "resource_in_use" } });
        return;
      }
      await route.fallback();
    });
    await openApp(page, "/children?pageSize=100");
    const rows = children.map(rowFor);
    for (const row of rows) {
      await row.getByRole("checkbox").check();
    }
    const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
    const remove = toolbar.getByRole("button", { name: "Xóa", exact: true });
    await remove.click();
    const confirm = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await expect(confirm).toContainText(
      count === 1 ? children[0].givenName : /2.*thiếu nhi/i,
    );
    await confirm.getByRole("button", { name: "Xóa", exact: true }).click();
    if (count === 1) {
      await expect(confirm.getByText(/đang|không thể/i)).toBeVisible();
      await confirm.getByRole("button", { name: "Hủy", exact: true }).click();
      await expect(confirm).toBeHidden();
      await expect(rows[0]).toBeVisible();
      expect(writes).toEqual([
        {
          method: "DELETE",
          path: `${catalogPath}/children/${children[0].id}`,
          body: null,
        },
      ]);
    } else {
      for (const row of rows) {
        await expect(row).toHaveCount(0);
      }
      expect(writes).toEqual([
        {
          method: "POST",
          path: `${catalogPath}/children/bulk-delete`,
          body: { ids: expect.arrayContaining(children.map(({ id }) => id)) },
        },
      ]);
      expect((writes[0].body as { ids: string[] }).ids).toHaveLength(count);
      expect(
        catalog.children.some(({ id }) =>
          children.some((child) => child.id === id),
        ),
      ).toBe(false);
    }
    await expect(rowFor(unselected)).toBeVisible();
  });
}

test("operations T3: classroom entry establishes a year without academic-year view (AC-02, TC-02, TC-10)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const year = catalog.getCurrentAcademicYearId()!;
  const classroom = catalog.classrooms.find(
    (item) => item.academicYearId === year,
  )!;
  await openApp(page, "/classrooms", {
    isAdministrator: false,
    permissions: [
      { function: "CLASS", action: "VIEW" },
      { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
    ],
  });
  await page
    .getByRole("row")
    .filter({ hasText: classroom.classCode })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Xem", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Phân công giáo lý viên/ })
    .click();
  const path = `${catalogPath}/academic-years/${year}/catechist-assignments/paged`;
  await expect
    .poll(() => catalog.trace.find((entry) => entry.pathname === path)?.status)
    .toBe(200);
  const verifiedClassroom = catalog.trace.findIndex(
    (entry) =>
      entry.pathname === `${catalogPath}/classrooms/${classroom.id}` &&
      entry.status === 200,
  );
  const assignmentPage = catalog.trace.findIndex(
    (entry) => entry.pathname === path,
  );
  expect(verifiedClassroom).toBeGreaterThanOrEqual(0);
  expect(assignmentPage).toBeGreaterThan(verifiedClassroom);
  expect(
    new URLSearchParams(catalog.trace[assignmentPage].search).get(
      "classroomId",
    ),
  ).toBe(classroom.id);
  await expect(
    page.getByRole("cell", { name: classroom.classCode, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("row").filter({ hasText: "Không có quyền xem" }),
  ).toHaveCount(1);
  expect(
    catalog.trace.filter((entry) =>
      /\/academic-years(?:\/current|\/paged)?$/.test(entry.pathname),
    ),
  ).toEqual([]);
});
