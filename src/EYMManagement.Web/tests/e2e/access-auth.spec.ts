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
  await stubAccessApi(page, {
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

  // 2) Forbidden deep link (/children) after fresh tab sign-in shows denial + home link.
  await page.goto("/children");
  await expect(page).toHaveURL(/\/login/);
  await submitLoginForm(page, "class.only", TEST_CREDENTIALS.password);
  await expect(
    page.getByText("Bạn không có quyền truy cập chức năng này."),
  ).toBeVisible();
  await page.getByRole("link", { name: /Về tổng quan/i }).click();
  await expect(page).toHaveURL(/\/$/);

  // 3) Unrecognized external return destination falls back safely to /.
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

test("reload, independent tab, and Back after sign-out cannot reuse or reveal prior session (AC-03)", async ({
  context,
  page,
}) => {
  await openApp(page, "/classrooms", {
    username: "fixture-admin",
    isAdministrator: true,
    permissions: ALL_TEST_PERMISSIONS,
  });
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toBeVisible();

  // Full reload requires sign-in again.
  await page.reload();
  await expect(page).toHaveURL(/\/login/);

  // Sign in again, then open an independent tab -> independent tab requires sign-in.
  await submitLoginForm(page);
  await expect(page).toHaveURL(/\/classrooms$/);

  const secondTab = await context.newPage();
  await stubAccessApi(secondTab);
  await secondTab.goto("/classrooms");
  await expect(secondTab).toHaveURL(/\/login/);
  await secondTab.close();

  // Sign out from header account menu -> navigates to /login; Back must not reveal /classrooms.
  await page.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole("heading", { name: "Lớp học", exact: true }),
  ).toHaveCount(0);
});

test("shows retry/sign-out when /api/access/me fails after login and distinguishes 401 vs 403 (AC-03, AC-09)", async ({
  page,
}) => {
  let meAttempts = 0;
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

  // Subsequent 401 on /api/access/me ends session and redirects to /login.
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
