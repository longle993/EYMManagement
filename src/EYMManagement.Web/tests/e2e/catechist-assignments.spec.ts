import { expect, test } from "@playwright/test";
import {
  observeBrowser,
  openApp,
  reloadApp,
  stubCatalogApi,
} from "../fixtures/browser";

test("fits approved viewports, uses 32px cumulative pagination, and scrolls on mobile (AC-01)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  const catalog = await stubCatalogApi(page);
  const currentYear = catalog.getCurrentAcademicYearId()!;
  const classroom = catalog.classrooms.find((item) => item.academicYearId === currentYear)!;
  for (const catechist of catalog.catechists.slice(10, 16)) {
    catalog.assignments.push({ academicYearId: currentYear, classroomId: classroom.id, catechistId: catechist.id });
  }
  await page.setViewportSize({ width: 1024, height: 760 });
  await openApp(page, "/catechist-assignments");

  const breadcrumb = page.getByRole("navigation", { name: "Đường dẫn" });
  await expect(breadcrumb.getByText("Quản lý", { exact: true })).toBeVisible();
  await expect(
    breadcrumb.getByText("Phân công giáo lý viên", { exact: true }),
  ).toHaveAttribute("aria-current", "page");

  const heading = page.getByRole("heading", {
    name: "Phân công giáo lý viên",
    exact: true,
  });
  await expect(heading).toBeVisible();
  expect(
    await heading.evaluate((element) =>
      Boolean(element.closest("section.panel")),
    ),
  ).toBe(true);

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
  const paging = page.getByRole("navigation", {
    name: "Phân trang phân công giáo lý viên",
  });
  const sizeTrigger = paging.getByRole("button", {
    name: "Số dòng",
    exact: true,
  });
  const prevButton = paging.getByRole("button", { name: "Trang trước" });
  const jump = paging.getByRole("textbox", { name: "Đến trang" });
  const nextButton = paging.getByRole("button", { name: "Trang sau" });
  await expect(paging.getByText("13/13 Bản ghi")).toBeVisible();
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

  // Exercise cumulative pagination with pageSize=10 (10/13 -> 13/13)
  await sizeTrigger.click();
  await page.getByRole("option", { name: "10", exact: true }).click();
  await expect(paging.getByText("10/13 Bản ghi")).toBeVisible();
  await nextButton.click();
  await expect(paging.getByText("13/13 Bản ghi")).toBeVisible();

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

  assertBrowser();
});

test("filters, restores URL, persists live assignments, and enforces live delete guards", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const year2026Id = catalog.academicYears[1].id;
  const lockedCatechist = catalog.catechists.find(
    (c) => c.surnameAndMiddleName === "Bùi Thu" && c.givenName === "Lan 01",
  )!;
  const lockedClassroom = catalog.classrooms.find(
    (c) => c.classCode === "HS-02" && c.academicYearId === year2026Id,
  )!;
  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [
      {
        method: "POST",
        pathname: `/api/catalog/academic-years/${year2026Id}/catechist-assignments`,
        status: 409,
        count: 1,
      },
      {
        method: "DELETE",
        pathname: `/api/catalog/catechists/${lockedCatechist.id}`,
        status: 409,
        count: 1,
      },
      {
        method: "DELETE",
        pathname: `/api/catalog/classrooms/${lockedClassroom.id}`,
        status: 409,
        count: 1,
      },
    ],
  });
  catalog.inUseCatechistIds.add(lockedCatechist.id);
  catalog.inUseClassroomIds.add(lockedClassroom.id);

  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page, "/catechist-assignments");
  await expect(page.getByText("Dữ liệu mẫu")).toHaveCount(0);

  const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
  await expect(toolbar.getByRole("button", { name: "Sửa" })).toHaveCount(0);
  await expect(
    toolbar.getByRole("button", { name: "Nhập Excel" }),
  ).toHaveCount(0);
  await expect(
    toolbar.getByRole("button", { name: "Xuất Excel" }),
  ).toHaveCount(0);

  // Filter by live academic year UUID and verify URL restore after reload
  await page.getByLabel("Năm học", { exact: true }).click();
  await page.getByRole("option", { name: "2026–2027", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`academicYearId=${year2026Id}`));
  await reloadApp(page);
  await expect(page.getByLabel("Năm học", { exact: true })).toHaveText(
    "2026–2027",
  );

  // Add assignment: duplicate rejected, new pairing accepted
  await toolbar.getByRole("button", { name: "Thêm mới", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Năm học" }).click();
  await page.getByRole("option", { name: "2026–2027", exact: true }).click();
  await dialog.getByRole("button", { name: "Lớp học" }).click();
  await page
    .getByRole("option", { name: "AN-01 — Ấu nhi 1", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Giáo lý viên" }).click();
  await page
    .getByRole("option", { name: "Giuse Nguyễn Văn An 01", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(
    dialog.getByText(/Giáo lý viên này đã được phân công vào lớp đã chọn/),
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Lớp học" }).click();
  await page
    .getByRole("option", { name: "NS-02 — Nghĩa sĩ 2", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText(/Phân công giáo lý viên thành công/),
  ).toBeVisible();

  // Live delete guard on /catechists: assigned live catechist returns 409 resource_in_use with safe recovery guidance (AC-14, AC-18)
  await page.getByRole("button", { name: "Quản lý" }).hover();
  await page.getByRole("link", { name: "Giáo lý viên", exact: true }).click();
  await expect(page).toHaveURL(/\/catechists$/);
  const firstFilteredCatechists = page.waitForResponse((response) => {
    if (response.request().method() !== "GET" || response.status() !== 200) {
      return false;
    }
    const url = new URL(response.url());
    return (
      url.pathname === "/api/catalog/catechists/paged" &&
      url.searchParams.get("q") === "Bùi Thu"
    );
  });
  await page
    .getByRole("searchbox", { name: "Tìm kiếm giáo lý viên" })
    .fill("Bùi Thu");
  await expect
    .poll(() => new URL(page.url()).searchParams.get("q"))
    .toBe("Bùi Thu");
  await firstFilteredCatechists;
  await page.getByRole("row", { name: /Bùi Thu.*Lan 01/ }).click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  const catDelete = page.getByRole("dialog");
  await catDelete.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(
    catDelete.getByText(/đang được phân công lớp học.*Vui lòng gỡ các phân công liên quan/i),
  ).toBeVisible();
  expect(catalog.catechists.some((c) => c.id === lockedCatechist.id)).toBe(
    true,
  );
  await catDelete.getByRole("button", { name: "Hủy", exact: true }).click();

  // Live delete guard on /classrooms: HS-02 in live 2026-2027 returns 409 resource_in_use
  await page.getByRole("button", { name: "Danh mục" }).hover();
  await page.getByRole("link", { name: "Lớp học", exact: true }).click();
  await expect(page).toHaveURL(/\/classrooms$/);
  await page.getByLabel("Năm học", { exact: true }).click();
  await page.getByRole("option", { name: "2026–2027", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`academicYearId=${catalog.academicYears[1].id}`),
  );
  await page.getByRole("row", { name: /HS-02.*2026–2027/ }).click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  const clsDelete = page.getByRole("dialog");
  await clsDelete.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(
    clsDelete.getByText(/đang được phân công giáo lý viên.*Vui lòng gỡ các phân công liên quan/i),
  ).toBeVisible();
  expect(catalog.classrooms.some((c) => c.id === lockedClassroom.id)).toBe(
    true,
  );
  await clsDelete.getByRole("button", { name: "Hủy", exact: true }).click();

  // Unassign live assignment on /catechist-assignments and verify persistence across reload
  await page.getByRole("button", { name: "Quản lý" }).hover();
  await page
    .getByRole("link", { name: "Phân công giáo lý viên", exact: true })
    .click();
  await expect(page).toHaveURL(/\/catechist-assignments$/);
  await page.getByRole("button", { name: "Lớp học", exact: true }).click();
  await page.getByRole("option", { name: /HS-02.*Hiệp sĩ 2/ }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("classroomId"))
    .toBe(lockedClassroom.id);
  await page.getByRole("row", { name: /HS-02.*Lan 01/ }).click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  const unassignDialog = page.getByRole("alertdialog");
  await unassignDialog
    .getByRole("button", { name: "Xóa", exact: true })
    .click();
  await expect(unassignDialog).toBeHidden();
  await expect(
    page.getByText(/Gỡ phân công giáo lý viên thành công/),
  ).toBeVisible();
  await reloadApp(page);
  await expect(page.getByRole("row", { name: /HS-02.*Lan 01/ })).toHaveCount(0);

  // Release live assignment conflicts in the backend fixture, then retry live deletes -> succeed
  catalog.inUseCatechistIds.delete(lockedCatechist.id);
  catalog.inUseClassroomIds.delete(lockedClassroom.id);

  await page.getByRole("button", { name: "Quản lý" }).hover();
  await page.getByRole("link", { name: "Giáo lý viên", exact: true }).click();
  await expect(page).toHaveURL(/\/catechists$/);
  const secondFilteredCatechists = page.waitForResponse((response) => {
    if (response.request().method() !== "GET" || response.status() !== 200) {
      return false;
    }
    const url = new URL(response.url());
    return (
      url.pathname === "/api/catalog/catechists/paged" &&
      url.searchParams.get("q") === "Bùi Thu"
    );
  });
  await page
    .getByRole("searchbox", { name: "Tìm kiếm giáo lý viên" })
    .fill("Bùi Thu");
  await expect
    .poll(() => new URL(page.url()).searchParams.get("q"))
    .toBe("Bùi Thu");
  await secondFilteredCatechists;
  await page.getByRole("row", { name: /Bùi Thu.*Lan 01/ }).click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xóa", exact: true })
    .click();
  await expect(page.getByText(/Xóa giáo lý viên thành công/)).toBeVisible();

  await page.getByRole("button", { name: "Danh mục" }).hover();
  await page.getByRole("link", { name: "Lớp học", exact: true }).click();
  await page.getByLabel("Năm học", { exact: true }).click();
  await page.getByRole("option", { name: "2026–2027", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`academicYearId=${catalog.academicYears[1].id}`),
  );
  await page.getByRole("row", { name: /HS-02.*2026–2027/ }).click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xóa", exact: true })
    .click();
  await expect(page.getByText(/Xóa lớp học thành công/)).toBeVisible();

  assertBrowser();
});
