import { expect, test } from "@playwright/test";
import { labels, observeBrowser, openApp } from "../fixtures/browser";

test("defaults invalid paging and restores search and size after reload (AC-04, AC-09)", async ({
  page,
}) => {
  await openApp(page, "/children?page=-4&pageSize=30");
  const size = page.getByRole("combobox", { name: labels.pageSize });
  await expect(size).toHaveValue("25");
  await expect(size.getByRole("option")).toHaveText(["10", "25", "50", "100"]);
  await size.selectOption("10");
  const search = page.getByRole("searchbox", { name: labels.search });
  await search.fill("Không có người này");
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByText(/Không có kết quả/)).toBeVisible();
  await page.reload();
  await expect(search).toHaveValue("Không có người này");
  await expect(size).toHaveValue("10");
  await page.goBack();
  await expect(search).toHaveValue("");
  await page.goForward();
  await expect(search).toHaveValue("Không có người này");
});

test("validates, creates, retains on navigation and resets after reload (AC-05, AC-17, AC-18)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page);
  await openApp(page, "/children");
  await page.getByRole("button", { name: labels.create, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: labels.save, exact: true }).click();
  const name = dialog.getByRole("textbox", { name: labels.name });
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByText(/Nhập họ và tên/)).toBeVisible();
  await name.fill("Tạ Thử Giữ Lại");
  await dialog.getByLabel(labels.birthDate).fill("2014-05-21");
  await dialog
    .getByRole("combobox", { name: labels.division })
    .selectOption({ index: 1 });
  await dialog.getByRole("button", { name: labels.save, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Thêm thiếu nhi thành công/)).toBeVisible();
  await page
    .getByRole("searchbox", { name: labels.search })
    .fill("Tạ Thử Giữ Lại");
  await expect(page.getByRole("row", { name: /Tạ Thử Giữ Lại/ })).toHaveCount(
    1,
  );
  await page.getByRole("link", { name: "Tổng quan", exact: true }).click();
  await page.goBack();
  await expect(page.getByRole("row", { name: /Tạ Thử Giữ Lại/ })).toHaveCount(
    1,
  );
  await page.reload();
  await expect(page.getByText(/Không có kết quả/)).toBeVisible();
  assertBrowser();
});

test("row deletion identifies its record and supports safe cancellation (AC-08, AC-16)", async ({
  page,
}) => {
  await openApp(page, "/children");
  const rows = page.getByRole("table").locator("tbody").getByRole("row");
  const name = (await rows.first().getByRole("cell").nth(1).innerText()).trim();
  const target = rows.filter({ hasText: name });
  const otherName = (
    await rows.nth(1).getByRole("cell").nth(1).innerText()
  ).trim();
  await target
    .getByRole("button", { name: labels.delete, exact: true })
    .click();
  const prompt = page.getByRole("alertdialog");
  await expect(prompt).toContainText(name);
  const cancel = prompt.getByRole("button", {
    name: labels.cancel,
    exact: true,
  });
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(target).toHaveCount(1);
  await target
    .getByRole("button", { name: labels.delete, exact: true })
    .click();
  await prompt
    .getByRole("button", { name: labels.delete, exact: true })
    .click();
  await expect(target).toHaveCount(0);
  await expect(rows.filter({ hasText: otherName })).toHaveCount(1);
  await expect(page.getByText(/Xóa thiếu nhi thành công/)).toBeVisible();
});

test("inert file previews fictional rows and export performs no file or API transfer (AC-19)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const method of [
      "readAsArrayBuffer",
      "readAsBinaryString",
      "readAsDataURL",
      "readAsText",
    ] as const) {
      FileReader.prototype[method] = () => {
        throw new Error("Sample import read file contents");
      };
    }
    File.prototype.arrayBuffer = async () => {
      throw new Error("Sample import read file contents");
    };
    File.prototype.text = async () => {
      throw new Error("Sample import read file contents");
    };
    File.prototype.stream = () => {
      throw new Error("Sample import read file contents");
    };
    File.prototype.bytes = async () => {
      throw new Error("Sample import read file contents");
    };
  });
  const assertBrowser = observeBrowser(page);
  const downloads: string[] = [];
  page.on("download", (download) =>
    downloads.push(download.suggestedFilename()),
  );
  await openApp(page, "/children");

  const previewImport = async () => {
    await page
      .getByRole("button", { name: labels.import, exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Chọn tệp Excel").setInputFiles({
      name: "inert.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from("not a workbook"),
    });
    const names = await dialog
      .getByRole("table")
      .locator("tbody tr td:first-child")
      .allTextContents();
    expect(names.length).toBeGreaterThan(0);
    return { dialog, names };
  };

  const first = await previewImport();
  await first.dialog
    .getByRole("button", { name: labels.cancel, exact: true })
    .click();
  const search = page.getByRole("searchbox", { name: labels.search });
  await search.fill(first.names[0]);
  await expect(page.getByText(/Không có kết quả/)).toBeVisible();
  const second = await previewImport();
  await second.dialog.getByRole("button", { name: "Xác nhận nhập" }).click();
  await expect(second.dialog).toBeHidden();
  for (const name of second.names) {
    await page.getByRole("searchbox", { name: labels.search }).fill(name);
    await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(
      1,
    );
  }

  await page.getByRole("button", { name: labels.export, exact: true }).click();
  await expect(page.getByText(/Mô phỏng xuất Excel/)).toBeVisible();
  expect(downloads).toEqual([]);
  assertBrowser();
});

test("browser history cancels an outstanding search and restores all canonical controls (AC-04, AC-09)", async ({
  page,
}) => {
  await page.clock.install();
  const query = new URLSearchParams({
    q: "An",
    division: "Thiếu nhi",
    bornFrom: "2010-01-01",
    bornTo: "2020-12-31",
    sort: "name-desc",
    page: "2",
    pageSize: "10",
  });
  await openApp(page, "/children?" + query);
  const search = page.getByRole("searchbox", { name: labels.search });
  await expect(search).toHaveValue("An");
  await expect(
    page.getByRole("combobox", { name: labels.division }),
  ).toHaveValue("Thiếu nhi");
  await expect(
    page.getByRole("combobox", { name: labels.pageSize }),
  ).toHaveValue("10");
  await page
    .getByRole("combobox", { name: labels.pageSize })
    .selectOption("50");
  await expect(page).toHaveURL(/pageSize=50/);
  await search.fill("Đang chờ");
  await page.goBack();
  await page.clock.runFor(350);
  await expect(search).toHaveValue("An");
  expect(new URL(page.url()).searchParams.toString()).toBe(query.toString());
  await page.goForward();
  await expect(
    page.getByRole("combobox", { name: labels.pageSize }),
  ).toHaveValue("50");
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
});

test("table keeps its column headings visible and switches action labels at 1024px (AC-10, AC-20)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  await openApp(page, "/children");
  const table = page.getByRole("table");
  const edit = table
    .getByRole("button", { name: labels.edit, exact: true })
    .first();
  await expect(edit).toBeVisible();
  await expect(edit).toHaveText(labels.edit);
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

test("validates and updates the intended existing child with a Vietnamese toast (AC-05)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page);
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
  await rows
    .first()
    .getByRole("button", { name: labels.edit, exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByRole("textbox", { name: labels.name });
  const save = dialog.getByRole("button", { name: labels.save, exact: true });
  await expect(name).toHaveValue(originalName);
  await name.fill("");
  await save.click();
  await expect(dialog).toBeVisible();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByText(/Nhập họ và tên/)).toBeVisible();
  await expect(page.getByText(/Cập nhật thiếu nhi thành công/)).toHaveCount(0);

  const correctedName = `${originalName} Kiểm Thử`;
  await name.fill(correctedName);
  await save.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Cập nhật thiếu nhi thành công/)).toBeVisible();
  const search = page.getByRole("searchbox", { name: labels.search });
  await search.fill(originalName);
  await expect(
    rows.getByRole("cell", { name: correctedName, exact: true }),
  ).toHaveCount(1);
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
  await page.setViewportSize({ width: 375, height: 430 });
  await openApp(page, "/children");
  await page.getByRole("button", { name: labels.create, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByRole("textbox", { name: labels.name });
  const save = dialog.getByRole("button", { name: labels.save, exact: true });
  const cancel = dialog.getByRole("button", {
    name: labels.cancel,
    exact: true,
  });
  await name.fill("Tạ Thử Bàn Phím");
  await dialog.getByLabel(labels.birthDate).fill("2014-05-21");
  await dialog
    .getByRole("combobox", { name: labels.division })
    .selectOption({ index: 1 });

  const beforeScroll = await save.boundingBox();
  expect(beforeScroll).not.toBeNull();
  const scroll = await name.evaluate((field) => {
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

  await name.focus();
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

  await name.focus();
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
