import { expect, test } from "@playwright/test";
import { observeBrowser, openApp, stubCatalogApi } from "../fixtures/browser";

test("dashboard shows live classroom count alongside sample widgets and restores an independently hidden grid", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  await stubCatalogApi(page);
  await openApp(page, "/");
  const widgets = [
    "Thiếu nhi",
    "Giáo lý viên",
    "Lớp học",
    "Bài học tuần này",
    "Thiếu nhi theo ngành",
    "Lịch bài học",
    "Thiếu nhi mới",
    "Hoạt động gần đây",
  ];
  const widget = (name: string) =>
    page.getByRole("region", { name, exact: true });
  for (const name of widgets) await expect(widget(name)).toBeVisible();
  for (const name of widgets.slice(0, 4))
    await expect(widget(name)).toContainText(/\d+/);
  await expect(widget("Lớp học")).toContainText("32");
  const chart = widget("Thiếu nhi theo ngành");
  await expect(chart.getByRole("table")).toContainText(/\d+/);
  const calendar = widget("Lịch bài học");
  const month = calendar.getByRole("button", { name: "Tháng", exact: true });
  const monthBefore = await month.innerText();
  await calendar.getByRole("button", { name: "Tháng sau" }).focus();
  await page.keyboard.press("Enter");
  await expect(month).not.toHaveText(monthBefore);
  await expect(calendar).toContainText("03/01/2027");
  await expect(page.getByText("22/12/2026", { exact: true })).toBeVisible();
  const year = calendar.getByRole("textbox", { name: "Năm" });
  await year.fill("2035");
  await year.press("Enter");
  await expect(calendar).toContainText("Tháng này chưa có bài học.");

  await widget(widgets[0])
    .getByRole("button", { name: `Ẩn ${widgets[0]}` })
    .click();
  await expect(widget(widgets[1])).toBeVisible();
  for (const name of widgets.slice(1)) {
    await widget(name)
      .getByRole("button", { name: `Ẩn ${name}` })
      .click();
  }
  for (const name of widgets) await expect(widget(name)).toBeHidden();
  await page.getByRole("button", { name: "Khôi phục tiện ích" }).click();
  await page.getByRole("button", { name: `Hiện ${widgets[0]}` }).click();
  await expect(widget(widgets[0])).toBeVisible();
  await expect(widget(widgets[1])).toBeHidden();
  assertBrowser();
});

test("fits dashboard within non-mobile viewports without outer scroll and keeps mobile outer scroll", async ({
  page,
}) => {
  await stubCatalogApi(page);
  for (const viewport of [
    { width: 768, height: 1024 },
    { width: 1024, height: 760 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await openApp(page, "/");
    await expect(
      page.getByRole("region", { name: "Hoạt động gần đây", exact: true }),
    ).toBeVisible();

    const docMetrics = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(docMetrics.scrollHeight).toBeLessThanOrEqual(docMetrics.innerHeight);
    expect(docMetrics.scrollWidth).toBeLessThanOrEqual(docMetrics.innerWidth);

    const lastWidgetBox = (await page
      .getByRole("region", { name: "Hoạt động gần đây", exact: true })
      .boundingBox())!;
    expect(lastWidgetBox.y + lastWidgetBox.height).toBeLessThanOrEqual(
      viewport.height,
    );
  }

  await page.setViewportSize({ width: 375, height: 730 });
  await openApp(page, "/");
  await expect(
    page.getByRole("region", { name: "Thiếu nhi", exact: true }),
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
