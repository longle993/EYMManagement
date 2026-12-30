import { createHash, randomUUID } from "node:crypto";
import { expect, type BrowserContext, type Page, type Request } from "@playwright/test";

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
  familyTtlSeconds?: number;
  token?: string;
  resetSession?: boolean;
  now?: () => number;
}

export interface SessionTraceEntry {
  endpoint: "login" | "refresh" | "logout" | "me" | "login-attempt" | "login-attempt-close";
  status: number;
  requestSessionId?: string;
  responseSessionId?: string;
  responseExpiresAt?: string;
  requestAttemptId?: string;
  responseAttemptId?: string;
}

export interface StubAccessController {
  readonly trace: readonly SessionTraceEntry[];
  getActiveSessionId(): string | null;
  getActiveToken(): string | null;
  setPermissions(permissions: readonly PermissionPairFixture[]): void;
  invalidateSession(): void;
}

interface ContextSessionState {
  username: string;
  isAdministrator: boolean;
  permissions: readonly PermissionPairFixture[];
  expiresIn: number;
  familyTtlSeconds: number;
  baseToken: string;
  now: () => number;
  activeSessionId: string | null;
  activeToken: string | null;
  activeExpiresAtIso: string | null;
  hasAuthenticated: boolean;
  refreshCount: number;
  attempts: Map<
    string,
    { status: "pending" | "issued" | "closed"; issuedSessionId: string | null }
  >;
  trace: SessionTraceEntry[];
}

interface ExpectedInitialRefreshProbe {
  url: string;
  origin: string;
  pathname: string;
  status: 401;
  expectedConsoleText: string;
  responseObserved: boolean;
  consoleMatched: boolean;
  matchedWithoutLocation: boolean;
}

interface TrustedFixtureHttpError {
  method: string;
  url: string;
  origin: string;
  pathname: string;
  status: number;
  expectedConsoleText: string;
  responseObserved: boolean;
  consoleMatched: boolean;
}

export interface ExpectedHttpErrorSpec {
  method: string;
  pathname: string;
  status: number;
  count: number;
}

const EXPECTED_INITIAL_REFRESH_CONSOLE_ERROR =
  "Failed to load resource: the server responded with a status of 401 (Unauthorized)";

const HTTP_STATUS_CONSOLE_TEXT: Readonly<Record<number, string>> = {
  401: EXPECTED_INITIAL_REFRESH_CONSOLE_ERROR,
  403: "Failed to load resource: the server responded with a status of 403 (Forbidden)",
  404: "Failed to load resource: the server responded with a status of 404 (Not Found)",
  409: "Failed to load resource: the server responded with a status of 409 (Conflict)",
  503: "Failed to load resource: the server responded with a status of 503 (Service Unavailable)",
};

const contextSessions = new WeakMap<BrowserContext, ContextSessionState>();
const stubbedPages = new WeakSet<Page>();
const initialRefreshProbes = new WeakMap<Page, ExpectedInitialRefreshProbe>();
const fixtureHttpErrors = new WeakMap<Page, TrustedFixtureHttpError[]>();

function recordTrustedFixtureHttpError(
  page: Page,
  method: string,
  requestUrl: URL,
  status: number,
) {
  const expectedConsoleText = HTTP_STATUS_CONSOLE_TEXT[status];
  if (!expectedConsoleText) {
    return;
  }
  let pageOrigin: string | null = null;
  try {
    pageOrigin = new URL(page.url()).origin;
  } catch {
    pageOrigin = null;
  }
  if (pageOrigin === null || requestUrl.origin !== pageOrigin) {
    return;
  }
  const list = fixtureHttpErrors.get(page) ?? [];
  list.push({
    method: method.toUpperCase(),
    url: requestUrl.href,
    origin: requestUrl.origin,
    pathname: requestUrl.pathname,
    status,
    expectedConsoleText,
    responseObserved: false,
    consoleMatched: false,
  });
  fixtureHttpErrors.set(page, list);
}

function getOrCreateContextSession(
  context: BrowserContext,
  options: StubAccessOptions = {},
): ContextSessionState {
  let state = contextSessions.get(context);
  if (!state) {
    state = {
      username: options.username ?? TEST_CREDENTIALS.username,
      isAdministrator: options.isAdministrator ?? true,
      permissions: options.permissions ?? ALL_TEST_PERMISSIONS,
      expiresIn: options.expiresIn ?? 900,
      familyTtlSeconds: options.familyTtlSeconds ?? 28_800,
      baseToken: options.token ?? TEST_CREDENTIALS.token,
      now: options.now ?? Date.now,
      activeSessionId: null,
      activeToken: null,
      activeExpiresAtIso: null,
      hasAuthenticated: false,
      refreshCount: 0,
      attempts: new Map(),
      trace: [],
    };
    contextSessions.set(context, state);
    return state;
  }

  if (options.username !== undefined) state.username = options.username;
  if (options.isAdministrator !== undefined) {
    state.isAdministrator = options.isAdministrator;
  }
  if (options.permissions !== undefined) state.permissions = options.permissions;
  if (options.expiresIn !== undefined) state.expiresIn = options.expiresIn;
  if (options.familyTtlSeconds !== undefined) {
    state.familyTtlSeconds = options.familyTtlSeconds;
  }
  if (options.token !== undefined) state.baseToken = options.token;
  if (options.now !== undefined) state.now = options.now;
  if (options.resetSession) {
    state.activeSessionId = null;
    state.activeToken = null;
    state.activeExpiresAtIso = null;
  }
  return state;
}

export async function stubAccessApi(
  page: Page,
  options: StubAccessOptions = {},
): Promise<StubAccessController> {
  const state = getOrCreateContextSession(page.context(), options);

  if (!stubbedPages.has(page)) {
    await page.route("**/api/access/session/login-attempt", async (route) => {
      if (route.request().method().toUpperCase() !== "POST") {
        await route.fulfill({
          status: 405,
          headers: { "Cache-Control": "no-store" },
        });
        return;
      }
      const attemptId = randomUUID();
      state.attempts.set(attemptId.toLowerCase(), {
        status: "pending",
        issuedSessionId: null,
      });
      state.trace.push({
        endpoint: "login-attempt",
        status: 201,
        responseAttemptId: attemptId,
      });
      await route.fulfill({
        status: 201,
        headers: {
          "Cache-Control": "no-store",
          "Eym-Login-Attempt-Id": attemptId,
        },
      });
    });

    await page.route(
      "**/api/access/session/login-attempt/close",
      async (route) => {
        if (route.request().method().toUpperCase() !== "POST") {
          await route.fulfill({
            status: 405,
            headers: { "Cache-Control": "no-store" },
          });
          return;
        }
        const reqAttemptId =
          route.request().headers()["eym-login-attempt-id"]?.trim().toLowerCase() ||
          undefined;
        if (!reqAttemptId) {
          await route.fulfill({
            status: 400,
            headers: { "Cache-Control": "no-store" },
          });
          return;
        }
        const entry = state.attempts.get(reqAttemptId);
        if (entry) {
          if (
            entry.issuedSessionId &&
            state.activeSessionId?.toLowerCase() ===
              entry.issuedSessionId.toLowerCase()
          ) {
            state.activeSessionId = null;
            state.activeToken = null;
            state.activeExpiresAtIso = null;
          }
          entry.status = "closed";
        }
        state.trace.push({
          endpoint: "login-attempt-close",
          status: 204,
          requestAttemptId: reqAttemptId,
          responseAttemptId: reqAttemptId,
        });
        await route.fulfill({
          status: 204,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": reqAttemptId,
          },
        });
      },
    );

    await page.route("**/api/access/session/login", async (route) => {
      const reqAttemptId =
        route.request().headers()["eym-login-attempt-id"]?.trim().toLowerCase() ||
        undefined;
      if (reqAttemptId) {
        const entry = state.attempts.get(reqAttemptId);
        if (!entry || entry.status !== "pending") {
          state.trace.push({
            endpoint: "login",
            status: 401,
            requestAttemptId: reqAttemptId,
          });
          await route.fulfill({
            status: 401,
            contentType: "application/problem+json",
            headers: { "Cache-Control": "no-store" },
            body: JSON.stringify({
              type: "about:blank",
              title: "Unauthorized",
              status: 401,
              code: "invalid_credentials",
            }),
          });
          return;
        }
      }

      const sessionId = randomUUID();
      const expiresAtIso = new Date(
        state.now() + state.familyTtlSeconds * 1000,
      ).toISOString();
      state.activeSessionId = sessionId;
      state.activeToken = state.baseToken;
      state.activeExpiresAtIso = expiresAtIso;
      state.hasAuthenticated = true;
      state.refreshCount = 0;

      if (reqAttemptId) {
        const entry = state.attempts.get(reqAttemptId)!;
        entry.status = "issued";
        entry.issuedSessionId = sessionId;
      }

      state.trace.push({
        endpoint: "login",
        status: 200,
        requestAttemptId: reqAttemptId,
        responseSessionId: sessionId,
        responseExpiresAt: expiresAtIso,
      });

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
          accessToken: state.activeToken,
          expiresIn: state.expiresIn,
        }),
      });
    });

    await page.route("**/api/access/session/refresh", async (route) => {
      const reqSessionId =
        route.request().headers()["eym-session-id"]?.trim().toLowerCase() ||
        undefined;

      const isExpired =
        state.activeExpiresAtIso !== null &&
        state.now() >= Date.parse(state.activeExpiresAtIso);

      const sessionMatches =
        state.activeSessionId !== null &&
        !isExpired &&
        (!reqSessionId || reqSessionId === state.activeSessionId.toLowerCase());

      if (!sessionMatches) {
        const requestUrl = new URL(route.request().url());
        let pageOrigin: string | null = null;
        try {
          pageOrigin = new URL(page.url()).origin;
        } catch {
          pageOrigin = null;
        }
        const isDeliberateInitialMissingSessionProbe =
          route.request().method().toUpperCase() === "POST" &&
          requestUrl.pathname === "/api/access/session/refresh" &&
          pageOrigin !== null &&
          requestUrl.origin === pageOrigin &&
          !state.hasAuthenticated &&
          state.activeSessionId === null &&
          !reqSessionId &&
          !initialRefreshProbes.has(page);

        if (isDeliberateInitialMissingSessionProbe) {
          initialRefreshProbes.set(page, {
            url: requestUrl.href,
            origin: requestUrl.origin,
            pathname: requestUrl.pathname,
            status: 401,
            expectedConsoleText: EXPECTED_INITIAL_REFRESH_CONSOLE_ERROR,
            responseObserved: false,
            consoleMatched: false,
            matchedWithoutLocation: false,
          });
        }

        state.trace.push({
          endpoint: "refresh",
          status: 401,
          requestSessionId: reqSessionId,
        });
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

      state.refreshCount += 1;
      const rotatedToken = `${state.baseToken}.r${state.refreshCount}`;
      state.activeToken = rotatedToken;
      const sessionId = state.activeSessionId!;
      const expiresAtIso = state.activeExpiresAtIso!;

      state.trace.push({
        endpoint: "refresh",
        status: 200,
        requestSessionId: reqSessionId,
        responseSessionId: sessionId,
        responseExpiresAt: expiresAtIso,
      });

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
          accessToken: rotatedToken,
          expiresIn: state.expiresIn,
        }),
      });
    });

    await page.route("**/api/access/session/logout", async (route) => {
      const reqSessionId =
        route.request().headers()["eym-session-id"]?.trim().toLowerCase() ||
        undefined;
      const confirmedId = reqSessionId ?? state.activeSessionId ?? undefined;

      state.activeSessionId = null;
      state.activeToken = null;
      state.activeExpiresAtIso = null;

      state.trace.push({
        endpoint: "logout",
        status: 204,
        requestSessionId: reqSessionId,
        responseSessionId: confirmedId,
      });

      await route.fulfill({
        status: 204,
        headers: {
          "Cache-Control": "no-store",
          ...(confirmedId ? { "Eym-Session-Id": confirmedId } : {}),
        },
      });
    });

    await page.route("**/api/access/me", async (route) => {
      const auth = route.request().headers()["authorization"];
      if (!state.activeToken || auth !== `Bearer ${state.activeToken}`) {
        state.trace.push({ endpoint: "me", status: 401 });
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

      state.trace.push({ endpoint: "me", status: 200 });
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "Cache-Control": "no-store" },
        body: JSON.stringify({
          username: state.username,
          isAdministrator: state.isAdministrator,
          permissions: state.permissions,
        }),
      });
    });

    stubbedPages.add(page);
  }

  return {
    get trace() {
      return state.trace;
    },
    getActiveSessionId: () => state.activeSessionId,
    getActiveToken: () => state.activeToken,
    setPermissions: (permissions) => {
      state.permissions = permissions;
    },
    invalidateSession: () => {
      state.activeSessionId = null;
      state.activeToken = null;
      state.activeExpiresAtIso = null;
    },
  };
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
  const controller = await stubAccessApi(page, options);

  const response = await page.goto(path);
  expect(
    response?.status(),
    `The Vite app must serve the SPA document at ${path}`,
  ).toBe(200);

  if (options?.skipAutoLogin) {
    return;
  }

  if (!controller.getActiveSessionId()) {
    await expect(page).toHaveURL(/\/login(\?|$)/, { timeout: 15_000 });
    await submitLoginForm(
      page,
      options?.username ?? TEST_CREDENTIALS.username,
      TEST_CREDENTIALS.password,
    );
    await expect(page).not.toHaveURL(/\/login(\?|$)/);
  } else {
    await expect(page).not.toHaveURL(/\/login(\?|$)/);
  }
  await expect(page.locator("main h1").first()).toBeVisible();
}

export async function routeSecureApp(page: Page, viteOrigin: string) {
  const origin = "https://eym-operations.localhost";
  await page.route(`${origin}/**`, async (route) => {
    const { pathname, search } = new URL(route.request().url());
    if (pathname.startsWith("/api/")) {
      await route.fulfill({ status: 501, json: { code: "fixture_route_missing" } });
      return;
    }
    const response = await page.request.get(`${viteOrigin}${pathname}${search}`);
    try {
      await route.fulfill({ response });
    } finally {
      await response.dispose();
    }
  });
  return origin;
}

export async function stubResetAccountList(page: Page, username = "fixture.reset.target") {
  const account = {
    id: "91600000-0000-4000-8000-000000000001",
    username,
    roles: [],
    catechistId: null,
  };
  await page.route((url) => url.pathname === "/api/access/users", (route) =>
    route.fulfill({ json: { items: [account], page: 1, pageSize: 25, totalCount: 1 } }),
  );
  return account;
}

export async function openResetForm(page: Page, username: string) {
  const row = page.getByRole("row").filter({ hasText: username });
  await expect(row).toBeVisible();
  const action = row.getByRole("button", { name: /Đặt lại mật khẩu/ });
  await expect(action).toBeVisible();
  await action.click();
  const form = page.getByRole("dialog");
  return {
    form,
    password: form.getByLabel(/Mật khẩu mới/, { exact: true }),
    confirmPassword: form.getByLabel(/^(Xác nhận|Nhập lại) mật khẩu/),
    submit: form.getByRole("button", { name: /Lưu|Đặt lại mật khẩu|Tiếp tục/ }),
  };
}

export async function confirmResetPassword(page: Page, username: string) {
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(username);
  await expect(confirm).toContainText(/phiên đăng nhập/i);
  await confirm.getByRole("button", { name: /Xác nhận|Đặt lại mật khẩu/ }).click();
}

export interface LiveAcademicYearDto {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface LiveDivisionDto {
  id: string;
  name: string;
}

export interface LiveChildDto {
  id: string;
  saintName: string | null;
  surnameAndMiddleName: string;
  givenName: string;
  dateOfBirth: string;
  parentPhone: string | null;
}

export interface LiveCatechistDto {
  id: string;
  saintName: string | null;
  surnameAndMiddleName: string;
  givenName: string;
  dateOfBirth: string;
}

export interface LiveClassroomDto {
  id: string;
  academicYearId: string;
  classCode: string;
  name: string;
  divisionId: string;
}

export interface LiveCatechistAssignmentDto {
  academicYearId: string;
  classroomId: string;
  catechistId: string;
}

export interface CatalogTraceEntry {
  method: string;
  pathname: string;
  search: string;
  status: number;
  body?: unknown;
  yearScopeHeader?: string;
}

export type YearScopeHeaderOverrideFn = (req: {
  method: string;
  pathname: string;
  search: string;
  computedMarker: string;
}) => string | null | undefined;

export type CatalogBeforeRespondFn = (req: {
  request: Request;
  method: string;
  pathname: string;
  search: string;
}) =>
  | Promise<{ status: number; body?: unknown } | void>
  | { status: number; body?: unknown }
  | void;

export interface StubCatalogOptions {
  inUseCatechistIds?: readonly string[];
  inUseClassroomIds?: readonly string[];
  inUseAcademicYearIds?: readonly string[];
  inUseDivisionIds?: readonly string[];
  denyAcademicYearLookup?: boolean;
  denyDivisionLookup?: boolean;
  currentAcademicYearId?: string | null;
  yearScopeHeaderOverride?: YearScopeHeaderOverrideFn;
  beforeRespond?: CatalogBeforeRespondFn;
}

export interface StubCatalogController {
  readonly academicYears: LiveAcademicYearDto[];
  readonly divisions: LiveDivisionDto[];
  readonly children: LiveChildDto[];
  readonly catechists: LiveCatechistDto[];
  readonly classrooms: LiveClassroomDto[];
  readonly assignments: LiveCatechistAssignmentDto[];
  readonly trace: CatalogTraceEntry[];
  readonly inUseCatechistIds: Set<string>;
  readonly inUseClassroomIds: Set<string>;
  readonly inUseAcademicYearIds: Set<string>;
  readonly inUseDivisionIds: Set<string>;
  getCurrentAcademicYearId(): string | null;
  setCurrentAcademicYearId(id: string | null): void;
  computeYearScopeMarker(academicYearId: string): string;
  setYearScopeHeaderOverride(fn: YearScopeHeaderOverrideFn | undefined): void;
  setBeforeRespond(fn: CatalogBeforeRespondFn | undefined): void;
}

const LIVE_ACADEMIC_YEARS: readonly LiveAcademicYearDto[] = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    name: "2025–2026",
    startDate: "2025-09-01",
    endDate: "2026-06-30",
    isCurrent: false,
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    name: "2026–2027",
    startDate: "2026-09-01",
    endDate: "2027-06-30",
    isCurrent: true,
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    name: "2027–2028",
    startDate: "2027-09-01",
    endDate: "2028-06-30",
    isCurrent: false,
  },
  {
    id: "10000000-0000-4000-8000-000000000004",
    name: "2028–2029",
    startDate: "2028-09-01",
    endDate: "2029-06-30",
    isCurrent: false,
  },
];

export function computeCurrentYearScopeMarker(academicYearId: string): string {
  const hash = createHash("sha256")
    .update(academicYearId.toLowerCase(), "utf8")
    .digest("hex");
  return `current-${hash}`;
}

const LIVE_DIVISIONS: readonly LiveDivisionDto[] = [
  { id: "20000000-0000-4000-8000-000000000001", name: "Chiên con" },
  { id: "20000000-0000-4000-8000-000000000002", name: "Ấu nhi" },
  { id: "20000000-0000-4000-8000-000000000003", name: "Thiếu nhi" },
  { id: "20000000-0000-4000-8000-000000000004", name: "Nghĩa sĩ" },
  { id: "20000000-0000-4000-8000-000000000005", name: "Hiệp sĩ" },
];

function makeUuid(prefix: string, index: number): string {
  return `${prefix}-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function foldVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

function createInitialChildren(): LiveChildDto[] {
  const saints = ["Giuse", "Maria", "Phêrô", "Têrêsa", null];
  const surnames = ["Nguyễn Văn", "Trần Thị", "Lê Hoàng", "Phạm Minh", "Vũ Gia"];
  const givens = ["An", "Bình", "Châu", "Dũng", "Hà", "Khanh", "Linh", "Minh", "Ngọc", "Phúc"];
  return Array.from({ length: 100 }, (_, i) => {
    const idx = i + 1;
    const year = 2010 + (i % 10);
    const month = String((i % 12) + 1).padStart(2, "0");
    const day = String((i % 27) + 1).padStart(2, "0");
    return {
      id: makeUuid("30000000", idx),
      saintName: saints[i % saints.length],
      surnameAndMiddleName: surnames[i % surnames.length],
      givenName: `${givens[i % givens.length]} ${String(idx).padStart(2, "0")}`,
      dateOfBirth: `${year}-${month}-${day}`,
      parentPhone: i % 4 === 0 ? null : `0901${String(100000 + idx).slice(-6)}`,
    };
  });
}

function createInitialCatechists(): LiveCatechistDto[] {
  const saints = ["Giuse", "Maria", "Gioan", "Anna", null];
  const surnames = ["Nguyễn Văn", "Trần Thị", "Lê Minh", "Bùi Thu"];
  const givens = ["An", "Bình", "Chi", "Lan", "Huy", "Mai", "Nam", "Thảo"];
  return Array.from({ length: 32 }, (_, i) => {
    const idx = i + 1;
    const year = 1992 + (i % 12);
    const month = String((i % 12) + 1).padStart(2, "0");
    const day = String((i % 27) + 1).padStart(2, "0");
    if (idx === 8) {
      return {
        id: makeUuid("40000000", idx),
        saintName: "Gioan",
        surnameAndMiddleName: "Bùi Thu",
        givenName: "Lan 01",
        dateOfBirth: "1998-05-14",
      };
    }
    return {
      id: makeUuid("40000000", idx),
      saintName: saints[i % saints.length],
      surnameAndMiddleName: surnames[i % surnames.length],
      givenName: `${givens[i % givens.length]} ${String(idx).padStart(2, "0")}`,
      dateOfBirth: `${year}-${month}-${day}`,
    };
  });
}

function createInitialClassrooms(): LiveClassroomDto[] {
  const prefixes = [
    { code: "CC", name: "Chiên con", divIndex: 0 },
    { code: "AN", name: "Ấu nhi", divIndex: 1 },
    { code: "TN", name: "Thiếu nhi", divIndex: 2 },
    { code: "NS", name: "Nghĩa sĩ", divIndex: 3 },
    { code: "HS", name: "Hiệp sĩ", divIndex: 4 },
  ];
  const items: LiveClassroomDto[] = [];
  let seq = 1;
  // 2026-2027: 2 classrooms per division (10 total) including TN-01, TN-02, HS-01, HS-02
  for (const p of prefixes) {
    for (let n = 1; n <= 2; n++) {
      items.push({
        id: makeUuid("50000000", seq++),
        academicYearId: LIVE_ACADEMIC_YEARS[1].id,
        classCode: `${p.code}-${String(n).padStart(2, "0")}`,
        name: `${p.name} ${n}`,
        divisionId: LIVE_DIVISIONS[p.divIndex].id,
      });
    }
  }
  // 2025-2026: 12 classrooms
  for (let i = 0; i < 12; i++) {
    const p = prefixes[i % prefixes.length];
    items.push({
      id: makeUuid("50000000", seq++),
      academicYearId: LIVE_ACADEMIC_YEARS[0].id,
      classCode: `${p.code}-25${String(i + 1).padStart(2, "0")}`,
      name: `${p.name} khóa 25-${i + 1}`,
      divisionId: LIVE_DIVISIONS[p.divIndex].id,
    });
  }
  // 2027-2028: 10 classrooms (total = 32)
  for (let i = 0; i < 10; i++) {
    const p = prefixes[i % prefixes.length];
    items.push({
      id: makeUuid("50000000", seq++),
      academicYearId: LIVE_ACADEMIC_YEARS[2].id,
      classCode: `${p.code}-27${String(i + 1).padStart(2, "0")}`,
      name: `${p.name} khóa 27-${i + 1}`,
      divisionId: LIVE_DIVISIONS[p.divIndex].id,
    });
  }
  return items;
}

function createInitialCatechistAssignments(
  classrooms: readonly LiveClassroomDto[],
  catechists: readonly LiveCatechistDto[],
): LiveCatechistAssignmentDto[] {
  const byCodeAndYear = (yearId: string, code: string) =>
    classrooms.find(
      (c) => c.academicYearId === yearId && c.classCode === code,
    )!;
  const year2025 = LIVE_ACADEMIC_YEARS[0].id;
  const year2026 = LIVE_ACADEMIC_YEARS[1].id;
  const year2027 = LIVE_ACADEMIC_YEARS[2].id;
  const lan01 = catechists.find(
    (c) => c.surnameAndMiddleName === "Bùi Thu" && c.givenName === "Lan 01",
  )!;

  return [
    // 2026-2027 (current year): 7 assignments
    {
      academicYearId: year2026,
      classroomId: byCodeAndYear(year2026, "CC-01").id,
      catechistId: catechists[1].id,
    },
    {
      academicYearId: year2026,
      classroomId: byCodeAndYear(year2026, "AN-01").id,
      catechistId: catechists[0].id,
    },
    {
      academicYearId: year2026,
      classroomId: byCodeAndYear(year2026, "AN-02").id,
      catechistId: catechists[2].id,
    },
    {
      academicYearId: year2026,
      classroomId: byCodeAndYear(year2026, "TN-01").id,
      catechistId: catechists[3].id,
    },
    {
      academicYearId: year2026,
      classroomId: byCodeAndYear(year2026, "TN-02").id,
      catechistId: catechists[4].id,
    },
    {
      academicYearId: year2026,
      classroomId: byCodeAndYear(year2026, "NS-01").id,
      catechistId: catechists[5].id,
    },
    {
      academicYearId: year2026,
      classroomId: byCodeAndYear(year2026, "HS-02").id,
      catechistId: lan01.id,
    },
    // 2025-2026 (historical): 3 assignments
    {
      academicYearId: year2025,
      classroomId: byCodeAndYear(year2025, "CC-2501").id,
      catechistId: catechists[6].id,
    },
    {
      academicYearId: year2025,
      classroomId: byCodeAndYear(year2025, "AN-2502").id,
      catechistId: catechists[8].id,
    },
    {
      academicYearId: year2025,
      classroomId: byCodeAndYear(year2025, "TN-2503").id,
      catechistId: catechists[9].id,
    },
    // 2027-2028 (future): 3 assignments (total = 13)
    {
      academicYearId: year2027,
      classroomId: byCodeAndYear(year2027, "CC-2701").id,
      catechistId: catechists[10].id,
    },
    {
      academicYearId: year2027,
      classroomId: byCodeAndYear(year2027, "AN-2702").id,
      catechistId: catechists[11].id,
    },
    {
      academicYearId: year2027,
      classroomId: byCodeAndYear(year2027, "TN-2703").id,
      catechistId: catechists[12].id,
    },
  ];
}

function isRouteCancellationOrTeardownError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /Route is already handled|Target page, context or browser has been closed|Target closed|Protocol error|aborted|cancelled|canceled|Request was aborted/i.test(
    error.message,
  );
}

interface InternalCatalogState {
  controller: StubCatalogController;
  yearScopeHeaderOverride?: YearScopeHeaderOverrideFn;
  beforeRespond?: CatalogBeforeRespondFn;
}

const contextCatalogs = new WeakMap<BrowserContext, InternalCatalogState>();
const stubbedCatalogPages = new WeakSet<Page>();

export async function stubCatalogApi(
  page: Page,
  options: StubCatalogOptions = {},
): Promise<StubCatalogController> {
  let internal = contextCatalogs.get(page.context());
  if (!internal) {
    const academicYears = LIVE_ACADEMIC_YEARS.map((item) => ({ ...item }));
    const divisions = LIVE_DIVISIONS.map((item) => ({ ...item }));
    const children = createInitialChildren();
    const catechists = createInitialCatechists();
    const classrooms = createInitialClassrooms();
    const assignments = createInitialCatechistAssignments(
      classrooms,
      catechists,
    );
    const trace: CatalogTraceEntry[] = [];
    const inUseCatechistIds = new Set(options.inUseCatechistIds ?? []);
    const inUseClassroomIds = new Set(options.inUseClassroomIds ?? []);
    const inUseAcademicYearIds = new Set(options.inUseAcademicYearIds ?? []);
    const inUseDivisionIds = new Set(options.inUseDivisionIds ?? []);

    const internalState: InternalCatalogState = {
      yearScopeHeaderOverride: options.yearScopeHeaderOverride,
      beforeRespond: options.beforeRespond,
      controller: {
        academicYears,
        divisions,
        children,
        catechists,
        classrooms,
        assignments,
        trace,
        inUseCatechistIds,
        inUseClassroomIds,
        inUseAcademicYearIds,
        inUseDivisionIds,
        getCurrentAcademicYearId: () =>
          academicYears.find((y) => y.isCurrent)?.id ?? null,
        setCurrentAcademicYearId: (id) => {
          for (const year of academicYears) {
            year.isCurrent = id !== null && year.id === id;
          }
        },
        computeYearScopeMarker: (academicYearId) =>
          computeCurrentYearScopeMarker(academicYearId),
        setYearScopeHeaderOverride: (fn) => {
          internalState.yearScopeHeaderOverride = fn;
        },
        setBeforeRespond: (fn) => {
          internalState.beforeRespond = fn;
        },
      },
    };
    internal = internalState;
    if (options.currentAcademicYearId !== undefined) {
      internal.controller.setCurrentAcademicYearId(
        options.currentAcademicYearId,
      );
    }
    contextCatalogs.set(page.context(), internal);
  } else {
    const state = internal.controller;
    if (options.inUseCatechistIds) {
      state.inUseCatechistIds.clear();
      for (const id of options.inUseCatechistIds) {
        state.inUseCatechistIds.add(id);
      }
    }
    if (options.inUseClassroomIds) {
      state.inUseClassroomIds.clear();
      for (const id of options.inUseClassroomIds) {
        state.inUseClassroomIds.add(id);
      }
    }
    if (options.inUseAcademicYearIds) {
      state.inUseAcademicYearIds.clear();
      for (const id of options.inUseAcademicYearIds) {
        state.inUseAcademicYearIds.add(id);
      }
    }
    if (options.inUseDivisionIds) {
      state.inUseDivisionIds.clear();
      for (const id of options.inUseDivisionIds) {
        state.inUseDivisionIds.add(id);
      }
    }
    if (options.currentAcademicYearId !== undefined) {
      state.setCurrentAcademicYearId(options.currentAcademicYearId);
    }
    if (options.yearScopeHeaderOverride !== undefined) {
      internal.yearScopeHeaderOverride = options.yearScopeHeaderOverride;
    }
    if (options.beforeRespond !== undefined) {
      internal.beforeRespond = options.beforeRespond;
    }
  }

  const catalog = internal.controller;
  const catalogInternal = internal;
  const denyAcademicYearLookup = options.denyAcademicYearLookup ?? false;
  const denyDivisionLookup = options.denyDivisionLookup ?? false;

  if (!stubbedCatalogPages.has(page)) {
    const previewTokens = new Map<string, { kind: "children" | "catechists" | "classrooms"; mode: string }>();

    await page.route("**/api/catalog/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const method = req.method().toUpperCase();
      const pathname = url.pathname;

      const json = async (status: number, body: unknown, headers: Record<string, string> = {}) => {
        catalog.trace.push({
          method,
          pathname,
          search: url.search,
          status,
          body: req.method() === "GET" ? undefined : (() => { try { return req.postDataJSON(); } catch { return undefined; } })(),
          yearScopeHeader: headers["EYM-Year-Scope"],
        });
        try {
          await route.fulfill({
            status,
            contentType: status >= 400 ? "application/problem+json" : "application/json",
            headers: { "Cache-Control": "no-store", ...headers },
            body: JSON.stringify(body),
          });
        } catch (error) {
          if (!isRouteCancellationOrTeardownError(error)) {
            throw error;
          }
        }
      };

      const intercepted = await catalogInternal.beforeRespond?.({
        request: req,
        method,
        pathname,
        search: url.search,
      });
      if (intercepted) {
        if (intercepted.status >= 400) {
          recordTrustedFixtureHttpError(page, method, url, intercepted.status);
        }
        await json(
          intercepted.status,
          intercepted.body ?? {
            type: "about:blank",
            title: "Service Unavailable",
            status: intercepted.status,
            code: "service_unavailable",
          },
        );
        return;
      }

      const noContent = async () => {
        catalog.trace.push({ method, pathname, search: url.search, status: 204, body: (() => { try { return req.postDataJSON(); } catch { return undefined; } })() });
        await route.fulfill({ status: 204, headers: { "Cache-Control": "no-store" } });
      };

      type ResolvedYearScope =
        | { kind: "all"; marker: "all" }
        | { kind: "current"; academicYearId: string; marker: string }
        | { kind: "missing-current" };

      const resolveYearScope = (): ResolvedYearScope => {
        const sessionPermissions =
          contextSessions.get(page.context())?.permissions ?? ALL_TEST_PERMISSIONS;
        const hasYearWrite = sessionPermissions.some(
          (p) =>
            p.function === "ACADEMIC_YEAR" &&
            (p.action === "CREATE" ||
              p.action === "UPDATE" ||
              p.action === "DELETE"),
        );
        if (hasYearWrite) {
          return { kind: "all", marker: "all" };
        }
        const currentYear = catalog.academicYears.find((y) => y.isCurrent);
        if (!currentYear) {
          return { kind: "missing-current" };
        }
        return {
          kind: "current",
          academicYearId: currentYear.id,
          marker: computeCurrentYearScopeMarker(currentYear.id),
        };
      };

      const scopeHeadersFor = (computedMarker: string): Record<string, string> => {
        const override = catalogInternal.yearScopeHeaderOverride?.({
          method,
          pathname,
          search: url.search,
          computedMarker,
        });
        if (override === null) {
          return {};
        }
        return { "EYM-Year-Scope": override ?? computedMarker };
      };

      const missingCurrentYear = async () => {
        recordTrustedFixtureHttpError(page, method, url, 404);
        await json(404, {
          type: "about:blank",
          title: "Not Found",
          status: 404,
          code: "current_academic_year_not_selected",
        });
      };

      const missingResource = async () => {
        recordTrustedFixtureHttpError(page, method, url, 404);
        await json(404, { status: 404, code: "resource_not_found" });
      };
      const paginate = <T,>(items: readonly T[]) => {
        const page = Number(url.searchParams.get("page") ?? 1);
        const pageSize = Number(url.searchParams.get("pageSize") ?? 25);
        return { items: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, totalCount: items.length };
      };

      // Academic Years endpoints
      if (method === "GET" && /^\/api\/catalog\/academic-years(?:\/[^/]+)?$/.test(pathname)) {
        if (denyAcademicYearLookup) {
          recordTrustedFixtureHttpError(page, method, url, 403);
          await json(403, { type: "about:blank", title: "Forbidden", status: 403, code: "forbidden" });
          return;
        }
        const suffix = pathname.slice("/api/catalog/academic-years".length);
        if (suffix === "/current") {
          const year = catalog.academicYears.find((item) => item.isCurrent);
          if (year) await json(200, year);
          else await missingCurrentYear();
          return;
        }
        const scope = resolveYearScope();
        if (scope.kind === "missing-current") {
          await missingCurrentYear();
          return;
        }
        const visibleYears =
          scope.kind === "all"
            ? catalog.academicYears
            : catalog.academicYears.filter((y) => y.id === scope.academicYearId);
        if (suffix === "/paged") {
          const sorted = [...visibleYears].sort((a, b) => a.name.localeCompare(b.name, "vi"));
          await json(200, paginate(sorted), scopeHeadersFor(scope.marker));
        } else if (suffix) {
          const item = visibleYears.find(({ id }) => id === suffix.slice(1));
          if (item) await json(200, item);
          else await missingResource();
        } else {
          await json(200, visibleYears, scopeHeadersFor(scope.marker));
        }
        return;
      }

      const personPath = /^\/api\/catalog\/(children|catechists)\/([0-9a-f-]{36})$/i.exec(pathname);
      if (personPath && (method === "GET" || method === "DELETE")) {
        const [, collection, id] = personPath;
        const records = collection === "children" ? catalog.children : catalog.catechists;
        const index = records.findIndex((person) => person.id === id);
        if (index < 0) {
          await missingResource();
        } else if (method === "GET") {
          await json(200, records[index]);
        } else if (collection === "catechists" && (
          catalog.inUseCatechistIds.has(id) || catalog.assignments.some((assignment) => assignment.catechistId === id)
        )) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { status: 409, code: "resource_in_use" });
        } else {
          records.splice(index, 1);
          await noContent();
        }
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/academic-years") {
        const body = req.postDataJSON() as {
          name: string;
          startDate: string;
          endDate: string;
          isCurrent?: boolean | null;
        };
        const trimmedName = body.name.trim();
        if (
          catalog.academicYears.some(
            (y) => y.name.trim().toLowerCase() === trimmedName.toLowerCase(),
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "duplicate_name" });
          return;
        }
        if (
          catalog.academicYears.some(
            (y) => body.startDate <= y.endDate && body.endDate >= y.startDate,
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "overlapping_academic_year" });
          return;
        }
        const shouldBeCurrent = body.isCurrent === true;
        if (shouldBeCurrent) {
          for (const y of catalog.academicYears) {
            y.isCurrent = false;
          }
        }
        const created: LiveAcademicYearDto = {
          id: randomUUID(),
          name: trimmedName,
          startDate: body.startDate,
          endDate: body.endDate,
          isCurrent: shouldBeCurrent,
        };
        catalog.academicYears.push(created);
        await json(201, created);
        return;
      }

      if (method === "PUT" && /^\/api\/catalog\/academic-years\/[^/]+$/.test(pathname)) {
        const id = pathname.split("/").pop()!;
        const idx = catalog.academicYears.findIndex((y) => y.id === id);
        if (idx === -1) {
          recordTrustedFixtureHttpError(page, method, url, 404);
          await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
          return;
        }
        const body = req.postDataJSON() as {
          name: string;
          startDate: string;
          endDate: string;
          isCurrent?: boolean | null;
        };
        const trimmedName = body.name.trim();
        if (
          catalog.academicYears.some(
            (y) => y.id !== id && y.name.trim().toLowerCase() === trimmedName.toLowerCase(),
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "duplicate_name" });
          return;
        }
        if (
          catalog.academicYears.some(
            (y) => y.id !== id && body.startDate <= y.endDate && body.endDate >= y.startDate,
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "overlapping_academic_year" });
          return;
        }
        let nextIsCurrent = catalog.academicYears[idx].isCurrent;
        if (body.isCurrent === true) {
          for (const y of catalog.academicYears) {
            y.isCurrent = false;
          }
          nextIsCurrent = true;
        } else if (body.isCurrent === false) {
          nextIsCurrent = false;
        }
        catalog.academicYears[idx] = {
          id,
          name: trimmedName,
          startDate: body.startDate,
          endDate: body.endDate,
          isCurrent: nextIsCurrent,
        };
        await json(200, catalog.academicYears[idx]);
        return;
      }

      if (method === "DELETE" && /^\/api\/catalog\/academic-years\/[^/]+$/.test(pathname)) {
        const id = pathname.split("/").pop()!;
        const idx = catalog.academicYears.findIndex((y) => y.id === id);
        if (idx === -1) {
          recordTrustedFixtureHttpError(page, method, url, 404);
          await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
          return;
        }
        const inUse =
          catalog.inUseAcademicYearIds.has(id) ||
          catalog.classrooms.some((c) => c.academicYearId === id);
        if (inUse) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "resource_in_use" });
          return;
        }
        catalog.academicYears.splice(idx, 1);
        await noContent();
        return;
      }

      // Divisions endpoints (global catalog)
      if (method === "GET" && /^\/api\/catalog\/divisions(?:\/[^/]+)?$/.test(pathname)) {
        if (denyDivisionLookup) {
          recordTrustedFixtureHttpError(page, method, url, 403);
          await json(403, { type: "about:blank", title: "Forbidden", status: 403, code: "forbidden" });
          return;
        }
        const suffix = pathname.slice("/api/catalog/divisions".length);
        if (suffix === "/paged") {
          const sorted = [...catalog.divisions].sort((a, b) => a.name.localeCompare(b.name, "vi"));
          await json(200, paginate(sorted));
        } else if (suffix) {
          const item = catalog.divisions.find(({ id }) => id === suffix.slice(1));
          if (item) await json(200, item);
          else await missingResource();
        } else {
          await json(200, catalog.divisions);
        }
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/divisions") {
        const body = req.postDataJSON() as { name: string };
        const trimmedName = body.name.trim();
        if (
          catalog.divisions.some(
            (d) => d.name.trim().toLowerCase() === trimmedName.toLowerCase(),
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "duplicate_name" });
          return;
        }
        const created: LiveDivisionDto = {
          id: randomUUID(),
          name: trimmedName,
        };
        catalog.divisions.push(created);
        await json(201, created);
        return;
      }

      if (method === "PUT" && /^\/api\/catalog\/divisions\/[^/]+$/.test(pathname)) {
        const id = pathname.split("/").pop()!;
        const idx = catalog.divisions.findIndex((d) => d.id === id);
        if (idx === -1) {
          recordTrustedFixtureHttpError(page, method, url, 404);
          await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
          return;
        }
        const body = req.postDataJSON() as { name: string };
        const trimmedName = body.name.trim();
        if (
          catalog.divisions.some(
            (d) => d.id !== id && d.name.trim().toLowerCase() === trimmedName.toLowerCase(),
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "duplicate_name" });
          return;
        }
        catalog.divisions[idx] = { id, name: trimmedName };
        await json(200, catalog.divisions[idx]);
        return;
      }

      if (method === "DELETE" && /^\/api\/catalog\/divisions\/[^/]+$/.test(pathname)) {
        const id = pathname.split("/").pop()!;
        const idx = catalog.divisions.findIndex((d) => d.id === id);
        if (idx === -1) {
          recordTrustedFixtureHttpError(page, method, url, 404);
          await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
          return;
        }
        const inUse =
          catalog.inUseDivisionIds.has(id) ||
          catalog.classrooms.some((c) => c.divisionId === id);
        if (inUse) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "resource_in_use" });
          return;
        }
        catalog.divisions.splice(idx, 1);
        await noContent();
        return;
      }

      // Catechist Assignments endpoints
      if (method === "GET" && pathname === "/api/catalog/catechist-assignments") {
        const scope = resolveYearScope();
        if (scope.kind === "missing-current") {
          await missingCurrentYear();
          return;
        }
        const classroomId = url.searchParams.get("classroomId");
        const catechistId = url.searchParams.get("catechistId");
        let list =
          scope.kind === "all"
            ? [...catalog.assignments]
            : catalog.assignments.filter((a) => a.academicYearId === scope.academicYearId);
        if (classroomId) list = list.filter((a) => a.classroomId === classroomId);
        if (catechistId) list = list.filter((a) => a.catechistId === catechistId);
        await json(200, list, scopeHeadersFor(scope.marker));
        return;
      }

      const yearAssignmentsMatch =
        /^\/api\/catalog\/academic-years\/([^/]+)\/catechist-assignments(?:(\/paged)|\/([^/]+)\/([^/]+))?$/.exec(
          pathname,
        );
      if (yearAssignmentsMatch) {
        const yearId = yearAssignmentsMatch[1];
        const isPaged = Boolean(yearAssignmentsMatch[2]);
        const classroomIdParam = yearAssignmentsMatch[3];
        const catechistIdParam = yearAssignmentsMatch[4];

        if (method === "GET" && !classroomIdParam) {
          const scope = resolveYearScope();
          if (scope.kind === "missing-current") {
            await missingCurrentYear();
            return;
          }
          const yearExists = catalog.academicYears.some((y) => y.id === yearId);
          if (
            !yearExists ||
            (scope.kind === "current" && scope.academicYearId !== yearId)
          ) {
            recordTrustedFixtureHttpError(page, method, url, 404);
            await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
            return;
          }
          const classroomId = url.searchParams.get("classroomId");
          const catechistId = url.searchParams.get("catechistId");
          let list = catalog.assignments.filter((a) => a.academicYearId === yearId);
          if (classroomId) list = list.filter((a) => a.classroomId === classroomId);
          if (catechistId) list = list.filter((a) => a.catechistId === catechistId);
          if (isPaged) {
            const codes = new Map(catalog.classrooms.map((item) => [item.id, item.classCode]));
            list.sort((a, b) => (codes.get(a.classroomId) ?? "").localeCompare(codes.get(b.classroomId) ?? ""));
          }
          await json(200, isPaged ? paginate(list) : list, scopeHeadersFor(scope.marker));
          return;
        }

        if (method === "POST" && !classroomIdParam) {
          const body = req.postDataJSON() as {
            classroomId: string;
            catechistId: string;
          };
          const yearExists = catalog.academicYears.some((y) => y.id === yearId);
          const classroom = catalog.classrooms.find(
            (c) => c.id === body.classroomId && c.academicYearId === yearId,
          );
          const catechistExists = catalog.catechists.some(
            (c) => c.id === body.catechistId,
          );
          if (!yearExists || !classroom || !catechistExists) {
            recordTrustedFixtureHttpError(page, method, url, 404);
            await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
            return;
          }
          if (
            catalog.assignments.some(
              (a) =>
                a.academicYearId === yearId &&
                a.classroomId === body.classroomId &&
                a.catechistId === body.catechistId,
            )
          ) {
            recordTrustedFixtureHttpError(page, method, url, 409);
            await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "duplicate_assignment" });
            return;
          }
          catalog.assignments.push({
            academicYearId: yearId,
            classroomId: body.classroomId,
            catechistId: body.catechistId,
          });
          await noContent();
          return;
        }

        if (method === "DELETE" && classroomIdParam && catechistIdParam) {
          const idx = catalog.assignments.findIndex(
            (a) =>
              a.academicYearId === yearId &&
              a.classroomId === classroomIdParam &&
              a.catechistId === catechistIdParam,
          );
          if (idx === -1) {
            recordTrustedFixtureHttpError(page, method, url, 404);
            await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
            return;
          }
          catalog.assignments.splice(idx, 1);
          await noContent();
          return;
        }
      }

      // Children endpoints
      if (method === "GET" && pathname === "/api/catalog/children/paged") {
        const pageNum = Math.max(1, Number(url.searchParams.get("page") ?? 1));
        const pageSize = Math.max(1, Number(url.searchParams.get("pageSize") ?? 25));
        const q = (url.searchParams.get("q") ?? "").trim();
        const bornFrom = url.searchParams.get("bornFrom");
        const bornTo = url.searchParams.get("bornTo");
        const sort = url.searchParams.get("sort") ?? "name-asc";

        let list = [...catalog.children];
        if (q) {
          const needle = foldVietnamese(q);
          list = list.filter((c) => {
            const full = [c.saintName, c.surnameAndMiddleName, c.givenName].filter(Boolean).join(" ");
            return foldVietnamese(full).includes(needle);
          });
        }
        if (bornFrom) list = list.filter((c) => c.dateOfBirth >= bornFrom);
        if (bornTo) list = list.filter((c) => c.dateOfBirth <= bornTo);

        const dir = sort.endsWith("-desc") ? -1 : 1;
        list.sort((a, b) => {
          let cmp = 0;
          if (sort.startsWith("birth-date")) {
            cmp = a.dateOfBirth.localeCompare(b.dateOfBirth);
          } else {
            const nameA = `${a.givenName} ${a.surnameAndMiddleName}`.trim();
            const nameB = `${b.givenName} ${b.surnameAndMiddleName}`.trim();
            cmp = nameA.localeCompare(nameB, "vi");
          }
          return cmp !== 0 ? cmp * dir : a.id.localeCompare(b.id);
        });

        const totalCount = list.length;
        const start = (pageNum - 1) * pageSize;
        await json(200, {
          items: list.slice(start, start + pageSize),
          page: pageNum,
          pageSize,
          totalCount,
        });
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/children") {
        const body = req.postDataJSON() as Omit<LiveChildDto, "id">;
        const created: LiveChildDto = {
          id: randomUUID(),
          saintName: body.saintName ?? null,
          surnameAndMiddleName: body.surnameAndMiddleName,
          givenName: body.givenName,
          dateOfBirth: body.dateOfBirth,
          parentPhone: body.parentPhone ?? null,
        };
        catalog.children.unshift(created);
        await json(201, created);
        return;
      }

      if (method === "PUT" && /^\/api\/catalog\/children\/[^/]+$/.test(pathname)) {
        const id = pathname.split("/").pop()!;
        const body = req.postDataJSON() as Omit<LiveChildDto, "id">;
        const idx = catalog.children.findIndex((c) => c.id === id);
        if (idx === -1) {
          await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
          return;
        }
        catalog.children[idx] = {
          id,
          saintName: body.saintName ?? null,
          surnameAndMiddleName: body.surnameAndMiddleName,
          givenName: body.givenName,
          dateOfBirth: body.dateOfBirth,
          parentPhone: body.parentPhone ?? null,
        };
        await json(200, catalog.children[idx]);
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/children/bulk-delete") {
        const body = req.postDataJSON() as { ids: string[] };
        const idSet = new Set(body.ids ?? []);
        for (const id of idSet) {
          if (!catalog.children.some((c) => c.id === id)) {
            await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
            return;
          }
        }
        for (let i = catalog.children.length - 1; i >= 0; i--) {
          if (idSet.has(catalog.children[i].id)) catalog.children.splice(i, 1);
        }
        await noContent();
        return;
      }

      // Catechists endpoints
      if (method === "GET" && pathname === "/api/catalog/catechists") {
        await json(200, catalog.catechists);
        return;
      }

      if (method === "GET" && pathname === "/api/catalog/catechists/paged") {
        const pageNum = Math.max(1, Number(url.searchParams.get("page") ?? 1));
        const pageSize = Math.max(1, Number(url.searchParams.get("pageSize") ?? 25));
        const q = (url.searchParams.get("q") ?? "").trim();
        const bornFrom = url.searchParams.get("bornFrom");
        const bornTo = url.searchParams.get("bornTo");
        const sort = url.searchParams.get("sort") ?? "given-name-asc";

        let list = [...catalog.catechists];
        if (q) {
          const needle = foldVietnamese(q);
          list = list.filter((c) => {
            const full = [c.saintName, c.surnameAndMiddleName, c.givenName].filter(Boolean).join(" ");
            return foldVietnamese(full).includes(needle);
          });
        }
        if (bornFrom) list = list.filter((c) => c.dateOfBirth >= bornFrom);
        if (bornTo) list = list.filter((c) => c.dateOfBirth <= bornTo);

        const dir = sort.endsWith("-desc") ? -1 : 1;
        list.sort((a, b) => {
          let cmp = 0;
          if (sort.startsWith("birth-date")) {
            cmp = a.dateOfBirth.localeCompare(b.dateOfBirth);
          } else if (sort.startsWith("saint-name")) {
            const sa = a.saintName ?? "\uffff";
            const sb = b.saintName ?? "\uffff";
            cmp = sa.localeCompare(sb, "vi");
          } else if (sort.startsWith("surname")) {
            cmp = a.surnameAndMiddleName.localeCompare(b.surnameAndMiddleName, "vi");
          } else {
            cmp = a.givenName.localeCompare(b.givenName, "vi");
          }
          return cmp !== 0 ? cmp * dir : a.id.localeCompare(b.id);
        });

        const totalCount = list.length;
        const start = (pageNum - 1) * pageSize;
        await json(200, {
          items: list.slice(start, start + pageSize),
          page: pageNum,
          pageSize,
          totalCount,
        });
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/catechists") {
        const body = req.postDataJSON() as Omit<LiveCatechistDto, "id">;
        const created: LiveCatechistDto = {
          id: randomUUID(),
          saintName: body.saintName ?? null,
          surnameAndMiddleName: body.surnameAndMiddleName,
          givenName: body.givenName,
          dateOfBirth: body.dateOfBirth,
        };
        catalog.catechists.unshift(created);
        await json(201, created);
        return;
      }

      if (method === "PUT" && /^\/api\/catalog\/catechists\/[^/]+$/.test(pathname)) {
        const id = pathname.split("/").pop()!;
        const body = req.postDataJSON() as Omit<LiveCatechistDto, "id">;
        const idx = catalog.catechists.findIndex((c) => c.id === id);
        if (idx === -1) {
          await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
          return;
        }
        catalog.catechists[idx] = {
          id,
          saintName: body.saintName ?? null,
          surnameAndMiddleName: body.surnameAndMiddleName,
          givenName: body.givenName,
          dateOfBirth: body.dateOfBirth,
        };
        await json(200, catalog.catechists[idx]);
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/catechists/bulk-delete") {
        const body = req.postDataJSON() as { ids: string[] };
        const idSet = new Set(body.ids ?? []);
        for (const id of idSet) {
          if (!catalog.catechists.some((c) => c.id === id)) {
            await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
            return;
          }
        }
        for (const id of idSet) {
          if (catalog.inUseCatechistIds.has(id)) {
            recordTrustedFixtureHttpError(page, method, url, 409);
            await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "resource_in_use" });
            return;
          }
        }
        for (let i = catalog.catechists.length - 1; i >= 0; i--) {
          if (idSet.has(catalog.catechists[i].id)) catalog.catechists.splice(i, 1);
        }
        await noContent();
        return;
      }

      // Classrooms endpoints
      if (method === "GET" && pathname === "/api/catalog/classrooms") {
        const scope = resolveYearScope();
        if (scope.kind === "missing-current") {
          await missingCurrentYear();
          return;
        }
        const academicYearId = url.searchParams.get("academicYearId");
        const divisionId = url.searchParams.get("divisionId");
        let list: LiveClassroomDto[];
        if (scope.kind === "current") {
          if (academicYearId && academicYearId !== scope.academicYearId) {
            list = [];
          } else {
            list = catalog.classrooms.filter(
              (c) => c.academicYearId === scope.academicYearId,
            );
          }
        } else {
          list = academicYearId
            ? catalog.classrooms.filter((c) => c.academicYearId === academicYearId)
            : [...catalog.classrooms];
        }
        if (divisionId) {
          list = list.filter((c) => c.divisionId === divisionId);
        }
        await json(200, list, scopeHeadersFor(scope.marker));
        return;
      }

      if (method === "GET" && pathname === "/api/catalog/classrooms/paged") {
        const scope = resolveYearScope();
        if (scope.kind === "missing-current") {
          await missingCurrentYear();
          return;
        }
        const pageNum = Math.max(1, Number(url.searchParams.get("page") ?? 1));
        const pageSize = Math.max(1, Number(url.searchParams.get("pageSize") ?? 25));
        const q = (url.searchParams.get("q") ?? "").trim();
        const academicYearId = url.searchParams.get("academicYearId");
        const divisionId = url.searchParams.get("divisionId");
        const sort = url.searchParams.get("sort") ?? "code-asc";

        let list: LiveClassroomDto[];
        if (scope.kind === "current") {
          if (academicYearId && academicYearId !== scope.academicYearId) {
            list = [];
          } else {
            list = catalog.classrooms.filter(
              (c) => c.academicYearId === scope.academicYearId,
            );
          }
        } else {
          list = academicYearId
            ? catalog.classrooms.filter((c) => c.academicYearId === academicYearId)
            : [...catalog.classrooms];
        }
        if (q) {
          const needle = foldVietnamese(q);
          list = list.filter(
            (c) =>
              foldVietnamese(c.classCode).includes(needle) ||
              foldVietnamese(c.name).includes(needle),
          );
        }
        if (divisionId) list = list.filter((c) => c.divisionId === divisionId);

        const yearById = new Map(catalog.academicYears.map((y) => [y.id, y.name]));
        const divById = new Map(catalog.divisions.map((d) => [d.id, d.name]));
        const dir = sort.endsWith("-desc") ? -1 : 1;
        list.sort((a, b) => {
          let cmp = 0;
          if (sort.startsWith("name")) {
            cmp = a.name.localeCompare(b.name, "vi");
          } else if (sort.startsWith("academic-year")) {
            cmp = (yearById.get(a.academicYearId) ?? "").localeCompare(yearById.get(b.academicYearId) ?? "", "vi");
          } else if (sort.startsWith("division")) {
            cmp = (divById.get(a.divisionId) ?? "").localeCompare(divById.get(b.divisionId) ?? "", "vi");
          } else {
            cmp = a.classCode.localeCompare(b.classCode, "vi");
          }
          return cmp !== 0 ? cmp * dir : a.id.localeCompare(b.id);
        });

        const totalCount = list.length;
        const start = (pageNum - 1) * pageSize;
        await json(
          200,
          {
            items: list.slice(start, start + pageSize),
            page: pageNum,
            pageSize,
            totalCount,
          },
          scopeHeadersFor(scope.marker),
        );
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/classrooms") {
        const body = req.postDataJSON() as Omit<LiveClassroomDto, "id">;
        if (
          catalog.classrooms.some(
            (c) =>
              c.academicYearId === body.academicYearId &&
              c.classCode.toLowerCase() === body.classCode.toLowerCase(),
          )
        ) {
          await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "duplicate_class_code" });
          return;
        }
        const created: LiveClassroomDto = {
          id: randomUUID(),
          academicYearId: body.academicYearId,
          classCode: body.classCode,
          name: body.name,
          divisionId: body.divisionId,
        };
        catalog.classrooms.unshift(created);
        await json(201, created);
        return;
      }

      if ((method === "GET" || method === "DELETE") && /^\/api\/catalog\/classrooms\/[^/]+$/.test(pathname)) {
        const grants = contextSessions.get(page.context())?.permissions ?? ALL_TEST_PERMISSIONS;
        const action = method === "GET" ? "VIEW" : "DELETE";
        if (!grants.some((entry) => entry.function === "CLASS" && entry.action === action)) {
          recordTrustedFixtureHttpError(page, method, url, 403);
          await json(403, { status: 403, code: "forbidden" });
          return;
        }
        const scope = resolveYearScope();
        if (scope.kind === "missing-current") {
          await missingCurrentYear();
          return;
        }
        const id = pathname.split("/").pop()!;
        const index = catalog.classrooms.findIndex((room) =>
          room.id === id && (scope.kind === "all" || scope.academicYearId === room.academicYearId));
        if (index < 0) {
          await missingResource();
        } else if (method === "GET") {
          await json(200, catalog.classrooms[index]);
        } else if (catalog.inUseClassroomIds.has(id) || catalog.assignments.some((assignment) => assignment.classroomId === id)) {
          recordTrustedFixtureHttpError(page, method, url, 409);
          await json(409, { status: 409, code: "resource_in_use" });
        } else {
          catalog.classrooms.splice(index, 1);
          await noContent();
        }
        return;
      }

      if (method === "PUT" && /^\/api\/catalog\/classrooms\/[^/]+$/.test(pathname)) {
        const sessionPermissions =
          contextSessions.get(page.context())?.permissions ?? ALL_TEST_PERMISSIONS;
        if (
          !sessionPermissions.some(
            (p) => p.function === "CLASS" && p.action === "UPDATE",
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 403);
          await json(403, { type: "about:blank", title: "Forbidden", status: 403, code: "forbidden" });
          return;
        }
        const id = pathname.split("/").pop()!;
        const body = req.postDataJSON() as { name: string; divisionId: string };
        const idx = catalog.classrooms.findIndex((c) => c.id === id);
        if (idx === -1) {
          await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
          return;
        }
        catalog.classrooms[idx] = {
          ...catalog.classrooms[idx],
          name: body.name,
          divisionId: body.divisionId,
        };
        await json(200, catalog.classrooms[idx]);
        return;
      }

      if (method === "POST" && pathname === "/api/catalog/classrooms/bulk-delete") {
        const sessionPermissions =
          contextSessions.get(page.context())?.permissions ?? ALL_TEST_PERMISSIONS;
        if (
          !sessionPermissions.some(
            (p) => p.function === "CLASS" && p.action === "DELETE",
          )
        ) {
          recordTrustedFixtureHttpError(page, method, url, 403);
          await json(403, { type: "about:blank", title: "Forbidden", status: 403, code: "forbidden" });
          return;
        }
        const body = req.postDataJSON() as { ids: string[] };
        const idSet = new Set(body.ids ?? []);
        for (const id of idSet) {
          if (!catalog.classrooms.some((c) => c.id === id)) {
            await json(404, { type: "about:blank", title: "Not Found", status: 404, code: "resource_not_found" });
            return;
          }
        }
        for (const id of idSet) {
          if (catalog.inUseClassroomIds.has(id)) {
            recordTrustedFixtureHttpError(page, method, url, 409);
            await json(409, { type: "about:blank", title: "Conflict", status: 409, code: "resource_in_use" });
            return;
          }
        }
        for (let i = catalog.classrooms.length - 1; i >= 0; i--) {
          if (idSet.has(catalog.classrooms[i].id)) catalog.classrooms.splice(i, 1);
        }
        await noContent();
        return;
      }

      // Workbook import/export endpoints for all 3 live catalogs
      const importMatch = /^\/api\/catalog\/(children|catechists|classrooms)\/import\/templates(?:\/([^/]+)\/(blank|preview|confirm))?$/.exec(pathname);
      if (importMatch) {
        const kind = importMatch[1] as "children" | "catechists" | "classrooms";
        const action = importMatch[3];
        if (!action && method === "GET") {
          await json(200, {
            items: [
              {
                id: `${kind}-default`,
                label: "Mẫu tiêu chuẩn",
                isDefault: true,
                defaultMode: "create",
                allowedModes: ["create", "upsert"],
                templateRevision: "rev-1",
              },
            ],
          });
          return;
        }
        if (action === "blank" && method === "GET") {
          catalog.trace.push({ method, pathname, search: url.search, status: 200 });
          await route.fulfill({
            status: 200,
            contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers: {
              "Cache-Control": "no-store",
              "Content-Disposition": `attachment; filename="mau-${kind}.xlsx"`,
            },
            body: Buffer.from("PK\x03\x04fixture-blank-xlsx"),
          });
          return;
        }
        if (action === "preview" && method === "POST") {
          const token = `preview-${randomUUID()}`;
          const mode = url.searchParams.get("mode") ?? "create";
          previewTokens.set(token, { kind, mode });
          await json(200, {
            valid: true,
            mode,
            templateRevision: "rev-1",
            previewToken: token,
            expiresAtUtc: new Date(Date.now() + 300_000).toISOString(),
            summary: { creates: 1, updates: 0, skips: 0, errors: 0, countsComplete: true },
            errors: [],
          });
          return;
        }
        if (action === "confirm" && method === "POST") {
          const token = req.headers()["x-import-preview"] ?? "";
          if (!token || !previewTokens.has(token)) {
            await json(409, { type: "about:blank", title: "Preview stale", status: 409, code: "import_preview_stale" });
            return;
          }
          previewTokens.delete(token);
          if (kind === "children") {
            catalog.children.unshift({
              id: randomUUID(),
              saintName: "Giuse",
              surnameAndMiddleName: "Nhập Excel",
              givenName: "Thiếu Nhi Mới",
              dateOfBirth: "2015-05-10",
              parentPhone: "0909000111",
            });
          } else if (kind === "catechists") {
            catalog.catechists.unshift({
              id: randomUUID(),
              saintName: "Maria",
              surnameAndMiddleName: "Nhập Excel",
              givenName: "GLV Mới",
              dateOfBirth: "1999-03-15",
            });
          } else {
            catalog.classrooms.unshift({
              id: randomUUID(),
              academicYearId: catalog.academicYears[1].id,
              classCode: "IMP-01",
              name: "Lớp Nhập Excel",
              divisionId: catalog.divisions[2].id,
            });
          }
          await json(200, { created: 1, updated: 0, skipped: 0 });
          return;
        }
      }

      const exportMatch = /^\/api\/catalog\/(children|catechists|classrooms)\/export\/templates(?:\/([^/]+)\/workbook)?$/.exec(pathname);
      if (exportMatch && method === "GET") {
        const kind = exportMatch[1];
        const isWorkbook = Boolean(exportMatch[2]);
        if (!isWorkbook) {
          await json(200, {
            items: [{ id: `${kind}-export-default`, label: "Xuất tiêu chuẩn", isDefault: true }],
          });
          return;
        }
        let extraHeaders: Record<string, string> = {};
        if (kind === "classrooms") {
          const scope = resolveYearScope();
          if (scope.kind === "missing-current") {
            await missingCurrentYear();
            return;
          }
          extraHeaders = scopeHeadersFor(scope.marker);
        }
        catalog.trace.push({
          method,
          pathname,
          search: url.search,
          status: 200,
          yearScopeHeader: extraHeaders["EYM-Year-Scope"],
        });
        try {
          await route.fulfill({
            status: 200,
            contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers: {
              "Cache-Control": "no-store",
              "Content-Disposition": `attachment; filename="${kind}-export.xlsx"`,
              ...extraHeaders,
            },
            body: Buffer.from("PK\x03\x04fixture-export-xlsx"),
          });
        } catch (error) {
          if (!isRouteCancellationOrTeardownError(error)) {
            throw error;
          }
        }
        return;
      }

      await route.continue();
    });

    stubbedCatalogPages.add(page);
  }

  return catalog;
}

export async function reloadApp(page: Page) {
  const beforeUrl = new URL(page.url());
  const expectedPathAndSearch = `${beforeUrl.pathname}${beforeUrl.search}`;

  await page.reload();
  await expect(page).not.toHaveURL(/\/login(\?|$)/);
  await expect
    .poll(() => {
      const current = new URL(page.url());
      return `${current.pathname}${current.search}`;
    })
    .toBe(expectedPathAndSearch);
}

export function observeBrowser(
  page: Page,
  options?: {
    allowCatalogApi?: boolean;
    expectedHttpErrors?: readonly ExpectedHttpErrorSpec[];
  },
) {
  const failures: string[] = [];
  const unexpectedRequests: string[] = [];
  const unattributedRefreshMatches: Array<{
    probe: ExpectedInitialRefreshProbe;
    text: string;
  }> = [];
  const unattributedHttpErrorMatches: Array<{
    entry: TrustedFixtureHttpError;
    text: string;
  }> = [];
  const expectedSpecs = (options?.expectedHttpErrors ?? []).map((spec) => ({
    method: spec.method.toUpperCase(),
    pathname: spec.pathname,
    status: spec.status,
    count: spec.count,
    matched: 0,
  }));

  page.on("pageerror", (error) => failures.push(error.message));
  page.on("response", (response) => {
    const responseMethod = response.request().method().toUpperCase();
    const responseStatus = response.status();
    let responseUrl: URL;
    try {
      responseUrl = new URL(response.url());
    } catch {
      return;
    }

    const probe = initialRefreshProbes.get(page);
    if (
      probe &&
      !probe.responseObserved &&
      responseStatus === probe.status &&
      responseMethod === "POST" &&
      responseUrl.origin === probe.origin &&
      responseUrl.pathname === probe.pathname &&
      responseUrl.href === probe.url
    ) {
      probe.responseObserved = true;
      return;
    }

    const trustedErrors = fixtureHttpErrors.get(page);
    if (trustedErrors) {
      const matchingEntry = trustedErrors.find(
        (entry) =>
          !entry.responseObserved &&
          entry.status === responseStatus &&
          entry.method === responseMethod &&
          entry.origin === responseUrl.origin &&
          entry.pathname === responseUrl.pathname &&
          entry.url === responseUrl.href,
      );
      if (matchingEntry) {
        matchingEntry.responseObserved = true;
      }
    }
  });
  page.on("console", (message) => {
    if (message.type() !== "error") {
      return;
    }
    const text = message.text();
    const locationUrl = message.location().url;

    const probe = initialRefreshProbes.get(page);
    if (
      probe &&
      !probe.consoleMatched &&
      text === probe.expectedConsoleText
    ) {
      if (locationUrl) {
        try {
          const parsedLocation = new URL(locationUrl);
          if (
            parsedLocation.origin === probe.origin &&
            parsedLocation.pathname === probe.pathname &&
            parsedLocation.href === probe.url
          ) {
            probe.consoleMatched = true;
            return;
          }
        } catch {
          // Fall through and record as failure when location cannot be verified
        }
      } else {
        probe.consoleMatched = true;
        probe.matchedWithoutLocation = true;
        unattributedRefreshMatches.push({ probe, text });
        return;
      }
    }

    const trustedErrors = fixtureHttpErrors.get(page);
    if (trustedErrors && expectedSpecs.length > 0) {
      for (const entry of trustedErrors) {
        if (entry.consoleMatched || text !== entry.expectedConsoleText) {
          continue;
        }
        const spec = expectedSpecs.find(
          (candidate) =>
            candidate.matched < candidate.count &&
            candidate.method === entry.method &&
            candidate.pathname === entry.pathname &&
            candidate.status === entry.status,
        );
        if (!spec) {
          continue;
        }
        if (locationUrl) {
          try {
            const parsedLocation = new URL(locationUrl);
            if (
              parsedLocation.origin === entry.origin &&
              parsedLocation.pathname === entry.pathname &&
              parsedLocation.href === entry.url
            ) {
              entry.consoleMatched = true;
              spec.matched += 1;
              return;
            }
          } catch {
            // Fall through when location cannot be verified
          }
        } else {
          entry.consoleMatched = true;
          spec.matched += 1;
          unattributedHttpErrorMatches.push({ entry, text });
          return;
        }
      }
    }

    failures.push(text);
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/access/")) {
      return;
    }
    if (options?.allowCatalogApi && url.pathname.startsWith("/api/catalog/")) {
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
    for (const match of unattributedRefreshMatches) {
      if (!match.probe.responseObserved) {
        failures.push(match.text);
      }
    }
    for (const match of unattributedHttpErrorMatches) {
      if (!match.entry.responseObserved) {
        failures.push(match.text);
      }
    }
    for (const spec of expectedSpecs) {
      expect(spec.matched).toBe(spec.count);
    }
    expect(failures).toEqual([]);
    expect(unexpectedRequests).toEqual([]);
  };
}

export { labels } from "./children";
