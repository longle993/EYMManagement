import { expect, test } from "@playwright/test";
import { observeBrowser, openApp } from "../fixtures/browser";

test("development showcase identifies shared controls and all approved button patterns (AC-03, AC-06, AC-07, AC-12)", async ({
  page,
}) => {
  const assertBrowser = observeBrowser(page);
  await openApp(page, "/design-system");
  await expect(
    page.getByRole("heading", { name: "Hệ thống thiết kế", exact: true }),
  ).toBeVisible();
  const variants = page.getByRole("region", { name: "Biến thể nút" });
  for (const variant of [
    "primary",
    "secondary",
    "outline",
    "ghost",
    "destructive",
    "link",
  ]) {
    await expect(variants.getByText(variant, { exact: true })).toBeVisible();
  }
  const presets = page.getByRole("region", { name: "Hành động mẫu" });
  for (const name of [
    "Thêm mới",
    "Sửa",
    "Xóa",
    "Lưu",
    "Hủy",
    "Tìm kiếm",
    "Nhập Excel",
    "Xuất Excel",
    "Làm mới",
    "Xem",
    "Cập nhật",
    "Quay lại",
  ]) {
    await expect(
      presets
        .getByRole("button", { name, exact: true })
        .or(presets.getByRole("link", { name, exact: true })),
    ).toBeVisible();
  }
  const display = page.getByRole("region", { name: "Cách hiển thị" });
  const textOnly = display.getByRole("button", { name: "Chỉ chữ" });
  const iconText = display.getByRole("button", { name: "Biểu tượng và chữ" });
  const iconOnly = display.getByRole("button", { name: "Chỉ biểu tượng" });
  await expect(textOnly).toHaveText("Chỉ chữ");
  await expect(iconText.locator("svg")).toHaveCount(1);
  await expect(iconText).toHaveText("Biểu tượng và chữ");
  await expect(iconOnly.locator("svg")).toHaveCount(1);
  await iconOnly.focus();
  await expect(page.getByRole("tooltip")).toHaveText("Chỉ biểu tượng");
  await expect(
    page.getByRole("button", { name: "Vô hiệu hóa", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Đang xử lý", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: "Bảng dữ liệu", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Hộp thoại", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Phản hồi", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Tiện ích", exact: true }),
  ).toBeVisible();
  assertBrowser();
});
