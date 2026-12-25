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
  const breadcrumb = page.getByRole("navigation", { name: "Đường dẫn" });
  await expect(
    breadcrumb.getByRole("link", { name: "Tổng quan", exact: true }),
  ).toHaveAttribute("href", "/");
  await expect(
    breadcrumb.getByText("Thiếu nhi", { exact: true }),
  ).toHaveAttribute("aria-current", "page");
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
  const samplePaging = page.getByRole("navigation", { name: "Phân trang mẫu" });
  await expect(samplePaging.getByText("25/100 Bản ghi")).toBeVisible();
  await samplePaging.getByRole("button", { name: "Trang sau" }).click();
  await expect(samplePaging.getByText("50/100 Bản ghi")).toBeVisible();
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

test("showcase demonstrates searchable, compact and unavailable selections", async ({
  page,
}) => {
  await openApp(page, "/design-system");
  const examples = page.getByRole("region", { name: "Danh sách lựa chọn" });
  const division = examples.getByRole("button", { name: "Ngành mẫu" });
  await expect(division).toHaveText("Chọn ngành");
  await expect(
    examples.getByRole("button", { name: "Ngành bắt buộc" }),
  ).toHaveAttribute("aria-invalid", "true");
  await division.click();
  const search = page.getByRole("combobox", { name: "Tìm lựa chọn" });
  await search.fill("khong co");
  await expect(
    page.getByRole("status").filter({ hasText: "Không tìm thấy lựa chọn" }),
  ).toBeVisible();
  await search.fill("nghia");
  await page.getByRole("option", { name: "Nghĩa sĩ" }).click();
  await expect(division).toHaveText("Nghĩa sĩ");
  const order = examples.getByRole("button", { name: "Thứ tự mẫu" });
  await order.click();
  await page.getByRole("option", { name: "Tên Z–A" }).click();
  await expect(order).toHaveText("Tên Z–A");
  const compactOrder = examples.getByRole("button", { name: "Lựa chọn gọn" });
  await expect(compactOrder).toHaveAttribute("data-size", "sm");
  const compactBox = (await compactOrder.boundingBox())!;
  expect(Math.abs(compactBox.height - 32)).toBeLessThanOrEqual(1);
  await expect(
    examples.getByRole("button", { name: "Ngành bị khóa" }),
  ).toBeDisabled();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`date picker and dialog retain their behavior with ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await openApp(page, "/design-system");
    const examples = page.getByRole("region", { name: "Ngày tháng và ô chọn" });
    const value = examples.getByRole("textbox", { name: "Ngày mẫu" });
    const trigger = examples.getByRole("button", { name: "Mở lịch" });
    await trigger.click();
    const popup = page.getByRole("dialog", { name: "Chọn ngày" });
    const duration = await popup.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).animationDuration),
    );
    if (reducedMotion === "reduce") expect(duration).toBeLessThan(0.001);
    else expect(duration).toBeGreaterThanOrEqual(0.15);
    await popup.getByRole("button", { name: "06/02/2026" }).click();
    await expect(value).toHaveValue("06/02/2026");
    await expect(popup).toBeHidden();
    const formTrigger = page.getByRole("button", { name: "Mở biểu mẫu" });
    await formTrigger.click();
    const dialog = page.getByRole("dialog", { name: "Biểu mẫu mẫu" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(formTrigger).toBeFocused();
  });
}
