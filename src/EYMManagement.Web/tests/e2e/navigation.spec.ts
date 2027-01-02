import { expect, test } from "@playwright/test";
import {
  labels,
  observeBrowser,
  openApp,
  stubCatalogApi,
} from "../fixtures/browser";

for (const width of [375, 768, 1024, 1440]) {
  test(`workspace navigation and keyboard form at ${width}px (AC-01, AC-02, AC-14, AC-20)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 760 });
    const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
    await stubCatalogApi(page);
    await openApp(page, "/");
    const header = page.getByRole("banner");
    await expect(header.getByRole("img", { name: /EYM/i })).toBeVisible();
    const notification = header.getByRole("button", { name: "Thông báo" });
    const account = header.getByRole("button", { name: "Tài khoản" });
    await expect(notification).toBeVisible();
    await expect(account).toBeVisible();
    await expect(header).toHaveCSS("position", "sticky");
    await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator("body")).toHaveCSS(
      "font-family",
      /Be Vietnam Pro/,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    const mobileMenu = header.getByRole("button", { name: "Mở điều hướng" });
    if (width <= 768) {
      await mobileMenu.focus();
      await page.keyboard.press("Enter");
    } else {
      await expect(mobileMenu).toBeHidden();
    }

    const management = header.getByRole("button", { name: "Quản lý" });
    await management.focus();
    await page.keyboard.press("Enter");
    const children = header.getByRole("link", {
      name: "Thiếu nhi",
      exact: true,
    });
    await expect(children).toBeVisible();
    await children.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/children$/);
    await expect(
      page.getByRole("heading", { name: "Thiếu nhi", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("complementary")).toHaveCount(0);

    const create = page.getByRole("button", {
      name: labels.create,
      exact: true,
    });
    await create.focus();
    await expect(create).toBeFocused();
    expect(
      await create.evaluate((element) => element.matches(":focus-visible")),
    ).toBe(true);
    const bounds = await create.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(32);
    expect(bounds?.width).toBeGreaterThanOrEqual(34);
    await page.keyboard.press("Enter");
    const form = page.getByRole("dialog");
    await expect(
      form.getByRole("textbox", { name: "Họ và tên đệm" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(form).toBeHidden();
    await expect(create).toBeFocused();
    assertBrowser();
  });
}

test("desktop pointer can travel from the trigger into a submenu and switch groups", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await openApp(page, "/");
  const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
  const catalog = navigation.getByRole("button", { name: "Danh mục" });
  await catalog.hover();
  await expect(catalog).toHaveAttribute("aria-expanded", "true");
  await expect(
    navigation.getByRole("link", { name: "Ngành", exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Năm học", exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  const teaching = navigation.getByRole("button", { name: "Điểm danh" });
  await teaching.hover();
  await expect(teaching).toHaveAttribute("aria-expanded", "true");
  await expect(
    navigation.getByRole("link", {
      name: "Đăng ký lịch điểm danh",
      exact: true,
    }),
  ).toBeVisible();

  const group = navigation.getByRole("button", { name: "Quản lý" });
  await group.hover();
  const link = navigation.getByRole("link", { name: "Thiếu nhi", exact: true });
  await link.hover();
  await expect(group).toHaveAttribute("aria-expanded", "true");
  await expect(
    navigation.getByRole("link", { name: "Giáo lý viên", exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", {
      name: "Phân công giáo lý viên",
      exact: true,
    }),
  ).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/children$/);
  await expect(group).toHaveAttribute("aria-expanded", "false");
});

test("unknown route displays Vietnamese recovery navigation (AC-11)", async ({
  page,
}) => {
  await openApp(page, "/");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/unknown-foundation-route");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByRole("heading", { name: /Không tìm thấy/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Về tổng quan/ }).click();
  await expect(page).toHaveURL(/\/$/);
});
