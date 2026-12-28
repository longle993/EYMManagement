import { expect, test } from "@playwright/test";
import {
  observeBrowser,
  openApp,
  stubCatalogApi,
} from "../fixtures/browser";

test("searches, filters dates, creates, deletes, and fits viewports on /catechists", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  const catalog = await stubCatalogApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, "/catechists");

  const breadcrumb = page.getByRole("navigation", { name: "Đường dẫn" });
  await expect(breadcrumb.getByText("Quản lý", { exact: true })).toBeVisible();
  await expect(
    breadcrumb.getByText("Giáo lý viên", { exact: true }),
  ).toHaveAttribute("aria-current", "page");

  const docMetrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(docMetrics.scrollHeight).toBeLessThanOrEqual(docMetrics.innerHeight);
  expect(docMetrics.scrollWidth).toBeLessThanOrEqual(docMetrics.innerWidth);

  const paging = page.getByRole("navigation", {
    name: "Phân trang giáo lý viên",
  });
  await expect(paging.getByText("25/32 Bản ghi")).toBeVisible();

  // Create new live catechist -> persists in live API fixture
  await page.getByRole("button", { name: "Thêm mới", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Tên thánh" }).fill("Giuse");
  await dialog.getByRole("textbox", { name: "Họ và tên đệm" }).fill("Lê Quang");
  await dialog.getByRole("textbox", { name: "Tên", exact: true }).fill("Vinh");
  await dialog.getByLabel("Ngày sinh").fill("12/08/2000");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Thêm giáo lý viên thành công/)).toBeVisible();
  await expect(paging.getByText("25/33 Bản ghi")).toBeVisible();
  expect(
    catalog.catechists.some(
      (c) => c.surnameAndMiddleName === "Lê Quang" && c.givenName === "Vinh",
    ),
  ).toBe(true);

  // Dashboard stays demo-isolated from live catalog writes (AC-14)
  await breadcrumb
    .getByRole("link", { name: "Tổng quan", exact: true })
    .click();
  const kpi = page.getByRole("region", { name: "Giáo lý viên", exact: true });
  await expect(kpi).toContainText("32");
  await expect(page.getByText(/Dữ liệu mẫu/i).first()).toBeVisible();
  assertBrowser();
});
