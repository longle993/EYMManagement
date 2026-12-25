import { expect, type Page } from "@playwright/test";

export interface PermissionPairFixture {
  function: string;
  action: string;
}

export const ALL_TEST_PERMISSIONS: readonly PermissionPairFixture[] = [
  { function: "ACADEMIC_YEAR", action: "VIEW" },
  { function: "ACADEMIC_YEAR", action: "CREATE" },
  { function: "ACADEMIC_YEAR", action: "UPDATE" },
  { function: "ACADEMIC_YEAR", action: "DELETE" },
  { function: "DIVISION", action: "VIEW" },
  { function: "DIVISION", action: "CREATE" },
  { function: "DIVISION", action: "UPDATE" },
  { function: "DIVISION", action: "DELETE" },
  { function: "CLASS", action: "VIEW" },
  { function: "CLASS", action: "CREATE" },
  { function: "CLASS", action: "UPDATE" },
  { function: "CLASS", action: "DELETE" },
  { function: "CLASS", action: "IMPORT" },
  { function: "CLASS", action: "EXPORT" },
  { function: "CHILD", action: "VIEW" },
  { function: "CHILD", action: "CREATE" },
  { function: "CHILD", action: "UPDATE" },
  { function: "CHILD", action: "DELETE" },
  { function: "CHILD", action: "IMPORT" },
  { function: "CHILD", action: "EXPORT" },
  { function: "CATECHIST", action: "VIEW" },
  { function: "CATECHIST", action: "CREATE" },
  { function: "CATECHIST", action: "UPDATE" },
  { function: "CATECHIST", action: "DELETE" },
  { function: "CATECHIST", action: "IMPORT" },
  { function: "CATECHIST", action: "EXPORT" },
  { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
  { function: "CATECHIST_ASSIGNMENT", action: "CREATE" },
  { function: "CATECHIST_ASSIGNMENT", action: "DELETE" },
  { function: "LESSON_SCHEDULE", action: "VIEW" },
  { function: "LESSON_SCHEDULE", action: "CREATE" },
  { function: "LESSON_SCHEDULE", action: "UPDATE" },
  { function: "LESSON_SCHEDULE", action: "CANCEL" },
];

export const TEST_CREDENTIALS = {
  username: "fixture-admin",
  password: "FixturePassword2026!",
  token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0In0.fixture",
};

export interface StubAccessOptions {
  username?: string;
  isAdministrator?: boolean;
  permissions?: readonly PermissionPairFixture[];
  expiresIn?: number;
  token?: string;
}

const stubbedPages = new WeakSet<Page>();

export async function stubAccessApi(
  page: Page,
  options: StubAccessOptions = {},
) {
  const username = options.username ?? TEST_CREDENTIALS.username;
  const isAdministrator = options.isAdministrator ?? true;
  const permissions = options.permissions ?? ALL_TEST_PERMISSIONS;
  const expiresIn = options.expiresIn ?? 900;
  const token = options.token ?? TEST_CREDENTIALS.token;

  await page.route("**/api/access/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({
        tokenType: "Bearer",
        accessToken: token,
        expiresIn,
      }),
    });
  });

  await page.route("**/api/access/me", async (route) => {
    const auth = route.request().headers()["authorization"];
    if (auth !== `Bearer ${token}`) {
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
      headers: { "Cache-Control": "no-store" },
      body: JSON.stringify({
        username,
        isAdministrator,
        permissions,
      }),
    });
  });

  stubbedPages.add(page);
}

export async function submitLoginForm(
  page: Page,
  username = TEST_CREDENTIALS.username,
  password = TEST_CREDENTIALS.password,
) {
  await expect(
    page.getByRole("heading", { name: "Đăng nhập", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Tên đăng nhập").fill(username);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

export async function openApp(
  page: Page,
  path: string,
  options?: StubAccessOptions & { skipAutoLogin?: boolean },
) {
  if (!stubbedPages.has(page) || options) {
    await stubAccessApi(page, options);
  }

  const response = await page.goto(path);
  expect(
    response?.status(),
    `The Vite app must serve the SPA document at ${path}`,
  ).toBe(200);

  if (options?.skipAutoLogin) {
    return;
  }

  // Wait for SPA router to either settle at login (new tab/reload) or stay on an already-authenticated route.
  await page.waitForLoadState("networkidle");
  if (new URL(page.url()).pathname === "/login") {
    await submitLoginForm(
      page,
      options?.username ?? TEST_CREDENTIALS.username,
      TEST_CREDENTIALS.password,
    );
    await expect(page).not.toHaveURL(/\/login(\?|$)/);
  }
}

export async function reloadApp(
  page: Page,
  username = TEST_CREDENTIALS.username,
  password = TEST_CREDENTIALS.password,
) {
  const beforeUrl = new URL(page.url());
  const expectedPathAndSearch = `${beforeUrl.pathname}${beforeUrl.search}`;

  await page.reload();
  await expect(page).toHaveURL(/\/login/);
  await submitLoginForm(page, username, password);
  await expect
    .poll(() => {
      const current = new URL(page.url());
      return `${current.pathname}${current.search}`;
    })
    .toBe(expectedPathAndSearch);
}

export function observeBrowser(page: Page) {
  const failures: string[] = [];
  const unexpectedRequests: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/access/")) {
      return;
    }
    if (
      url.pathname.startsWith("/api/") ||
      ["fetch", "xhr"].includes(request.resourceType())
    ) {
      unexpectedRequests.push(url.pathname);
    }
  });
  return () => {
    expect(failures).toEqual([]);
    expect(unexpectedRequests).toEqual([]);
  };
}

export { labels } from "./children";
