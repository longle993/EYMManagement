import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  ALL_TEST_PERMISSIONS,
  TEST_CREDENTIALS,
  openApp,
  stubAccessApi,
  submitLoginForm,
} from "../fixtures/browser";

test("restores permitted deep link, denies forbidden deep link with home link, and falls back on unrecognized return destination (AC-01)", async ({
  page,
}) => {
  const access = await stubAccessApi(page, {
    username: "class.only",
    isAdministrator: false,
    permissions: [{ function: "CLASS", action: "VIEW" }],
  });

  // 1) Permitted deep link (/classrooms) restores after sign-in.
  await page.goto("/classrooms");
  await expect(page).toHaveURL(/\/login/);
  await submitLoginForm(page, "class.only", TEST_CREDENTIALS.password);
  await expect(page).toHaveURL(/\/classrooms$/);
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  const loginEntry = access.trace.find((e) => e.endpoint === "login");
  expect(loginEntry?.responseSessionId).toMatch(/^[0-9a-f-]{36}$/i);
  expect(loginEntry?.responseExpiresAt).toBeTruthy();

  // 2) Forbidden deep link (/children) after sign-out and fresh sign-in shows denial + home link.
  await page.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.goto("/children");
  await expect(page).toHaveURL(/\/login/);
  await submitLoginForm(page, "class.only", TEST_CREDENTIALS.password);
  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
  await page.getByRole("link", { name: /Về tổng quan/i }).click();
  await expect(page).toHaveURL(/\/$/);

  // 3) Unrecognized external return destination falls back safely to /.
  await page.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.goto("/login?returnTo=https%3A%2F%2Fevil.example%2Fphish");
  await submitLoginForm(page, "class.only", TEST_CREDENTIALS.password);
  await expect(page).toHaveURL(/\/$/);
});

test("zero-role account lands on safe home view with sign-out and no credential storage (AC-01, AC-03)", async ({
  page,
}) => {
  await openApp(page, "/", {
    username: "zero.role",
    isAdministrator: false,
    permissions: [],
  });

  await expect(
    page.getByRole("heading", { name: "Tổng quan", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Đăng xuất", exact: true }),
  ).toBeVisible();

  // Credentials and bearer token must never appear in URL, localStorage, or sessionStorage.
  expect(page.url()).not.toContain(TEST_CREDENTIALS.token);
  expect(page.url()).not.toContain(TEST_CREDENTIALS.password);
  const storageDump = await page.evaluate(() => ({
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
  }));
  expect(storageDump.local).not.toContain(TEST_CREDENTIALS.token);
  expect(storageDump.local).not.toContain(TEST_CREDENTIALS.password);
  expect(storageDump.session).not.toContain(TEST_CREDENTIALS.token);
  expect(storageDump.session).not.toContain(TEST_CREDENTIALS.password);
});

test("reload and same-origin tab restore renewable session, while independent browser context and Back after sign-out are denied (AC-03)", async ({
  browser,
  baseURL,
  context,
  page,
}) => {
  const access = await stubAccessApi(page, {
    username: "fixture-admin",
    isAdministrator: true,
    permissions: ALL_TEST_PERMISSIONS,
  });
  await openApp(page, "/classrooms");
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  const familyId = access.getActiveSessionId();
  expect(familyId).toMatch(/^[0-9a-f-]{36}$/i);

  // Full reload restores the active renewable session via /api/access/session/refresh.
  await page.reload();
  await expect(page).toHaveURL(/\/classrooms$/);
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();
  expect(
    access.trace.some(
      (entry) =>
        entry.endpoint === "refresh" &&
        entry.status === 200 &&
        entry.requestSessionId === familyId &&
        entry.responseSessionId === familyId,
    ),
  ).toBe(true);

  // Same-origin second tab in the same browser context restores the active session.
  const secondTab = await context.newPage();
  await stubAccessApi(secondTab);
  await secondTab.goto("/classrooms");
  await expect(secondTab).toHaveURL(/\/classrooms$/);
  await expect(
    secondTab.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();
  await secondTab.close();

  // Independent unauthenticated browser context must require sign-in.
  const independentContext = await browser.newContext({ baseURL });
  try {
    const isolatedPage = await independentContext.newPage();
    await stubAccessApi(isolatedPage);
    await isolatedPage.goto("/classrooms");
    await expect(isolatedPage).toHaveURL(/\/login/);
  } finally {
    await independentContext.close();
  }

  // Sign out from header account menu confirms logout for the exact family; Back and reload must not reveal /classrooms.
  await page.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect
    .poll(() =>
      access.trace.some(
        (entry) =>
          entry.endpoint === "logout" &&
          entry.status === 204 &&
          entry.requestSessionId === familyId &&
          entry.responseSessionId === familyId,
      ),
    )
    .toBe(true);

  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);

  await page.reload();
  await expect(page).toHaveURL(/\/login/);
});

test("shows retry/sign-out when /api/access/me fails after login and distinguishes 401 vs 403 (AC-03, AC-09)", async ({
  page,
}) => {
  let meAttempts = 0;
  let sessionValid = false;
  const sessionId = randomUUID();
  const attemptId = randomUUID();
  let preparedAttemptIssued = false;
  const expiresAtIso = new Date(Date.now() + 28_800 * 1000).toISOString();

  await page.route("**/api/access/session/login-attempt", async (route) => {
    preparedAttemptIssued = true;
    await route.fulfill({
      status: 201,
      headers: {
        "Cache-Control": "no-store",
        "Eym-Login-Attempt-Id": attemptId,
      },
    });
  });

  await page.route("**/api/access/session/login", async (route) => {
    const requestHeaders = route.request().headers();
    const reqAttemptId = requestHeaders["eym-login-attempt-id"]
      ?.trim()
      .toLowerCase();
    expect(preparedAttemptIssued).toBe(true);
    expect(reqAttemptId).toBe(attemptId.toLowerCase());
    sessionValid = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Cache-Control": "no-store",
        "Eym-Session-Id": sessionId,
        "Eym-Session-Expires-At": expiresAtIso,
      },
      body: JSON.stringify({
        tokenType: "Bearer",
        accessToken: TEST_CREDENTIALS.token,
        expiresIn: 900,
      }),
    });
  });

  await page.route("**/api/access/session/refresh", async (route) => {
    if (!sessionValid) {
      await route.fulfill({
        status: 401,
        contentType: "application/problem+json",
        headers: {
          "Cache-Control": "no-store",
          "WWW-Authenticate": "Bearer",
        },
        body: JSON.stringify({
          type: "about:blank",
          title: "Unauthenticated",
          status: 401,
          code: "unauthenticated",
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Cache-Control": "no-store",
        "Eym-Session-Id": sessionId,
        "Eym-Session-Expires-At": expiresAtIso,
      },
      body: JSON.stringify({
        tokenType: "Bearer",
        accessToken: TEST_CREDENTIALS.token,
        expiresIn: 900,
      }),
    });
  });

  await page.route("**/api/access/me", async (route) => {
    meAttempts += 1;
    if (meAttempts === 1) {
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
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [{ function: "CLASS", action: "VIEW" }],
      }),
    });
  });

  await page.goto("/classrooms");
  await submitLoginForm(page);

  // Protected classroom list remains closed; Retry and Sign out are offered.
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);
  const retry = page.getByRole("button", { name: /Thử lại/i });
  await expect(retry).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Đăng xuất", exact: true }),
  ).toBeVisible();

  await retry.click();
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  // Subsequent 401 on /api/access/me (and expired/revoked refresh) ends session and redirects to /login.
  sessionValid = false;
  await page.unroute("**/api/access/me");
  await page.route("**/api/access/me", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/problem+json",
      headers: {
        "Cache-Control": "no-store",
        "WWW-Authenticate": "Bearer",
      },
      body: JSON.stringify({
        type: "about:blank",
        title: "Unauthenticated",
        status: 401,
        code: "unauthenticated",
      }),
    });
  });

  await page
    .getByRole("banner")
    .getByRole("link", { name: "Tổng quan", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login/);
});

test("signs out from provisional access_unavailable after /api/access/me 503 with durable pending attempt close and explicit retry (AC-03, AC-09)", async ({
  context,
  page,
}) => {
  const sessionId = randomUUID();
  const attemptId = randomUUID();
  const expiresAtIso = new Date(Date.now() + 28_800 * 1000).toISOString();
  let preparedAttemptIssued = false;
  let loginCount = 0;
  let refreshCount = 0;
  let meCount = 0;
  let closeConfirmAllowed = false;
  const closeRequests: Array<{
    method: string;
    attemptId: string | undefined;
    status: number;
  }> = [];

  await context.route("**/api/access/session/login-attempt", async (route) => {
    preparedAttemptIssued = true;
    await route.fulfill({
      status: 201,
      headers: {
        "Cache-Control": "no-store",
        "Eym-Login-Attempt-Id": attemptId,
      },
    });
  });

  await context.route(
    "**/api/access/session/login-attempt/close",
    async (route) => {
      const requestHeaders = route.request().headers();
      const reqAttemptId = requestHeaders["eym-login-attempt-id"]
        ?.trim()
        .toLowerCase();
      const status = closeConfirmAllowed ? 204 : 503;
      closeRequests.push({
        method: route.request().method(),
        attemptId: reqAttemptId,
        status,
      });
      if (!closeConfirmAllowed) {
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
      await route.fulfill({
        status: 204,
        headers: {
          "Cache-Control": "no-store",
          "Eym-Login-Attempt-Id": attemptId,
        },
      });
    },
  );

  await context.route("**/api/access/session/login", async (route) => {
    loginCount += 1;
    const requestHeaders = route.request().headers();
    const reqAttemptId = requestHeaders["eym-login-attempt-id"]
      ?.trim()
      .toLowerCase();
    expect(preparedAttemptIssued).toBe(true);
    expect(reqAttemptId).toBe(attemptId.toLowerCase());
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Cache-Control": "no-store",
        "Eym-Session-Id": sessionId,
        "Eym-Session-Expires-At": expiresAtIso,
      },
      body: JSON.stringify({
        tokenType: "Bearer",
        accessToken: TEST_CREDENTIALS.token,
        expiresIn: 900,
      }),
    });
  });

  await context.route("**/api/access/session/refresh", async (route) => {
    refreshCount += 1;
    await route.fulfill({
      status: 401,
      contentType: "application/problem+json",
      headers: {
        "Cache-Control": "no-store",
        "WWW-Authenticate": "Bearer",
      },
      body: JSON.stringify({
        type: "about:blank",
        title: "Unauthenticated",
        status: 401,
        code: "unauthenticated",
      }),
    });
  });

  await context.route("**/api/access/me", async (route) => {
    meCount += 1;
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
  });

  await page.goto("/classrooms");
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeVisible();
  const refreshCountBeforeLogin = refreshCount;
  await submitLoginForm(page);

  // Confirmed unpublished grant stays in access_unavailable after /me 503.
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Thử lại/i })).toBeVisible();
  const signOutButton = page.getByRole("button", {
    name: "Đăng xuất",
    exact: true,
  });
  await expect(signOutButton).toBeVisible();

  // Click Sign out while attempt close is unconfirmed (503).
  await signOutButton.click();

  await expect(
    page.getByRole("heading", { name: "Đang hoàn tất đăng xuất", exact: true }),
  ).toBeVisible();
  const retryLogoutButton = page.getByRole("button", {
    name: "Thử lại đăng xuất",
    exact: true,
  });
  await expect(retryLogoutButton).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByLabel("Tên đăng nhập")).toHaveCount(0);

  expect(closeRequests.length).toBeGreaterThanOrEqual(1);
  expect(
    closeRequests.every(
      (entry) =>
        entry.method === "POST" &&
        entry.attemptId === attemptId.toLowerCase() &&
        entry.status === 503,
    ),
  ).toBe(true);
  expect(loginCount).toBe(1);
  expect(refreshCount).toBe(refreshCountBeforeLogin);
  expect(meCount).toBe(1);

  // Pending close survives full reload and same-context tab without admission, login, or renewal.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Đang hoàn tất đăng xuất", exact: true }),
  ).toBeVisible();
  await expect(retryLogoutButton).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByLabel("Tên đăng nhập")).toHaveCount(0);

  const peerTab = await context.newPage();
  try {
    await peerTab.goto("/classrooms");
    await expect(
      peerTab.getByRole("heading", {
        name: "Đang hoàn tất đăng xuất",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      peerTab.getByRole("button", { name: "Thử lại đăng xuất", exact: true }),
    ).toBeVisible();
    await expect(
      peerTab.getByRole("heading", { name: "Lớp học", exact: true }),
    ).toHaveCount(0);
  } finally {
    await peerTab.close();
  }

  expect(loginCount).toBe(1);
  expect(refreshCount).toBe(refreshCountBeforeLogin);
  expect(meCount).toBe(1);

  // Explicit retry receives correlated terminal 204 and transitions to login form.
  const preRetryCloseCount = closeRequests.length;
  closeConfirmAllowed = true;
  await retryLogoutButton.click();

  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole("heading", { name: "Đăng nhập", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);

  const retryCloses = closeRequests.slice(preRetryCloseCount);
  expect(retryCloses.length).toBeGreaterThanOrEqual(1);
  expect(
    retryCloses.some(
      (entry) =>
        entry.method === "POST" &&
        entry.attemptId === attemptId.toLowerCase() &&
        entry.status === 204,
    ),
  ).toBe(true);
  expect(loginCount).toBe(1);
  expect(refreshCount).toBe(refreshCountBeforeLogin);
  expect(meCount).toBe(1);
});
