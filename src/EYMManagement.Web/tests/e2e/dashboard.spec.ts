import { expect, test } from "@playwright/test";
import { observeBrowser, openApp } from "../fixtures/browser";

test("dashboard exposes sample widgets and restores an independently hidden grid (AC-15)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page);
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
  const chart = widget("Thiếu nhi theo ngành");
  await expect(chart.getByRole("table")).toContainText(/\d+/);
  const calendar = widget("Lịch bài học");
  const month = calendar.getByRole("heading", { name: /Tháng \d+/ });
  const monthBefore = await month.innerText();
  await calendar.getByRole("button", { name: "Tháng sau" }).focus();
  await page.keyboard.press("Enter");
  await expect(month).not.toHaveText(monthBefore);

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
