import { expect, test } from "@playwright/test";
import {
  ALL_TEST_PERMISSIONS,
  openApp,
} from "../fixtures/browser";

test("denies non-administrator with catalog grants from Quản trị menu and direct admin URLs (AC-04)", async ({
  page,
}) => {
  const protectedMutations: string[] = [];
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
      protectedMutations.push(`${method} ${pathname}`);
    }
  });

  await openApp(page, "/", {
    username: "catalog.operator",
    isAdministrator: false,
    permissions: ALL_TEST_PERMISSIONS,
  });

  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Quản trị" })).toHaveCount(0);

  await page.goto("/admin/accounts");
  await expect(page).not.toHaveURL(/\/login/);

  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Tài khoản", exact: true }),
  ).toHaveCount(0);
  expect(protectedMutations).toEqual([]);
});

test("administrator creates account, assigns role idempotently, manages role matrix, and enforces unresolved-write read-only lock across role changes (AC-04, AC-05, AC-06)", async ({
  page,
}) => {
  const users = [
    {
      id: "u-admin",
      username: "fixture-admin",
      roles: [{ id: "r-admin", name: "Administrator" }],
    },
  ];
  const roles = [
    { id: "r-admin", name: "Administrator" },
    { id: "r-viewer", name: "Class Viewer" },
  ];
  const grantsByRole: Record<string, Array<{ function: string; action: string }>> = {
    "r-admin": [],
    "r-viewer": [{ function: "CLASS", action: "VIEW" }],
  };

  await page.route("**/api/access/users**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "GET") {
      const q = (url.searchParams.get("q") ?? "").toLowerCase();
      const filtered = users.filter((u) =>
        u.username.toLowerCase().includes(q),
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "Cache-Control": "no-store" },
        body: JSON.stringify({
          items: filtered,
          page: 1,
          pageSize: 25,
          totalCount: filtered.length,
        }),
      });
      return;
    }

    if (req.method() === "POST") {
      const body = req.postDataJSON() as { username: string; password: string };
      if (
        users.some(
          (u) => u.username.toLowerCase() === body.username.toLowerCase(),
        )
      ) {
        await route.fulfill({
          status: 409,
          contentType: "application/problem+json",
          headers: { "Cache-Control": "no-store" },
          body: JSON.stringify({
            type: "about:blank",
            title: "Duplicate username",
            status: 409,
            code: "duplicate_username",
          }),
        });
        return;
      }
      const created = { id: "u-new", username: body.username, roles: [] };
      users.push(created);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        headers: { "Cache-Control": "no-store" },
        body: JSON.stringify({ id: created.id, username: created.username }),
      });
      return;
    }

    if (req.method() === "PUT" && url.pathname.includes("/roles/")) {
      const parts = url.pathname.split("/");
      const userId = parts[parts.indexOf("users") + 1];
      const roleId = parts[parts.indexOf("roles") + 1];
      const targetUser = users.find((u) => u.id === userId);
      const targetRole = roles.find((r) => r.id === roleId);
      if (
        targetUser &&
        targetRole &&
        !targetUser.roles.some((r) => r.id === targetRole.id)
      ) {
        targetUser.roles.push(targetRole);
      }
      await route.fulfill({ status: 204, headers: { "Cache-Control": "no-store" } });
    }
  });

  let ambiguousTriggered = false;
  let viewerDetailReads = 0;

  await page.route("**/api/access/roles**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());

    if (req.method() === "GET" && url.pathname === "/api/access/roles") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "Cache-Control": "no-store" },
        body: JSON.stringify({
          items: roles,
          page: 1,
          pageSize: 25,
          totalCount: roles.length,
        }),
      });
      return;
    }

    if (req.method() === "GET" && url.pathname.startsWith("/api/access/roles/")) {
      const roleId = url.pathname.split("/").pop()!;
      const role = roles.find((r) => r.id === roleId)!;
      if (roleId === "r-viewer") {
        viewerDetailReads += 1;
        // Simulate delayed commit appearing only on a later read after the timeout!
        if (ambiguousTriggered && viewerDetailReads >= 3) {
          if (
            !grantsByRole["r-viewer"].some(
              (p) => p.function === "CLASS" && p.action === "UPDATE",
            )
          ) {
            grantsByRole["r-viewer"].push({
              function: "CLASS",
              action: "UPDATE",
            });
          }
        }
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "Cache-Control": "no-store" },
        body: JSON.stringify({
          id: role.id,
          name: role.name,
          supportedPermissions: [
            { function: "CLASS", action: "VIEW" },
            { function: "CLASS", action: "UPDATE" },
            { function: "CHILD", action: "VIEW" },
          ],
          grantedPermissions: grantsByRole[roleId] ?? [],
        }),
      });
      return;
    }

    if (
      (req.method() === "PUT" || req.method() === "DELETE") &&
      url.pathname.includes("/permissions/")
    ) {
      if (url.pathname.includes("/CLASS/UPDATE") && !ambiguousTriggered) {
        ambiguousTriggered = true;
        await route.fulfill({
          status: 503,
          contentType: "application/problem+json",
          headers: { "Cache-Control": "no-store" },
          body: JSON.stringify({
            type: "about:blank",
            title: "Service Unavailable",
            status: 503,
            code: "service_unavailable",
          }),
        });
        return;
      }
      await route.fulfill({ status: 204, headers: { "Cache-Control": "no-store" } });
    }
  });

  await openApp(page, "/admin/accounts", {
    username: "fixture-admin",
    isAdministrator: true,
    permissions: [],
  });

  await expect(
    page.getByRole("heading", { name: "Tài khoản", exact: true }),
  ).toBeVisible();

  // Search text must stay out of URL.
  await page.getByRole("searchbox", { name: /Tìm kiếm tài khoản/i }).fill("fixture");
  expect(new URL(page.url()).search).toBe("");
  await page.getByRole("searchbox", { name: /Tìm kiếm tài khoản/i }).fill("");

  // Create account with initial password -> never shown in page.
  const initialPassword = "AdminCreatedPassword2026!";
  await page.getByRole("button", { name: /Thêm tài khoản/i }).click();
  const createDialog = page.getByRole("dialog");
  await createDialog.getByLabel("Tên đăng nhập").fill("new.staff");
  await createDialog.getByLabel("Mật khẩu").fill(initialPassword);
  await createDialog.getByRole("button", { name: /Tạo tài khoản|Lưu/i }).click();
  await expect(createDialog).toBeHidden();
  await expect(page.getByText("new.staff")).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText)).not.toContain(
    initialPassword,
  );

  // Assign role with confirmation.
  const staffRow = page.getByRole("row", { name: /new\.staff/ });
  await staffRow.getByRole("button", { name: /Gán vai trò/i }).click();
  const assignDialog = page.getByRole("dialog");
  await assignDialog.getByRole("button", { name: /Vai trò/i }).click();
  await page.getByRole("option", { name: "Class Viewer" }).click();
  await assignDialog
    .getByRole("button", { name: /Xác nhận|Gán vai trò/i })
    .click();
  await expect(assignDialog).toBeHidden();
  await expect(staffRow.getByText("Class Viewer")).toBeVisible();

  // Navigate to Roles & Permissions and verify unresolved write read-only lock across role changes.
  await page.getByRole("banner").getByRole("button", { name: "Quản trị" }).click();
  await page.getByRole("link", { name: "Vai trò và phân quyền", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/roles$/);

  await page.getByRole("button", { name: "Class Viewer" }).click();
  const updateToggle = page.getByRole("checkbox", {
    name: /Lớp học.*Cập nhật|Lớp học.*Sửa|CLASS:UPDATE/i,
  });
  await expect(updateToggle).toBeEnabled();
  await updateToggle.click();

  await expect(page.getByText(/chưa được xác nhận|chỉ đọc/i)).toBeVisible();
  await expect(updateToggle).toBeDisabled();

  // Leave to another role and return -> still locked read-only!
  await page.getByRole("button", { name: "Administrator" }).click();
  await page.getByRole("button", { name: "Class Viewer" }).click();
  await expect(page.getByText(/chưa được xác nhận|chỉ đọc/i)).toBeVisible();
  await expect(updateToggle).toBeDisabled();

  // Responsive check across 375, 768, 1024, 1440 px: zero horizontal overflow.
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 760 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
