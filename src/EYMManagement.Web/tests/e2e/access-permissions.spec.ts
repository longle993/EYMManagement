import { expect, test, type Page } from "@playwright/test";
import {
  TEST_CREDENTIALS,
  openApp,
  stubAccessApi,
  stubCatalogApi,
  submitLoginForm,
} from "../fixtures/browser";

function trackProtectedMutations(page: Page): string[] {
  const mutations: string[] = [];
  page.on("request", (request) => {
    const method = request.method().toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
      return;
    }
    const { pathname } = new URL(request.url());
    if (
      pathname.startsWith("/api/catalog/") ||
      pathname.startsWith("/api/access/users") ||
      pathname.startsWith("/api/access/roles")
    ) {
      mutations.push(`${method} ${pathname}`);
    }
  });
  return mutations;
}

test("CLASS:VIEW-only user sees classroom list without edit/create controls, and unauthorized leaves are denied (AC-07)", async ({
  page,
}) => {
  const protectedMutations = trackProtectedMutations(page);
  const catalog = await stubCatalogApi(page);
  await openApp(page, "/classrooms", {
    username: "class.viewer",
    isAdministrator: false,
    permissions: [{ function: "CLASS", action: "VIEW" }],
  });

  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /AN-01.*Ấu nhi 1/ }),
  ).toBeVisible();
  expect(
    catalog.trace.some(
      (e) =>
        e.method === "GET" &&
        e.pathname === "/api/catalog/classrooms/paged" &&
        e.status === 200,
    ),
  ).toBe(true);

  // Write/import/export controls are absent because user only holds CLASS:VIEW.
  const toolbar = page.getByRole("toolbar");
  await expect(toolbar.getByRole("button", { name: "Thêm mới" })).toHaveCount(
    0,
  );
  await expect(toolbar.getByRole("button", { name: "Sửa" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Xóa" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Nhập Excel" })).toHaveCount(
    0,
  );
  await expect(toolbar.getByRole("button", { name: "Xuất Excel" })).toHaveCount(
    0,
  );

  // Navigation omits unauthorized groups (Quản lý has no permitted leaves).
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Quản lý" })).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Quản trị" })).toHaveCount(0);
  expect(protectedMutations).toEqual([]);
  expect(catalog.trace.filter((e) => e.method !== "GET")).toEqual([]);

  // Direct navigation to /children restores the renewable session and denies access.
  await page.goto("/children");
  await expect(page).not.toHaveURL(/\/login/);
  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Thiếu nhi", exact: true }),
  ).toHaveCount(0);
  expect(protectedMutations).toEqual([]);
  expect(catalog.trace.filter((e) => e.method !== "GET")).toEqual([]);
});

test("multi-role revocation reflects on next successful web access refresh without re-login (AC-08)", async ({
  page,
}) => {
  const protectedMutations = trackProtectedMutations(page);
  const catalog = await stubCatalogApi(page);
  const access = await stubAccessApi(page, {
    username: "dual.role",
    isAdministrator: false,
    permissions: [{ function: "CLASS", action: "VIEW" }],
  });

  await page.goto("/classrooms");
  await submitLoginForm(page, "dual.role", TEST_CREDENTIALS.password);
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /AN-01.*Ấu nhi 1/ }),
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
  access.setPermissions([]);
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Danh mục" })
    .click();
  await page
    .getByRole("navigation", { name: "Điều hướng chính" })
    .getByRole("link", { name: "Lớp học", exact: true })
    .click();

  await expect(page).not.toHaveURL(/\/login/);
  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);
  expect(protectedMutations).toEqual([]);
  expect(catalog.trace.filter((e) => e.method !== "GET")).toEqual([]);
});
