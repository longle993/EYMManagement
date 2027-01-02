import { expect, test } from "@playwright/test";
import {
  labels,
  observeBrowser,
  openApp,
  reloadApp,
  stubCatalogApi,
} from "../fixtures/browser";

test("paginates in one compact equal-height row under the actions and counts cumulative records", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await page.setViewportSize({ width: 375, height: 730 });
  await openApp(page, "/children");

  const breadcrumb = page.getByRole("navigation", { name: "Đường dẫn" });
  await expect(
    breadcrumb.getByRole("link", { name: "Tổng quan", exact: true }),
  ).toHaveAttribute("href", "/");
  await expect(breadcrumb.getByText("Quản lý", { exact: true })).toBeVisible();
  await expect(
    breadcrumb.getByText("Thiếu nhi", { exact: true }),
  ).toHaveAttribute("aria-current", "page");
  const heading = page.getByRole("heading", { name: "Thiếu nhi", exact: true });
  await expect(heading).toBeVisible();
  expect(
    await heading.evaluate((element) =>
      Boolean(element.closest("section.panel")),
    ),
  ).toBe(true);
  await expect(page.getByText("Danh sách và thông tin thiếu nhi.")).toHaveCount(
    0,
  );

  const paging = page.getByRole("navigation", { name: "Phân trang thiếu nhi" });
  const sizeTrigger = paging.getByRole("button", {
    name: "Số dòng",
    exact: true,
  });
  const prevButton = paging.getByRole("button", { name: "Trang trước" });
  const jumpForm = paging.getByRole("form", { name: "Chuyển trang" });
  const jump = paging.getByRole("textbox", { name: "Đến trang" });
  const nextButton = paging.getByRole("button", { name: "Trang sau" });
  const controls = [
    paging.getByText("Số dòng", { exact: true }),
    sizeTrigger,
    paging.getByText("25/100 Bản ghi"),
    prevButton,
    jumpForm,
    nextButton,
  ];
  await expect(paging.getByText("25/100 Bản ghi")).toBeVisible();
  let rightEdge = 0;
  const row = (await paging.boundingBox())!;
  const table = (await page
    .getByRole("region", { name: "Danh sách thiếu nhi" })
    .boundingBox())!;
  expect(row.y).toBeGreaterThanOrEqual(table.y + table.height);
  for (const control of controls) {
    const box = (await control.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(rightEdge);
    expect(
      Math.abs(box.y + box.height / 2 - (row.y + row.height / 2)),
    ).toBeLessThan(2);
    rightEdge = box.x + box.width;
  }
  expect(rightEdge).toBeLessThanOrEqual(375);
  expect(
    await paging.evaluate((element) => element.scrollWidth),
  ).toBeLessThanOrEqual(Math.round(row.width));

  const sizeBox = (await sizeTrigger.boundingBox())!;
  const prevBox = (await prevButton.boundingBox())!;
  const jumpBox = (await jump.boundingBox())!;
  const nextBox = (await nextButton.boundingBox())!;
  for (const box of [sizeBox, prevBox, jumpBox, nextBox]) {
    expect(Math.abs(box.height - 32)).toBeLessThanOrEqual(1);
  }
  for (const box of [prevBox, jumpBox, nextBox]) {
    expect(Math.abs(box.width - 32)).toBeLessThanOrEqual(1);
  }

  await expect(prevButton).toBeDisabled();
  await expect(prevButton.locator("svg")).toHaveCount(1);
  await expect(nextButton.locator("svg")).toHaveCount(1);
  await nextButton.click();
  await expect(jump).toHaveValue("2");
  await expect(paging.getByText("50/100 Bản ghi")).toBeVisible();
  await jump.fill("4");
  await jump.press("Enter");
  await expect(page).toHaveURL(/page=4/);
  await expect(paging.getByText("100/100 Bản ghi")).toBeVisible();
  await expect(nextButton).toBeDisabled();
  await jump.fill("5");
  await jump.press("Enter");
  await expect(jump).toHaveValue("4");
  await expect(page).toHaveURL(/page=4/);

  await openApp(
    page,
    "/children?bornFrom=2010-01-01&bornTo=2012-12-31&pageSize=10&page=3",
  );
  await expect(paging.getByText("30/30 Bản ghi")).toBeVisible();
  await expect(nextButton).toBeDisabled();
  await prevButton.click();
  await expect(paging.getByText("20/30 Bản ghi")).toBeVisible();
  await jump.fill("1");
  await jump.press("Enter");
  await expect(paging.getByText("10/30 Bản ghi")).toBeVisible();
  await expect(prevButton).toBeDisabled();
  await expect(page).toHaveURL(/bornFrom=2010-01-01.*pageSize=10/);
});

test("defaults invalid paging and restores search and size after reload (AC-04, AC-09)", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await openApp(page, "/children?page=-4&pageSize=30");
  const size = page.getByRole("button", { name: labels.pageSize });
  await expect(size).toHaveText("25");
  await size.click();
  await expect(page.getByRole("option")).toHaveText(["10", "25", "50", "100"]);
  await page.getByRole("option", { name: "10", exact: true }).click();
  const search = page.getByRole("searchbox", { name: labels.search });
  await search.fill("Không có người này");
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByText(/Không có kết quả/)).toBeVisible();
  await reloadApp(page);
  await expect(search).toHaveValue("Không có người này");
  await expect(size).toHaveText("10");
  await page.goBack();
  await expect(search).toHaveValue("");
  await page.goForward();
  await expect(search).toHaveValue("Không có người này");
});

test("validates, creates, retains on navigation and persists after reload (AC-05, AC-10, AC-11, AC-17, AC-18)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  await stubCatalogApi(page);
  await openApp(page, "/children");
  await page.getByRole("button", { name: labels.create, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: labels.save, exact: true }).click();
  const surname = dialog.getByRole("textbox", { name: "Họ và tên đệm" });
  const given = dialog.getByRole("textbox", { name: "Tên", exact: true });
  await expect(surname).toHaveAttribute("aria-invalid", "true");
  await expect(given).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByRole("button", { name: labels.division })).toHaveCount(
    0,
  );
  await surname.fill("Tạ Thử");
  await given.fill("Giữ Lại");
  await dialog.getByLabel(labels.birthDate).fill("21/05/2014");
  await dialog.getByRole("button", { name: labels.save, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Thêm thiếu nhi thành công/)).toBeVisible();
  await page
    .getByRole("searchbox", { name: labels.search })
    .fill("Tạ Thử Giữ Lại");
  await expect(page.getByRole("row", { name: /Tạ Thử Giữ Lại/ })).toHaveCount(
    1,
  );
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Tổng quan", exact: true })
    .click();
  await page.goBack();
  await expect(page.getByRole("row", { name: /Tạ Thử Giữ Lại/ })).toHaveCount(
    1,
  );
  await reloadApp(page);
  await expect(page.getByRole("row", { name: /Tạ Thử Giữ Lại/ })).toHaveCount(
    1,
  );
  assertBrowser();
});

test("row deletion names the selected child, sends one individual request, and supports safe cancellation (AC-08, AC-15, AC-16, AC-17)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  await openApp(page, "/children");
  const rows = page.getByRole("table").locator("tbody").getByRole("row");
  const name = (await rows.first().getByRole("cell").nth(2).innerText()).trim();
  const target = rows.filter({ hasText: name });
  const otherName = (
    await rows.nth(1).getByRole("cell").nth(2).innerText()
  ).trim();
  const targetChild = catalog.children.find(
    (child) =>
      [child.saintName, child.surnameAndMiddleName, child.givenName]
        .filter(Boolean)
        .join(" ") === name,
  );
  expect(targetChild).toBeDefined();

  await target.getByRole("cell", { name, exact: true }).click();
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: labels.delete, exact: true })
    .click();
  const prompt = page.getByRole("dialog");
  await expect(prompt).toContainText(name);
  const cancel = prompt.getByRole("button", {
    name: labels.cancel,
    exact: true,
  });
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(target).toHaveCount(1);
  expect(
    catalog.trace.filter((e) =>
      e.pathname === "/api/catalog/children/bulk-delete" ||
      (e.method === "DELETE" && e.pathname.startsWith("/api/catalog/children/")),
    ),
  ).toHaveLength(0);

  await page
    .getByRole("toolbar")
    .getByRole("button", { name: labels.delete, exact: true })
    .click();
  await expect(cancel).toBeFocused();
  await prompt
    .getByRole("button", { name: labels.delete, exact: true })
    .click();
  await expect(target).toHaveCount(0);
  await expect(rows.filter({ hasText: otherName })).toHaveCount(1);
  await expect(page.getByText(/Xóa thiếu nhi thành công/)).toBeVisible();
  const deletes = catalog.trace.filter(
    (e) =>
      e.method === "DELETE" &&
      e.pathname === `/api/catalog/children/${targetChild!.id}` &&
      e.status === 204,
  );
  expect(deletes).toHaveLength(1);
  expect(catalog.trace.some((e) => e.pathname === "/api/catalog/children/bulk-delete")).toBe(false);
  expect(
    catalog.children.some((child) => child.id === targetChild!.id),
  ).toBe(false);

  await reloadApp(page);
  await expect(target).toHaveCount(0);
  await expect(rows.filter({ hasText: otherName })).toHaveCount(1);
});

test("workbook import previews, cancels without mutation, confirms into live list, and exports a real file (AC-13)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  const catalog = await stubCatalogApi(page);
  await openApp(page, "/children");

  const previewImport = async () => {
    await page
      .getByRole("button", { name: labels.import, exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Chọn tệp Excel (.xlsx)").setInputFiles({
      name: "children-import.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from("PK\x03\x04fixture-upload"),
    });
    await expect(dialog.getByText(/Thêm mới:\s*1/)).toBeVisible();
    return dialog;
  };

  const firstDialog = await previewImport();
  await firstDialog
    .getByRole("button", { name: labels.cancel, exact: true })
    .click();
  await expect(firstDialog).toBeHidden();
  expect(
    catalog.trace.filter((e) => e.pathname.endsWith("/confirm")),
  ).toHaveLength(0);

  const search = page.getByRole("searchbox", { name: labels.search });
  await search.fill("Nhập Excel Thiếu Nhi Mới");
  await expect(page.getByText(/Không có kết quả/)).toBeVisible();

  const secondDialog = await previewImport();
  await secondDialog.getByRole("button", { name: "Xác nhận nhập" }).click();
  await expect(secondDialog).toBeHidden();
  await expect(page.getByText(/Nhập Excel hoàn tất/)).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Nhập Excel Thiếu Nhi Mới/ }),
  ).toHaveCount(1);
  expect(
    catalog.trace.filter(
      (e) => e.pathname.endsWith("/confirm") && e.status === 200,
    ),
  ).toHaveLength(1);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: labels.export, exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("children-export.xlsx");
  await expect(
    page.getByText(/Xuất tệp Excel thiếu nhi thành công/),
  ).toBeVisible();
  assertBrowser();
});

test("browser history cancels an outstanding search and restores all canonical controls (AC-04, AC-09, AC-12)", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await page.clock.install();
  const query = new URLSearchParams({
    q: "An",
    bornFrom: "2010-01-01",
    bornTo: "2020-12-31",
    sort: "name-desc",
    page: "2",
    pageSize: "10",
  });
  await openApp(page, "/children?" + query);
  const search = page.getByRole("searchbox", { name: labels.search });
  await expect(search).toHaveValue("An");
  await expect(page.getByRole("button", { name: labels.pageSize })).toHaveText(
    "10",
  );
  await page.getByRole("button", { name: labels.pageSize }).click();
  await page.getByRole("option", { name: "50", exact: true }).click();
  await expect(page).toHaveURL(/pageSize=50/);
  await page.clock.pauseAt(
    new Date((await page.evaluate(() => Date.now())) + 2000),
  );
  await search.fill("Đang chờ");
  await page.goBack();
  await page.clock.runFor(350);
  await expect(search).toHaveValue("An");
  expect(new URL(page.url()).searchParams.toString()).toBe(query.toString());
  await page.goForward();
  await expect(page.getByRole("button", { name: labels.pageSize })).toHaveText(
    "50",
  );
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
});

test("table keeps its column headings visible and switches action labels at 1024px (AC-10, AC-20)", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await page.setViewportSize({ width: 1024, height: 700 });
  await openApp(page, "/children");
  const table = page.getByRole("table");
  const edit = page
    .getByRole("toolbar")
    .getByRole("button", { name: labels.edit, exact: true });
  await expect(edit).toBeVisible();
  await expect.poll(() => edit.innerText()).toBe("");
  const scrollArea = page.getByRole("region", { name: "Danh sách thiếu nhi" });
  const heading = table.getByRole("columnheader", {
    name: labels.name,
    exact: true,
  });
  expect(
    await scrollArea.evaluate((area) => area.scrollHeight - area.clientHeight),
  ).toBeGreaterThan(50);
  await scrollArea.evaluate((area) => {
    area.scrollTop = 100;
  });
  await expect(heading).toBeInViewport();
  const regionBounds = await scrollArea.boundingBox();
  const headingBounds = await heading.boundingBox();
  expect(
    Math.abs((regionBounds?.y ?? 0) - (headingBounds?.y ?? 0)),
  ).toBeLessThan(4);

  await page.setViewportSize({ width: 768, height: 700 });
  await scrollArea.evaluate((area) => {
    area.scrollTop = 0;
  });
  await expect(edit).toBeVisible();
  await expect(edit).toHaveAccessibleName(labels.edit);
  await expect(edit.locator("svg")).toHaveCount(1);
  expect(await edit.innerText()).toBe("");
});

test("validates and updates the intended existing child with a Vietnamese toast (AC-05, AC-10, AC-11)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  const catalog = await stubCatalogApi(page);
  await openApp(page, "/children");
  const table = page.getByRole("table");
  const rows = table.locator("tbody").getByRole("row");
  const nameColumn = await table
    .getByRole("columnheader", { name: labels.name, exact: true })
    .evaluate((header) => (header as HTMLTableCellElement).cellIndex);
  const originalName = (
    await rows.first().locator("td, th").nth(nameColumn).innerText()
  ).trim();
  const neighboringName = (
    await rows.nth(1).locator("td, th").nth(nameColumn).innerText()
  ).trim();
  const originalChild = catalog.children.find(
    (child) =>
      [child.saintName, child.surnameAndMiddleName, child.givenName]
        .filter(Boolean)
        .join(" ") === originalName,
  );
  expect(originalChild).toBeDefined();
  const initialCount = catalog.children.length;

  await rows
    .first()
    .getByRole("cell", { name: originalName, exact: true })
    .click();
  await page
    .getByRole("toolbar")
    .getByRole("button", { name: labels.edit, exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const saint = dialog.getByRole("textbox", { name: "Tên thánh" });
  const surname = dialog.getByRole("textbox", { name: "Họ và tên đệm" });
  const given = dialog.getByRole("textbox", { name: "Tên", exact: true });
  const date = dialog.getByRole("textbox", { name: labels.birthDate });
  const phone = dialog.getByRole("textbox", {
    name: "Số điện thoại phụ huynh",
  });
  const save = dialog.getByRole("button", { name: labels.save, exact: true });

  const [birthYear, birthMonth, birthDay] =
    originalChild!.dateOfBirth.split("-");
  const expectedBirthDate = `${birthDay}/${birthMonth}/${birthYear}`;
  await expect(saint).toHaveValue(originalChild!.saintName ?? "");
  await expect(surname).toHaveValue(originalChild!.surnameAndMiddleName);
  await expect(given).toHaveValue(originalChild!.givenName);
  await expect(date).toHaveValue(expectedBirthDate);
  await expect(phone).toHaveValue(originalChild!.parentPhone ?? "");

  const originalGiven = await given.inputValue();
  await surname.fill("");
  await save.click();
  await expect(dialog).toBeVisible();
  await expect(surname).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/Cập nhật thiếu nhi thành công/)).toHaveCount(0);

  await surname.fill("Nguyễn Kiểm Thử");
  const correctedGiven = `${originalGiven} Mới`;
  await given.fill(correctedGiven);
  const savedDate = await date.inputValue();
  await date.fill("31/02/2026");
  await save.click();
  await expect(date).toHaveAttribute("aria-invalid", "true");
  await expect(date).toBeFocused();
  await expect(page.getByText(/Cập nhật thiếu nhi thành công/)).toHaveCount(0);
  await date.fill(savedDate);
  await save.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Cập nhật thiếu nhi thành công/)).toBeVisible();

  expect(
    catalog.trace.filter(
      (e) => e.method === "POST" && e.pathname === "/api/catalog/children",
    ),
  ).toHaveLength(0);
  const updates = catalog.trace.filter(
    (e) =>
      e.method === "PUT" &&
      e.pathname === `/api/catalog/children/${originalChild!.id}` &&
      e.status === 200,
  );
  expect(updates).toHaveLength(1);
  expect(updates[0]?.body).toMatchObject({
    surnameAndMiddleName: "Nguyễn Kiểm Thử",
    givenName: correctedGiven,
    dateOfBirth: originalChild!.dateOfBirth,
  });
  expect(catalog.children).toHaveLength(initialCount);
  expect(
    catalog.children.find((child) => child.id === originalChild!.id),
  ).toMatchObject({
    surnameAndMiddleName: "Nguyễn Kiểm Thử",
    givenName: correctedGiven,
    dateOfBirth: originalChild!.dateOfBirth,
  });

  const search = page.getByRole("searchbox", { name: labels.search });
  await search.fill("Nguyễn Kiểm Thử");
  await expect(
    rows.filter({ hasText: `Nguyễn Kiểm Thử ${correctedGiven}` }),
  ).toHaveCount(1);
  await search.fill(originalName);
  await expect(
    rows.getByRole("cell", { name: originalName, exact: true }),
  ).toHaveCount(0);
  await search.fill(neighboringName);
  await expect(
    rows.getByRole("cell", { name: neighboringName, exact: true }),
  ).toHaveCount(1);
  assertBrowser();
});

test("long mobile form keeps the footer visible, traps Tab and submits with Enter (AC-17)", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await page.setViewportSize({ width: 375, height: 430 });
  await openApp(page, "/children");
  await page.getByRole("button", { name: labels.create, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const surname = dialog.getByRole("textbox", { name: "Họ và tên đệm" });
  const given = dialog.getByRole("textbox", { name: "Tên", exact: true });
  const save = dialog.getByRole("button", { name: labels.save, exact: true });
  const cancel = dialog.getByRole("button", {
    name: labels.cancel,
    exact: true,
  });
  await surname.fill("Tạ Thử");
  await given.fill("Bàn Phím");
  await dialog.getByLabel(labels.birthDate).fill("21/05/2014");

  const beforeScroll = await save.boundingBox();
  expect(beforeScroll).not.toBeNull();
  const scroll = await surname.evaluate((field) => {
    for (
      let body = field.parentElement;
      body && body.getAttribute("role") !== "dialog";
      body = body.parentElement
    ) {
      if (
        /auto|scroll/.test(getComputedStyle(body).overflowY) &&
        body.scrollHeight > body.clientHeight
      ) {
        const start = body.scrollTop;
        body.scrollTop = start > 0 ? 0 : body.scrollHeight;
        return Math.abs(body.scrollTop - start);
      }
    }
    return 0;
  });
  expect(scroll).toBeGreaterThan(0);
  await expect(save).toBeInViewport({ ratio: 1 });
  await expect(cancel).toBeInViewport({ ratio: 1 });
  const afterScroll = await save.boundingBox();
  expect(afterScroll).not.toBeNull();
  expect(Math.abs(afterScroll!.y - beforeScroll!.y)).toBeLessThanOrEqual(1);

  await surname.focus();
  const steps = await dialog
    .locator(
      "button:visible, input:visible, select:visible, textarea:visible, a[href]:visible, [tabindex='0']:visible",
    )
    .count();
  expect(steps).toBeGreaterThan(1);
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let step = 0; step <= steps; step++) {
      await page.keyboard.press(key);
      await expect
        .poll(() =>
          dialog.evaluate((modal) => modal.contains(document.activeElement)),
        )
        .toBe(true);
    }
  }

  await surname.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Thêm thiếu nhi thành công/)).toBeVisible();
  await page
    .getByRole("searchbox", { name: labels.search })
    .fill("Tạ Thử Bàn Phím");
  await expect(page.getByRole("row", { name: /Tạ Thử Bàn Phím/ })).toHaveCount(
    1,
  );
});

test("committed sort and page-size choices restore from the URL across reload and history (AC-12)", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await openApp(page, "/children?page=2&pageSize=10");
  const size = page.getByRole("button", { name: labels.pageSize });
  await expect(size).toHaveText("10");
  await expect(page).toHaveURL(/page=2/);

  const sort = page.getByRole("columnheader", { name: labels.name });
  await sort.getByRole("button").click();
  await expect(page).toHaveURL(/sort=name-desc/);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  await expect(page).toHaveURL(/pageSize=10/);

  await reloadApp(page);
  await expect(sort).toHaveAttribute("aria-sort", "descending");
  await expect(size).toHaveText("10");

  await size.click();
  await page.getByRole("option", { name: "50", exact: true }).click();
  await expect(size).toHaveText("50");
  await expect(page).toHaveURL(/sort=name-desc/);
  await page.goBack();
  await expect(size).toHaveText("10");
});

test("editor dialog stays in the viewport and Tab continues inside the form", async ({
  page,
}) => {
  await stubCatalogApi(page);
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 620 });
    await openApp(page, "/children");
    await page.getByRole("button", { name: labels.create }).click();
    const dialog = page.getByRole("dialog", { name: "Thêm thiếu nhi" });
    await expect(dialog).toBeInViewport({ ratio: 1 });
    const saint = dialog.getByRole("textbox", { name: "Tên thánh" });
    await saint.focus();
    await page.keyboard.press("Tab");
    await expect(
      dialog.getByRole("textbox", { name: "Họ và tên đệm" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
});

test("row selection and toolbar geometry agree at desktop widths", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await openApp(page, "/children");
  const toolbar = page.getByRole("toolbar");
  const rows = page.getByRole("table").locator("tbody tr");
  const edit = toolbar.getByRole("button", { name: "Sửa" });
  await expect(edit).toBeDisabled();
  await rows.nth(0).getByRole("cell").nth(2).click();
  await expect(rows.nth(0).getByRole("checkbox")).toBeChecked();
  await expect(edit).toBeEnabled();
  await rows.nth(1).getByRole("checkbox").press("Space");
  await expect(edit).toBeDisabled();
  await expect(
    page.getByRole("checkbox", { name: "Chọn tất cả trên trang" }),
  ).toHaveJSProperty("indeterminate", true);
  for (const width of [1024, 1440, 768, 375]) {
    await page.setViewportSize({ width, height: 730 });
    const filters = page.getByRole("searchbox", { name: labels.search });
    const left = (await toolbar.boundingBox())!;
    const right = (await filters.boundingBox())!;
    const paging = (await page
      .getByRole("navigation", { name: "Phân trang thiếu nhi" })
      .boundingBox())!;
    const table = (await page
      .getByRole("region", { name: "Danh sách thiếu nhi" })
      .boundingBox())!;
    if (width >= 1024) {
      expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
      expect(
        Math.abs(right.y + right.height - (left.y + left.height)),
      ).toBeLessThan(8);
    }
    expect(table.y).toBeGreaterThan(right.y);
    expect(paging.y).toBeGreaterThanOrEqual(table.y + table.height);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("each data header controls sort and history reveals an active hidden column", async ({
  page,
}) => {
  await stubCatalogApi(page);
  await openApp(page, "/children");
  const birthHeader = page.getByRole("columnheader", {
    name: "Ngày sinh",
    exact: true,
  });
  await birthHeader.getByRole("button").click();
  await expect(birthHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(page).toHaveURL(/sort=birth-date-asc/);
  await birthHeader.getByRole("button").click();
  await expect(birthHeader).toHaveAttribute("aria-sort", "descending");
  await expect(page).toHaveURL(/sort=birth-date-desc/);

  await page.getByRole("button", { name: "Hiển thị cột" }).click();
  await page.getByRole("checkbox", { name: "Ngày sinh", exact: true }).click();
  await expect(
    page.getByRole("columnheader", { name: "Ngày sinh", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("columnheader", { name: labels.name }),
  ).toHaveAttribute("aria-sort", "ascending");
  await page.goBack();
  await expect(
    page.getByRole("columnheader", { name: "Ngày sinh", exact: true }),
  ).toHaveAttribute("aria-sort", "descending");
});

for (const timezoneId of ["America/Los_Angeles", "Asia/Ho_Chi_Minh"]) {
  test(`date filters preserve the canonical range in ${timezoneId}`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      timezoneId,
      locale: timezoneId.startsWith("America") ? "en-US" : "vi-VN",
    });
    try {
      const page = await context.newPage();
      await stubCatalogApi(page);
      await openApp(page, "/children?bornFrom=2010-02-05&bornTo=2018-12-31");
      await page.getByRole("button", { name: "Bộ lọc nâng cao" }).click();
      const from = page.getByRole("textbox", { name: "Sinh từ ngày" });
      const to = page.getByRole("textbox", { name: "Sinh đến ngày" });
      await expect(from).toHaveValue("05/02/2010");
      await from.fill("31/02/2011");
      await from.press("Enter");
      await expect(from).toHaveAttribute("aria-invalid", "true");
      await expect(page).toHaveURL(/bornFrom=2010-02-05/);
      await from.fill("29/02/2024");
      await from.press("Enter");
      await expect(from).toHaveAttribute("aria-invalid", "true");
      await expect(page).toHaveURL(/bornFrom=2010-02-05/);
      await to.fill("31/12/2024");
      await to.press("Enter");
      await expect(page).toHaveURL(/bornFrom=2024-02-29&bornTo=2024-12-31/);
      await from.fill("");
      await from.press("Enter");
      await expect(page).toHaveURL(/\?bornTo=2024-12-31$/);
    } finally {
      await context.close();
    }
  });
}

test("fits non-mobile viewports without outer page scroll while allowing internal table scroll and mobile outer scroll", async ({
  page,
}) => {
  await stubCatalogApi(page);
  for (const viewport of [
    { width: 768, height: 1024 },
    { width: 1024, height: 760 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await openApp(page, "/children");
    const tableRegion = page.getByRole("region", {
      name: "Danh sách thiếu nhi",
    });
    await expect(tableRegion).toBeVisible();

    const docMetrics = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(docMetrics.scrollHeight).toBeLessThanOrEqual(docMetrics.innerHeight);
    expect(docMetrics.scrollWidth).toBeLessThanOrEqual(docMetrics.innerWidth);

    const tableMetrics = await tableRegion.evaluate((element) => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    }));
    expect(tableMetrics.scrollHeight).toBeGreaterThan(
      tableMetrics.clientHeight,
    );

    const columnTrigger = page.getByRole("button", { name: "Hiển thị cột" });
    await columnTrigger.click();
    const phoneOption = page.getByRole("checkbox", {
      name: "SĐT phụ huynh",
      exact: true,
    });
    await expect(phoneOption).toBeVisible();
    const optionBox = (await phoneOption.boundingBox())!;
    expect(optionBox.y + optionBox.height).toBeLessThanOrEqual(viewport.height);
    await page.keyboard.press("Escape");
  }

  await page.setViewportSize({ width: 375, height: 730 });
  await openApp(page, "/children");
  await expect(
    page.getByRole("region", { name: "Danh sách thiếu nhi" }),
  ).toBeVisible();
  const mobileMetrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(mobileMetrics.scrollHeight).toBeGreaterThan(mobileMetrics.innerHeight);
  expect(mobileMetrics.scrollWidth).toBeLessThanOrEqual(
    mobileMetrics.innerWidth,
  );
});
