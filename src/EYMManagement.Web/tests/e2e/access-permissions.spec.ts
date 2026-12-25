import { expect, test } from "@playwright/test";
import { TEST_CREDENTIALS, openApp } from "../fixtures/browser";

test("CLASS:VIEW-only user sees classroom list with demo label, without edit/create controls, and unauthorized leaves are denied (AC-07)", async ({
  page,
}) => {
  await openApp(page, "/classrooms", {
    username: "class.viewer",
    isAdministrator: false,
    permissions: [{ function: "CLASS", action: "VIEW" }],
  });

  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  // Demo catalog data is visibly labeled as demo.
  await expect(page.getByText(/Dữ liệu mẫu|mô phỏng/i).first()).toBeVisible();

  // Write/import/export controls are absent because user only holds CLASS:VIEW.
  const toolbar = page.getByRole("toolbar");
  await expect(toolbar.getByRole("button", { name: "Thêm mới" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Sửa" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Xóa" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Nhập Excel" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Xuất Excel" })).toHaveCount(0);

  // Navigation omits unauthorized groups (Quản lý has no permitted leaves).
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Quản lý" })).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Quản trị" })).toHaveCount(0);

  // Direct in-app or reload navigation to /children is denied.
  await page.goto("/children");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Tên đăng nhập").fill("class.viewer");
  await page.getByLabel("Mật khẩu").fill(TEST_CREDENTIALS.password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Thiếu nhi", exact: true }),
  ).toHaveCount(0);
});

test("multi-role revocation reflects on next successful web access refresh without re-login (AC-08)", async ({
  page,
}) => {
  let effectivePermissions = [{ function: "CLASS", action: "VIEW" }];

  await page.route("**/api/access/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({
        tokenType: "Bearer",
        accessToken: TEST_CREDENTIALS.token,
        expiresIn: 900,
      }),
    });
  });

  await page.route("**/api/access/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({
        username: "dual.role",
        isAdministrator: false,
        permissions: effectivePermissions,
      }),
    });
  });

  await page.goto("/classrooms");
  await page.getByLabel("Tên đăng nhập").fill("dual.role");
  await page.getByLabel("Mật khẩu").fill(TEST_CREDENTIALS.password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  // Navigate to Dashboard (first role revoked, second role still grants CLASS:VIEW) -> CLASS:VIEW retained.
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Tổng quan", exact: true })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("region", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  // Revoke second (last) role -> next navigation refresh removes CLASS:VIEW without requiring re-login!
  effectivePermissions = [];
  await page.getByRole("banner").getByRole("button", { name: "Danh mục" }).click();
  await page.getByRole("link", { name: "Lớp học", exact: true }).click();

  await expect(page).not.toHaveURL(/\/login/);
  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);
});
