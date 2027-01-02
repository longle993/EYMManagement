import { expect, test, type Request } from "@playwright/test";
import {
  ALL_TEST_PERMISSIONS,
  confirmResetPassword,
  openApp,
  openResetForm,
  routeSecureApp,
  stubAccessApi,
  stubCatalogApi,
  stubResetAccountList,
  submitLoginForm,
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

test("operations T7: exact password reset requires HTTPS and clears both inputs (AC-15, TC-08, Q-04)", async ({ page, browser, baseURL }) => {
  const origin = await routeSecureApp(page, baseURL!);
  const account = await stubResetAccountList(page);
  const secretMarker = "SyntheticResetMarker2026";
  const password = ` ${secretMarker}! `;
  const messages: string[] = [];
  const requests: { method: string; exact: boolean }[] = [];
  page.on("console", (message) => messages.push(message.text()));
  await page.route(`**/api/access/users/${account.id}/reset-password`, async (route) => {
    const request = route.request();
    const body = request.postDataJSON();
    requests.push({
      method: request.method(),
      exact: Object.keys(body).length === 1 && body.password === password,
    });
    await route.fulfill({ status: 204 });
  });

  await openApp(page, `${origin}/admin/accounts`);
  expect(await page.evaluate(() => location.protocol)).toBe("https:");
  const reset = await openResetForm(page, account.username);
  await reset.password.fill(password);
  await reset.confirmPassword.fill(password.trim());
  if (await reset.submit.isEnabled()) await reset.submit.click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(requests).toEqual([]);
  await reset.confirmPassword.fill(password);
  await reset.submit.click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  expect((await confirm.innerText()).includes(secretMarker)).toBe(false);
  const response = page.waitForResponse((item) =>
    item.url().endsWith(`/users/${account.id}/reset-password`) && item.status() === 204,
  );
  await confirmResetPassword(page, account.username);
  await response;
  const success = page.getByText(/đặt lại mật khẩu thành công/i);
  await expect(success).toBeVisible();
  const reopened = await openResetForm(page, account.username);
  await expect(reopened.password).toHaveValue("");
  await expect(reopened.confirmPassword).toHaveValue("");
  const exposed = await page.evaluate((value) => [
    location.href, document.body.innerText,
    JSON.stringify(localStorage), JSON.stringify(sessionStorage),
  ].some((entry) => entry.includes(value)), secretMarker);
  expect(exposed).toBe(false);
  expect(messages.some((message) => message.includes(secretMarker))).toBe(false);
  expect(requests).toEqual([{ method: "POST", exact: true }]);

  const insecureContext = await browser.newContext({ baseURL });
  const insecure = await insecureContext.newPage();
  try {
    await stubResetAccountList(insecure);
    await insecure.route(`**/api/access/users/${account.id}/reset-password`, (route) => {
      requests.push({ method: route.request().method(), exact: false });
      return route.fulfill({ status: 204 });
    });
    await openApp(insecure, "/admin/accounts");
    expect(await insecure.evaluate(() => location.protocol)).toBe("http:");
    const blocked = await openResetForm(insecure, account.username);
    await blocked.password.fill(password);
    await blocked.confirmPassword.fill(password);
    if (await blocked.submit.isEnabled()) await blocked.submit.click();
    if (await insecure.getByRole("alertdialog").count()) {
      await confirmResetPassword(insecure, account.username);
    }
    await expect(insecure.getByText(/HTTPS/i)).toBeVisible();
    expect(requests).toEqual([{ method: "POST", exact: true }]);
  } finally {
    await insecureContext.close();
  }
});

test("operations T7: role 101 can be administered and assigned through paged surfaces (AC-01, AC-03, AC-16, AC-18, TC-01, TC-08, TC-10)", async ({ page }) => {
  const account = await stubResetAccountList(page);
  const roles = Array.from({ length: 101 }, (_, index) => ({
    id: `91700000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    name: `Staff role ${String(index + 1).padStart(3, "0")}`,
  }));
  const last = roles[100];
  const pageReads: { page: number; size: number; q: string | null }[] = [];
  const writes: string[] = [];
  let membership = false;
  let releaseOldSearch!: () => void;
  let oldSearchRequested = false;
  let oldSearchSettled = false;
  const holdOldSearch = new Promise<void>((resolve) => { releaseOldSearch = resolve; });
  await page.route("**/api/access/roles**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "DELETE" && url.pathname.endsWith(last.id)) {
      writes.push(`DELETE ${url.pathname}`);
      roles.pop();
      return route.fulfill({ status: 204 });
    }
    if (url.pathname.endsWith(last.id)) {
      return route.fulfill({ json: { ...last, permissions: [] } });
    }
    const number = Number(url.searchParams.get("page") ?? 1);
    const size = Number(url.searchParams.get("pageSize") ?? 25);
    const q = url.searchParams.get("q");
    const matching = roles.filter((role) => role.name.toLowerCase().includes(q?.toLowerCase() ?? ""));
    pageReads.push({ page: number, size, q });
    if (q === roles[1].name) {
      oldSearchRequested = true;
      await holdOldSearch;
    }
    try {
      await route.fulfill({
        json: { page: number, pageSize: size, totalCount: matching.length, items: matching.slice((number - 1) * size, number * size) },
      });
    } finally {
      if (q === roles[1].name) oldSearchSettled = true;
    }
  });
  await page.route("**/api/access/users**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const memberPath = `/api/access/users/${account.id}/roles/${last.id}`;
    if (url.pathname === memberPath && ["PUT", "DELETE"].includes(request.method())) {
      membership = request.method() === "PUT";
      writes.push(`${request.method()} ${url.pathname}`);
      return route.fulfill({ status: 204 });
    }
    const row = { ...account, roles: membership ? [last] : [] };
    return route.fulfill({ json: { items: [row], page: 1, pageSize: 25, totalCount: 1 } });
  });

  await openApp(page, "/admin/roles");
  await expect(page.getByRole("button", { name: roles[0].name, exact: true })).toBeVisible();
  expect(pageReads).toHaveLength(1);
  const pages = Math.ceil(roles.length / pageReads[0].size);
  for (let number = 2; number <= pages; number += 1) {
    await page.getByRole("button", { name: "Trang sau" }).click();
    await expect.poll(() => pageReads.at(-1)?.page).toBe(number);
  }
  await page.getByRole("button", { name: last.name, exact: true }).click();
  for (const family of [/Ghi danh/, /Điểm danh giáo lý viên/]) {
    for (const action of [/Xem/, /Thêm|Tạo/, /Sửa|Cập nhật/, /Xóa/]) {
      await expect(page.getByRole("checkbox", { name: new RegExp(`${family.source}.*(?:${action.source})`, "i") })).toBeVisible();
    }
  }

  await openApp(page, "/admin/accounts");
  const row = page.getByRole("row").filter({ hasText: account.username });
  await row.getByRole("button", { name: /Gán vai trò/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Vai trò/ }).click();
  await expect(page.getByRole("option", { name: roles[0].name, exact: true })).toBeVisible();
  const pickerFirstPage = pageReads.at(-1)!;
  for (let number = 2; number <= Math.ceil(roles.length / pickerFirstPage.size); number += 1) {
    await page.getByRole("button", { name: "Xem thêm", exact: true }).click();
    await expect.poll(() => pageReads.at(-1)?.page).toBe(number);
  }
  await page.getByRole("option", { name: last.name, exact: true }).click();
  await dialog.getByRole("button", { name: last.name, exact: true }).click();
  const search = page.getByRole("combobox", { name: "Tìm lựa chọn" });
  try {
    await search.fill(roles[1].name);
    await expect.poll(() => oldSearchRequested).toBe(true);
    await search.fill(roles[2].name);
    await expect(page.getByRole("option", { name: roles[2].name, exact: true })).toBeVisible();
  } finally {
    releaseOldSearch();
  }
  await expect.poll(() => oldSearchSettled).toBe(true);
  await expect(page.getByRole("option", { name: roles[1].name, exact: true })).toHaveCount(0);
  expect(pageReads).toContainEqual(expect.objectContaining({ page: 1, q: roles[2].name }));
  await search.press("Escape");
  await expect(dialog.getByRole("button", { name: last.name, exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: /Xác nhận|Gán vai trò/ }).click();
  await expect(row.getByText(last.name, { exact: true })).toBeVisible();
  const roleRemoval = row.getByRole("button", { name: /Gỡ vai trò/ });
  await roleRemoval.click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(account.username);
  await expect(confirm).toContainText(last.name);
  await confirm.getByRole("button", { name: /Xác nhận|Gỡ vai trò/ }).click();
  await expect(row.getByText(last.name, { exact: true })).toHaveCount(0);
  expect(writes).toEqual([
    `PUT /api/access/users/${account.id}/roles/${last.id}`,
    `DELETE /api/access/users/${account.id}/roles/${last.id}`,
  ]);

  await openApp(page, `/admin/roles?page=${pages}`);
  await page.getByRole("button", { name: last.name, exact: true }).click();
  await page.getByRole("button", { name: "Ngừng sử dụng", exact: true }).click();
  await expect(confirm).toContainText(last.name);
  await confirm.getByRole("button", { name: /Xác nhận|Ngừng sử dụng/ }).click();
  await expect(page.getByRole("button", { name: last.name, exact: true })).toHaveCount(0);
  expect(writes.at(-1)).toBe(`DELETE /api/access/roles/${last.id}`);
});

test("operations T7: the account catechist picker appends a later page and retains the verified choice during search (AC-01, AC-03, TC-01)", async ({ page }) => {
  const account = await stubResetAccountList(page);
  const roster = Array.from({ length: 101 }, (_, index) => ({
    id: `92600000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    dateOfBirth: "1990-01-01",
    saintName: null,
    surnameAndMiddleName: "Fixture",
    givenName: index === 100 ? "Trang Sau" : `Giáo Lý Viên ${index + 1}`,
  }));
  const last = roster[100];
  const reads: { page: number; size: number; q: string | null }[] = [];
  const writes: string[] = [];
  await page.route("**/api/catalog/catechists/paged**", (route) => {
    const url = new URL(route.request().url());
    const number = Number(url.searchParams.get("page") ?? 1);
    const size = Number(url.searchParams.get("pageSize") ?? 25);
    const q = url.searchParams.get("q");
    reads.push({ page: number, size, q });
    const matching = q ? roster.filter(({ givenName }) => givenName.includes(q)) : roster;
    return route.fulfill({
      json: { items: matching.slice((number - 1) * size, number * size), page: number, pageSize: size, totalCount: matching.length },
    });
  });
  await page.route("**/api/access/users**", (route) => {
    const request = route.request();
    if (request.method() === "PUT") {
      writes.push(new URL(request.url()).pathname);
      return route.fulfill({ status: 204 });
    }
    const row = { ...account, catechistId: writes.length ? last.id : null };
    return route.fulfill({ json: { items: [row], page: 1, pageSize: 25, totalCount: 1 } });
  });
  await page.route(`**/api/catalog/catechists/${last.id}`, (route) => route.fulfill({ json: last }));
  await openApp(page, "/admin/accounts");
  const row = page.getByRole("row").filter({ hasText: account.username });
  await row.getByRole("button", { name: /Liên kết GLV/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: /Fixture Giáo Lý Viên 1\b/ })).toBeVisible();
  expect(reads).toHaveLength(1);
  const pages = Math.ceil(roster.length / reads[0].size);
  for (let number = 2; number <= pages; number += 1) {
    await dialog.getByRole("button", { name: "Xem thêm", exact: true }).click();
    await expect.poll(() => reads.at(-1)?.page).toBe(number);
  }
  await dialog.getByRole("button", { name: /Fixture Trang Sau/ }).click();
  await dialog.getByRole("searchbox", { name: /Tìm giáo lý viên/i }).fill("Giáo Lý Viên 2");
  await expect.poll(() => reads.at(-1)).toEqual(expect.objectContaining({ page: 1, q: "Giáo Lý Viên 2" }));
  await dialog.getByRole("button", { name: /Xác nhận liên kết/i }).click();
  await expect(row.getByText("Fixture Trang Sau", { exact: true })).toBeVisible();
  expect(writes).toEqual([`/api/access/users/${account.id}/catechists/${last.id}`]);
});

test("operations T7: protected Administrator and last active administrator preserve access (AC-16, AC-17, TC-08, TC-09)", async ({ page }) => {
  const member = {
    id: "91800000-0000-4000-8000-000000000001",
    username: "fixture-admin",
    roles: [{ id: "91800000-0000-4000-8000-000000000002", name: "Administrator" }],
    catechistId: null,
  };
  const [role] = member.roles;
  const staleRole = { id: role.id, name: "Staff privileges" };
  let showStaleRole = false;
  const writes: string[] = [];
  await page.route("**/api/access/users**", (route) => {
    const request = route.request();
    if (request.method() === "DELETE") {
      writes.push(new URL(request.url()).pathname);
      return route.fulfill({ status: 409, json: { code: "last_active_administrator" } });
    }
    return route.fulfill({ json: { items: [member], page: 1, pageSize: 25, totalCount: 1 } });
  });
  await page.route("**/api/access/roles**", (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "DELETE") {
      writes.push(pathname);
      return route.fulfill({ status: 409, json: { code: "administrator_role_protected" } });
    }
    const visibleRole = showStaleRole ? staleRole : role;
    return route.fulfill({ json: pathname.endsWith(role.id)
      ? { ...visibleRole, permissions: [] }
      : { items: [visibleRole], page: 1, pageSize: 25, totalCount: 1 },
    });
  });
  await openApp(page, "/admin/roles");
  await page.getByRole("button", { name: role.name, exact: true }).click();
  await expect(page.getByRole("button", { name: "Ngừng sử dụng", exact: true }).and(page.locator(":enabled"))).toHaveCount(0);
  showStaleRole = true;
  await openApp(page, "/admin/roles");
  await page.getByRole("button", { name: staleRole.name, exact: true }).click();
  await page.getByRole("button", { name: "Ngừng sử dụng", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(staleRole.name);
  await confirm.getByRole("button", { name: /Xác nhận|Ngừng sử dụng/ }).click();
  await expect(page.getByText(/không thể ngừng sử dụng.*quản trị|vai trò.*được bảo vệ/i)).toBeVisible();
  await expect(page.getByRole("button", { name: staleRole.name, exact: true })).toBeVisible();
  await openApp(page, "/admin/accounts");
  const row = page.getByRole("row").filter({ hasText: member.username });
  await row.getByRole("button", { name: "Ngừng sử dụng", exact: true }).click();
  await expect(confirm).toContainText(member.username);
  await expect(confirm).toContainText(/phiên đăng nhập/i);
  await confirm.getByRole("button", { name: /Xác nhận|Ngừng sử dụng/ }).click();
  await expect(page.getByText(/quản trị viên.*cuối cùng|ít nhất một.*quản trị viên/i)).toBeVisible();
  await expect(row).toContainText(role.name);
  await expect(page).toHaveURL(/\/admin\/accounts$/);
  expect(writes).toEqual([`/api/access/roles/${role.id}`, `/api/access/users/${member.id}`]);
});

test("operations T7: successful account retirement refreshes the list and self retirement ends the session (AC-16, AC-17, TC-08, TC-09)", async ({ page }) => {
  const administrator = {
    id: "91800000-0000-4000-8000-000000000011",
    username: "fixture-admin",
    roles: [{ id: "91800000-0000-4000-8000-000000000012", name: "Administrator" }],
    catechistId: null,
  };
  const staff = {
    id: "91800000-0000-4000-8000-000000000013",
    username: "fixture.staff",
    roles: [],
    catechistId: null,
  };
  const backup = {
    ...administrator,
    id: "91800000-0000-4000-8000-000000000014",
    username: "fixture.backup",
  };
  let active = [administrator, staff, backup];
  const writes: string[] = [];
  const access = await stubAccessApi(page);
  await page.route("**/api/access/users**", (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "DELETE") {
      const target = active.find(({ id }) => pathname === `/api/access/users/${id}`);
      if (!target) return route.fulfill({ status: 404 });
      writes.push(target.id);
      active = active.filter(({ id }) => id !== target.id);
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: { items: active, page: 1, pageSize: 25, totalCount: active.length } });
  });
  await openApp(page, "/admin/accounts");
  expect(access.getActiveSessionId()).toBeTruthy();
  const confirm = page.getByRole("alertdialog");
  for (const target of [staff, administrator]) {
    const row = page.getByRole("row").filter({ hasText: target.username });
    await row.getByRole("button", { name: "Ngừng sử dụng", exact: true }).click();
    await expect(confirm).toContainText(target.username);
    await expect(confirm).toContainText(/phiên đăng nhập/i);
    await confirm.getByRole("button", { name: /Xác nhận|Ngừng sử dụng/ }).click();
    await expect(row).toHaveCount(0);
    if (target === staff) {
      await expect(page).toHaveURL(/\/admin\/accounts$/);
      await expect(page.getByRole("row").filter({ hasText: administrator.username })).toBeVisible();
    }
  }
  await expect(page).toHaveURL(/\/login(\?|$)/);
  await expect.poll(() => access.getActiveSessionId()).toBeNull();
  expect(writes).toEqual([staff.id, administrator.id]);
});

test("operations T7: an access read started before self membership removal cannot restore the removed grant (AC-16–18, TC-09)", async ({ page }) => {
  const user = {
    id: "91900000-0000-4000-8000-000000000001",
    username: "fixture-admin",
    catechistId: null,
  };
  const administrator = { id: "91900000-0000-4000-8000-000000000002", name: "Administrator" };
  const sharedRole = { id: "91900000-0000-4000-8000-000000000003", name: "Classroom reader" };
  const initial = {
    username: user.username, isAdministrator: true,
    permissions: [{ function: "CLASS", action: "VIEW" }, { function: "DIVISION", action: "VIEW" }],
  };
  const afterRemoval = {
    ...initial, isAdministrator: false, permissions: [{ function: "CLASS", action: "VIEW" }],
  };
  let roles = [administrator];
  let assigned = false;
  let removed = false;
  let readBeforeRemove = false;
  let readAfterRemove = false;
  let oldRequest: Request | undefined;
  let oldReplyOutcome: "delivered" | "canceled" | undefined;
  let releaseOldRead!: () => void;
  let releaseFreshRead!: () => void;
  const oldReadGate = new Promise<void>((resolve) => { releaseOldRead = resolve; });
  const freshReadGate = new Promise<void>((resolve) => { releaseFreshRead = resolve; });
  const memberPath = `/api/access/users/${user.id}/roles/`;
  await stubCatalogApi(page);
  await page.route("**/api/access/users**", (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === "PUT" && pathname === memberPath + sharedRole.id) {
      roles = [administrator, sharedRole];
      assigned = true;
      return route.fulfill({ status: 204 });
    }
    if (request.method() === "DELETE" && pathname === memberPath + administrator.id) {
      roles = [sharedRole];
      removed = true;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: {
      items: [
        { ...user, roles },
        { id: "91900000-0000-4000-8000-000000000004", username: "fixture.backup", roles: [administrator], catechistId: null },
      ],
      page: 1, pageSize: 25, totalCount: 2,
    } });
  });
  await page.route((url) => url.pathname === "/api/access/roles", (route) =>
    route.fulfill({ json: { items: [administrator, sharedRole], page: 1, pageSize: 25, totalCount: 2 } }),
  );
  await openApp(page, "/admin/accounts", initial);
  page.on("requestfinished", (request) => {
    if (request === oldRequest) oldReplyOutcome = "delivered";
  });
  page.on("requestfailed", (request) => {
    if (request === oldRequest) oldReplyOutcome = "canceled";
  });
  await page.route("**/api/access/me", async (route) => {
    if (removed) {
      readAfterRemove = true;
      await freshReadGate;
      await route.fulfill({ json: afterRemoval });
      return;
    }
    if (!assigned) return route.fulfill({ json: initial });
    oldRequest = route.request();
    readBeforeRemove = true;
    await oldReadGate;
    if (oldRequest.failure()) return;
    await route.fulfill({ json: initial });
  });

  const row = page.getByRole("row").filter({ hasText: user.username });
  await row.getByRole("button", { name: /Gán vai trò/ }).click();
  const assign = page.getByRole("dialog");
  await assign.getByRole("button", { name: /Vai trò/ }).click();
  await page.getByRole("option", { name: sharedRole.name, exact: true }).click();
  await assign.getByRole("button", { name: /Xác nhận|Gán vai trò/ }).click();
  try {
    await expect.poll(() => readBeforeRemove).toBe(true);
    await expect(row.getByText(sharedRole.name, { exact: true })).toBeVisible();
    await row.getByRole("button", { name: /Gỡ vai trò.*Administrator/i }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText(user.username);
    await expect(confirm).toContainText(administrator.name);
    await expect(confirm).toContainText(/quyền|phiên/i);
    await confirm.getByRole("button", { name: /Xác nhận|Gỡ vai trò/ }).click();
    await expect.poll(() => readAfterRemove).toBe(true);
    await expect(row).toHaveCount(0);
    await expect(page.getByRole("banner").getByRole("button", { name: "Quản trị" })).toHaveCount(0);
    releaseFreshRead();
    await expect(page.getByText("Bạn không có quyền truy cập chức năng này.")).toBeVisible();
  } finally {
    releaseOldRead();
    releaseFreshRead();
  }
  await expect.poll(() => oldReplyOutcome).toMatch(/delivered|canceled/);
  await expect(page.getByRole("banner").getByRole("button", { name: "Quản trị" })).toHaveCount(0);
  const access = await stubAccessApi(page);
  expect(access.getActiveSessionId()).toBeTruthy();
  await page.getByRole("banner").getByRole("button", { name: "Danh mục" }).click();
  await expect(page.getByRole("link", { name: "Lớp học", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ngành", exact: true })).toHaveCount(0);
});

for (const replaceSession of [false, true]) {
  test(`operations T7: a self reset ${replaceSession ? "leaves the replacement session usable" : "ends the originating session"} (AC-17, TC-09)`, async ({ page, baseURL }) => {
    const origin = await routeSecureApp(page, baseURL!);
    const account = await stubResetAccountList(page, "fixture-admin");
    const access = await stubAccessApi(page);
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let writes = 0;
    let resetRequest: Request | undefined;
    let outcome: "delivered" | "canceled" | undefined;
    page.on("requestfinished", (request) => {
      if (request === resetRequest) outcome = "delivered";
    });
    page.on("requestfailed", (request) => {
      if (request === resetRequest) outcome = "canceled";
    });
    await page.route(`**/api/access/users/${account.id}/reset-password`, async (route) => {
      resetRequest = route.request();
      writes += 1;
      if (replaceSession) await held;
      if (resetRequest.failure()) return;
      await route.fulfill({ status: 204 });
    });
    await openApp(page, `${origin}/admin/accounts`);
    const initiatingSessionId = access.getActiveSessionId();
    expect(initiatingSessionId).toBeTruthy();
    const reset = await openResetForm(page, account.username);
    const password = "Synthetic Self Recovery 2026!";
    await reset.password.fill(password);
    await reset.confirmPassword.fill(password);
    await reset.submit.click();
    await confirmResetPassword(page, account.username);
    await expect.poll(() => writes).toBe(1);
    if (!replaceSession) {
      await expect(page).toHaveURL(/\/login(\?|$)/);
      await expect.poll(() => access.getActiveSessionId()).toBeNull();
      await page.unrouteAll({ behavior: "ignoreErrors" });
      return;
    }

    const otherTab = await page.context().newPage();
    try {
      await routeSecureApp(otherTab, baseURL!);
      await stubResetAccountList(otherTab, "fixture-successor");
      await openApp(otherTab, `${origin}/admin/accounts`);
      await otherTab.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
      await otherTab.getByRole("button", { name: "Đăng xuất", exact: true }).click();
      await expect(otherTab).toHaveURL(/\/login(\?|$)/);
      await stubAccessApi(otherTab, { username: "fixture-successor" });
      await submitLoginForm(otherTab, "fixture-successor");
      await expect(otherTab).not.toHaveURL(/\/login(\?|$)/);
      const replacementId = access.getActiveSessionId();
      expect(replacementId).toBeTruthy();
      expect(replacementId).not.toBe(initiatingSessionId);
      release();
      await expect.poll(() => outcome).toMatch(/delivered|canceled/);
      await openApp(otherTab, `${origin}/admin/accounts`);
      await expect(otherTab.getByRole("row").filter({ hasText: "fixture-successor" })).toBeVisible();
      expect(access.getActiveSessionId()).toBe(replacementId);
      expect(writes).toBe(1);
    } finally {
      release();
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await otherTab.unrouteAll({ behavior: "wait" });
      await otherTab.close();
    }
  });
}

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
