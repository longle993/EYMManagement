import { expect, test, type Page, type Request } from "@playwright/test";
import {
  observeBrowser,
  openApp,
  stubAccessApi,
  stubCatalogApi,
} from "../fixtures/browser";

async function installUrlHistoryTracker(page: Page) {
  await page.addInitScript(() => {
    const historyLog: string[] = [window.location.href];
    (window as unknown as { __eymUrlHistory?: string[] }).__eymUrlHistory =
      historyLog;
    const record = () => {
      historyLog.push(window.location.href);
    };
    const origPush = window.history.pushState.bind(window.history);
    const origReplace = window.history.replaceState.bind(window.history);
    window.history.pushState = function (...args) {
      const result = origPush(...args);
      record();
      return result;
    };
    window.history.replaceState = function (...args) {
      const result = origReplace(...args);
      record();
      return result;
    };
    window.addEventListener("popstate", record);
  });
}

async function readTrackedUrlHistory(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __eymUrlHistory?: string[] }).__eymUrlHistory ?? [
        window.location.href,
      ],
  );
}

type RequestSettlement =
  | { kind: "finished" }
  | { kind: "failed"; errorText: string };

function isClassroomWorkbookExportRequest(req: Request): boolean {
  const pathname = new URL(req.url()).pathname;
  return (
    req.method().toUpperCase() === "GET" &&
    pathname.includes("/api/catalog/classrooms/export/templates/") &&
    pathname.endsWith("/workbook")
  );
}

// Resolves on the requestfinished / requestfailed lifecycle event of exactly this Request object.
function trackRequestSettlement(
  page: Page,
  request: Request,
): Promise<RequestSettlement> {
  return new Promise((resolve) => {
    const onFinished = (settled: Request) => {
      if (settled !== request) return;
      page.off("requestfinished", onFinished);
      page.off("requestfailed", onFailed);
      resolve({ kind: "finished" });
    };
    const onFailed = (settled: Request) => {
      if (settled !== request) return;
      page.off("requestfinished", onFinished);
      page.off("requestfailed", onFailed);
      resolve({
        kind: "failed",
        errorText: settled.failure()?.errorText ?? "unknown",
      });
    };
    page.on("requestfinished", onFinished);
    page.on("requestfailed", onFailed);
  });
}

interface BrowserApiLogEntry {
  seq: number;
  phase: "request" | "preaborted" | "abort" | "response" | "error";
  method?: string;
  path?: string;
  search?: string;
  // location.href captured by the page at the moment fetch() was invoked.
  pageUrl?: string;
  status?: number;
  marker?: string | null;
  message?: string;
}

// Ordered, page-side log of every /api fetch: request-time page URL and exact API query, abort of a
// still-pending request, and each response with its EYM-Year-Scope marker.
async function installBrowserApiLog(page: Page) {
  await page.addInitScript(() => {
    const log: unknown[] = [];
    (window as unknown as { __eymApiLog?: unknown[] }).__eymApiLog = log;
    let seq = 0;
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const asRequest = input instanceof Request ? input : null;
      const raw = asRequest
        ? asRequest.url
        : input instanceof URL
          ? input.href
          : String(input);
      const url = new URL(raw, window.location.href);
      if (!url.pathname.startsWith("/api/")) return originalFetch(input, init);
      const id = ++seq;
      const method = (init?.method ?? asRequest?.method ?? "GET").toUpperCase();
      const signal = init?.signal ?? asRequest?.signal ?? null;
      const base = { seq: id, method, path: url.pathname, search: url.search };
      let settled = false;
      if (signal?.aborted) {
        log.push({ ...base, phase: "preaborted" });
      } else {
        log.push({ ...base, phase: "request", pageUrl: window.location.href });
        signal?.addEventListener("abort", () => {
          if (!settled) log.push({ ...base, phase: "abort" });
        });
      }
      const pending = originalFetch(input, init);
      pending.then(
        (res) => {
          settled = true;
          log.push({
            ...base,
            phase: "response",
            status: res.status,
            marker: res.headers.get("EYM-Year-Scope"),
          });
        },
        (error) => {
          settled = true;
          log.push({ ...base, phase: "error", message: String(error) });
        },
      );
      return pending;
    };
  });
}

async function readBrowserApiLog(page: Page): Promise<BrowserApiLogEntry[]> {
  return page.evaluate(
    () =>
      ((window as unknown as { __eymApiLog?: unknown[] }).__eymApiLog ??
        []) as BrowserApiLogEntry[],
  );
}

// First /catechist-assignments read must come after a lookup (academic-years) response AND a classroom
// response whose year-scope markers agree on the expected current-year marker.
function expectFirstAssignmentReadAfterMarkerAgreement(
  log: BrowserApiLogEntry[],
  expectedMarker: string,
): BrowserApiLogEntry {
  const readIndex = log.findIndex(
    (e) =>
      (e.phase === "request" || e.phase === "preaborted") &&
      e.method === "GET" &&
      e.path === "/api/catalog/catechist-assignments",
  );
  expect(readIndex, "an assignment read must be observed").toBeGreaterThanOrEqual(0);
  const before = log.slice(0, readIndex);
  const agreeing = (path: string) =>
    before.findIndex(
      (e) =>
        e.phase === "response" &&
        e.method === "GET" &&
        e.path === path &&
        e.status === 200 &&
        e.marker === expectedMarker,
    );
  expect(
    agreeing("/api/catalog/academic-years"),
    "agreeing lookup marker response must precede the first assignment read",
  ).toBeGreaterThanOrEqual(0);
  expect(
    agreeing("/api/catalog/classrooms"),
    "agreeing classroom marker response must precede the first assignment read",
  ).toBeGreaterThanOrEqual(0);
  expect(log[readIndex].phase).toBe("request");
  return log[readIndex];
}

type RequestAttemptOutcome = "pending" | "completed" | "aborted" | "failed";

interface RequestAttempt {
  seq: number;
  kind: "me" | "paged";
  url: string;
  outcome: RequestAttemptOutcome;
  errorText?: string;
}

// Records every browser-level attempt (identity = Playwright Request object) with its own lifecycle:
// requestfinished => completed, requestfailed => aborted (net::ERR_ABORTED) or failed.
function recordRequestAttempts(page: Page) {
  const attempts: RequestAttempt[] = [];
  const byRequest = new Map<Request, RequestAttempt>();
  page.on("request", (req) => {
    if (req.method().toUpperCase() !== "GET") return;
    const pathname = new URL(req.url()).pathname;
    const kind =
      pathname === "/api/access/me"
        ? "me"
        : pathname === "/api/catalog/classrooms/paged"
          ? "paged"
          : null;
    if (!kind) return;
    const attempt: RequestAttempt = {
      seq: attempts.length + 1,
      kind,
      url: req.url(),
      outcome: "pending",
    };
    attempts.push(attempt);
    byRequest.set(req, attempt);
  });
  page.on("requestfinished", (req) => {
    const attempt = byRequest.get(req);
    if (attempt) attempt.outcome = "completed";
  });
  page.on("requestfailed", (req) => {
    const attempt = byRequest.get(req);
    if (!attempt) return;
    attempt.errorText = req.failure()?.errorText ?? "unknown";
    attempt.outcome = attempt.errorText === "net::ERR_ABORTED" ? "aborted" : "failed";
  });
  return {
    attempts,
    settled: () => attempts.every((a) => a.outcome !== "pending"),
  };
}

test("stale historical URL with restricted grants normalizes before first fetch on Classrooms and Assignments (TC-08, TC-09)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const historicalYearId = catalog.academicYears[0].id;
  const currentYearId = catalog.academicYears[1].id;
  const historicalClassroomId = catalog.classrooms.find(
    (c) => c.academicYearId === historicalYearId,
  )!.id;
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

  await openApp(
    page,
    `/classrooms?academicYearId=${historicalYearId}&page=2&q=AN`,
    {
      username: "restricted.reader",
      isAdministrator: false,
      permissions: [
        { function: "ACADEMIC_YEAR", action: "VIEW" },
        { function: "CLASS", action: "VIEW" },
        { function: "CLASS", action: "EXPORT" },
        { function: "DIVISION", action: "VIEW" },
        { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
        { function: "CATECHIST", action: "VIEW" },
      ],
    },
  );

  // URL strips stale academicYearId and resets page while preserving valid search
  await expect(page).not.toHaveURL(/academicYearId=/);
  await expect(page).not.toHaveURL(/page=2/);
  await expect(page).toHaveURL(/q=AN/);

  // Year selector is replaced by a read-only current-year label (no interactive Năm học control)
  await expect(page.getByLabel("Năm học", { exact: true })).toHaveCount(0);
  await expect(page.getByText("2026–2027", { exact: true }).first()).toBeVisible();

  // Only current-year classrooms appear; historical AN-25xx never appear
  await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: /AN-25/ })).toHaveCount(0);

  // First /api/catalog/classrooms/paged call must omit academicYearId
  const classroomPagedCalls = catalog.trace.filter(
    (entry) =>
      entry.method === "GET" && entry.pathname === "/api/catalog/classrooms/paged",
  );
  expect(classroomPagedCalls.length).toBeGreaterThanOrEqual(1);
  expect(classroomPagedCalls[0].search).not.toContain("academicYearId=");
  expect(classroomPagedCalls[0].yearScopeHeader).toBe(
    catalog.computeYearScopeMarker(currentYearId),
  );

  // Restricted workbook export omits academicYearId and succeeds with verified current-year marker
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("classrooms-export.xlsx");
  const exportCall = catalog.trace.find(
    (entry) =>
      entry.method === "GET" &&
      entry.pathname.includes("/api/catalog/classrooms/export/templates/") &&
      entry.pathname.endsWith("/workbook"),
  );
  expect(exportCall).toBeDefined();
  expect(exportCall?.search).not.toContain("academicYearId=");
  expect(exportCall?.yearScopeHeader).toBe(
    catalog.computeYearScopeMarker(currentYearId),
  );

  // Navigate to Assignments with stale historical year + classroom filter
  catalog.trace.length = 0;
  await page.goto(
    `/catechist-assignments?academicYearId=${historicalYearId}&classroomId=${historicalClassroomId}`,
  );
  await expect(
    page.getByRole("heading", { name: "Phân công giáo lý viên", exact: true }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/academicYearId=/);
  await expect(page).not.toHaveURL(/classroomId=/);
  await expect(page.getByLabel("Năm học", { exact: true })).toHaveCount(0);
  await expect(page.getByText("2026–2027", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: /CC-2501/ })).toHaveCount(0);

  // Must use implicit /api/catalog/catechist-assignments and never call the historical year route
  expect(
    catalog.trace.some(
      (entry) =>
        entry.method === "GET" &&
        entry.pathname === "/api/catalog/catechist-assignments",
    ),
  ).toBe(true);
  expect(
    catalog.trace.some((entry) =>
      entry.pathname.includes(`/academic-years/${historicalYearId}/`),
    ),
  ).toBe(false);

  assertBrowser();
});

test("independent views without ACADEMIC_YEAR:VIEW skip year catalog calls on Classrooms, Dashboard, and Assignments (TC-07, TC-08)", async ({
  browser,
}) => {
  // 1) CLASS:VIEW only: Classrooms + Dashboard work with zero academic-years or divisions requests
  const classContext = await browser.newContext();
  try {
    const page = await classContext.newPage();
    const catalog = await stubCatalogApi(page);
    const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

    await openApp(page, "/classrooms", {
      username: "class.only",
      isAdministrator: false,
      permissions: [{ function: "CLASS", action: "VIEW" }],
    });

    await expect(
      page.getByRole("cell", { name: "AN-01", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Năm học", exact: true }),
    ).toHaveCount(0);
    expect(
      catalog.trace.some((e) => e.pathname === "/api/catalog/academic-years"),
    ).toBe(false);
    expect(
      catalog.trace.some((e) => e.pathname === "/api/catalog/divisions"),
    ).toBe(false);

    // Dashboard shows restricted current-year classroom count (10, not 32) without year lookup
    await page.goto("/");
    const classroomsWidget = page.getByRole("region", {
      name: "Lớp học",
      exact: true,
    });
    await expect(classroomsWidget).toContainText("10");
    expect(
      catalog.trace.some((e) => e.pathname === "/api/catalog/academic-years"),
    ).toBe(false);

    assertBrowser();
  } finally {
    await classContext.close();
  }

  // 2) CATECHIST_ASSIGNMENT:VIEW alone: renders live assignments with zero catalog lookup requests
  const assignmentContext = await browser.newContext();
  try {
    const page = await assignmentContext.newPage();
    const catalog = await stubCatalogApi(page);
    const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

    await openApp(page, "/catechist-assignments", {
      username: "assignment.only",
      isAdministrator: false,
      permissions: [{ function: "CATECHIST_ASSIGNMENT", action: "VIEW" }],
    });

    await expect(
      page.getByRole("heading", { name: "Phân công giáo lý viên", exact: true }),
    ).toBeVisible();
    const paging = page.getByRole("navigation", {
      name: "Phân trang phân công giáo lý viên",
    });
    await expect(paging.getByText("7/7 Bản ghi")).toBeVisible();

    // Must NOT call academic-years, classrooms, divisions, or catechists lookups
    expect(
      catalog.trace.some((e) => e.pathname === "/api/catalog/academic-years"),
    ).toBe(false);
    expect(
      catalog.trace.some((e) => e.pathname === "/api/catalog/classrooms"),
    ).toBe(false);
    expect(
      catalog.trace.some((e) => e.pathname === "/api/catalog/divisions"),
    ).toBe(false);
    expect(
      catalog.trace.some((e) => e.pathname === "/api/catalog/catechists"),
    ).toBe(false);

    assertBrowser();
  } finally {
    await assignmentContext.close();
  }
});

test("mixed-scope marker mismatch triggers recovery refresh, and Divisions distinguishes zero from unavailable counts (TC-09, TC-10)", async ({
  browser,
}) => {
  // 1) Mixed-scope marker between /academic-years and /classrooms/paged suppresses mixed render and recovers cleanly on refresh
  const mixedContext = await browser.newContext();
  try {
    const page = await mixedContext.newPage();
    const catalog = await stubCatalogApi(page);
    const otherYearMarker = catalog.computeYearScopeMarker(
      catalog.academicYears[0].id,
    );
    let injectedMismatch = false;
    catalog.setYearScopeHeaderOverride(({ pathname }) => {
      if (pathname === "/api/catalog/classrooms/paged" && !injectedMismatch) {
        injectedMismatch = true;
        return otherYearMarker;
      }
      return undefined;
    });
    const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

    await openApp(page, "/classrooms", {
      username: "restricted.mixed",
      isAdministrator: false,
      permissions: [
        { function: "ACADEMIC_YEAR", action: "VIEW" },
        { function: "CLASS", action: "VIEW" },
      ],
    });

    // After automatic single recovery refresh, markers agree and current-year rows render
    await expect(
      page.getByRole("cell", { name: "AN-01", exact: true }),
    ).toBeVisible();
    const pagedCalls = catalog.trace.filter(
      (e) => e.pathname === "/api/catalog/classrooms/paged",
    );
    expect(pagedCalls.length).toBeGreaterThanOrEqual(2);
    expect(pagedCalls[0].yearScopeHeader).toBe(otherYearMarker);
    expect(pagedCalls[pagedCalls.length - 1].yearScopeHeader).toBe(
      catalog.computeYearScopeMarker(catalog.academicYears[1].id),
    );

    assertBrowser();
  } finally {
    await mixedContext.close();
  }

  // 2) Divisions without CLASS:VIEW shows global rows with '—' unavailable counts (zero classroom calls)
  const divisionsOnlyContext = await browser.newContext();
  try {
    const page = await divisionsOnlyContext.newPage();
    const catalog = await stubCatalogApi(page);
    const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

    await openApp(page, "/divisions", {
      username: "division.only",
      isAdministrator: false,
      permissions: [{ function: "DIVISION", action: "VIEW" }],
    });

    const auNhiRow = page.getByRole("row", { name: /Ấu nhi/ });
    await expect(auNhiRow).toBeVisible();
    await expect(auNhiRow.getByRole("cell", { name: "—", exact: true })).toBeVisible();
    expect(
      catalog.trace.some((e) => e.pathname.startsWith("/api/catalog/classrooms")),
    ).toBe(false);

    assertBrowser();
  } finally {
    await divisionsOnlyContext.close();
  }

  // 3) Missing current academic year shows distinct safe message and recovers after designation + retry
  const missingCurrentContext = await browser.newContext();
  try {
    const page = await missingCurrentContext.newPage();
    const catalog = await stubCatalogApi(page, { currentAcademicYearId: null });
    const assertBrowser = observeBrowser(page, {
      allowCatalogApi: true,
      expectedHttpErrors: [
        {
          method: "GET",
          pathname: "/api/catalog/classrooms/paged",
          status: 404,
          count: 1,
        },
      ],
    });

    await openApp(page, "/classrooms", {
      username: "restricted.nocurrent",
      isAdministrator: false,
      permissions: [{ function: "CLASS", action: "VIEW" }],
    });

    await expect(
      page.getByText(/Chưa có năm học hiện tại được chọn/),
    ).toBeVisible();
    await expect(page.getByRole("cell", { name: "AN-01" })).toHaveCount(0);

    // Designate current year and click retry -> current-year classrooms load
    catalog.setCurrentAcademicYearId(catalog.academicYears[1].id);
    await page.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(
      page.getByRole("cell", { name: "AN-01", exact: true }),
    ).toBeVisible();

    assertBrowser();
  } finally {
    await missingCurrentContext.close();
  }
});

test("bounded auto retry stops after repeated malformed scope marker with unchanged grants, then recovers on retry (TC-10)", async ({
  page,
}) => {
  const accessOptions = {
    username: "restricted.malformed",
    isAdministrator: false,
    permissions: [
      { function: "ACADEMIC_YEAR", action: "VIEW" },
      { function: "CLASS", action: "VIEW" },
    ],
  };
  await stubAccessApi(page, accessOptions);
  const catalog = await stubCatalogApi(page);
  catalog.setYearScopeHeaderOverride(({ pathname }) =>
    pathname === "/api/catalog/classrooms/paged"
      ? "malformed-scope-marker"
      : undefined,
  );
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

  // Ordered browser-observed attempt log (me = access refresh, paged = classroom list reads). Every
  // attempt keeps its own lifecycle: requestfinished => completed, requestfailed => aborted/failed.
  await installBrowserApiLog(page);
  const recorder = recordRequestAttempts(page);

  await openApp(page, "/classrooms", accessOptions);

  await expect(
    page.getByText(/Phạm vi năm học đã thay đổi trong khi tải dữ liệu/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Thử lại", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: "AN-01" })).toHaveCount(0);

  // Exact automatic retry budget at the rendered terminal error: wait until every attempt has reached
  // requestfinished/requestfailed, then assert the complete sequence from the FIRST list request.
  await expect.poll(() => recorder.settled()).toBe(true);
  const attempts = recorder.attempts;
  const browserLog = await readBrowserApiLog(page);
  await test.info().attach("classroom-list-request-attempts", {
    body: JSON.stringify({ attempts, browserLog }, null, 2),
    contentType: "application/json",
  });
  const firstPagedIndex = attempts.findIndex((attempt) => attempt.kind === "paged");
  expect(firstPagedIndex).toBeGreaterThanOrEqual(0);
  const sequence = attempts.slice(firstPagedIndex);
  const expected = ["paged:completed", "me:completed", "paged:completed"];
  const pagedFetches = browserLog.filter(
    (entry) => entry.method === "GET" && entry.path === "/api/catalog/classrooms/paged",
  );
  const startupAborted = pagedFetches[0]?.phase === "request" &&
    pagedFetches.some((entry) => entry.seq === pagedFetches[0].seq && entry.phase === "abort");
  if (startupAborted) {
    const [startup] = pagedFetches;
    expect(pagedFetches.filter((entry) => entry.seq === startup.seq)).toEqual([
      startup,
      expect.objectContaining({ phase: "abort" }),
      expect.objectContaining({ phase: "error", message: expect.stringContaining("AbortError") }),
    ]);
    const replay = pagedFetches.find((entry) => entry.seq !== startup.seq);
    expect(replay).toMatchObject({ phase: "request", search: startup.search });
  }
  expect(pagedFetches.filter((entry) => entry.phase === "request" || entry.phase === "preaborted"))
    .toHaveLength(startupAborted ? 3 : 2);
  expect(pagedFetches.filter((entry) => entry.phase === "response")).toHaveLength(2);

  // Dev StrictMode can send its discarded first fetch to Chromium before aborting it.
  if (startupAborted && sequence[0]?.outcome === "aborted") {
    expect(sequence[0].errorText).toBe("net::ERR_ABORTED");
    expect(sequence[0].url).toBe(sequence[1]?.url);
    expected.unshift("paged:aborted");
  }
  expect(sequence.map((attempt) => attempt.kind + ":" + attempt.outcome)).toEqual(expected);
  const pagedCallsBeforeRetry = catalog.trace.filter(
    (entry) =>
      entry.method === "GET" &&
      entry.pathname === "/api/catalog/classrooms/paged",
  );
  expect(pagedCallsBeforeRetry.every((e) => e.yearScopeHeader === "malformed-scope-marker")).toBe(true);

  // Restore valid header; manual click must start a fresh access refresh + list request and restore rows
  catalog.setYearScopeHeaderOverride(undefined);
  const attemptsBeforeClick = attempts.length;
  const manualRetryResponsePromise = page.waitForResponse(
    (res) =>
      res.request().method() === "GET" &&
      new URL(res.url()).pathname === "/api/catalog/classrooms/paged" &&
      res.status() === 200 &&
      res.headers()["eym-year-scope"] ===
        catalog.computeYearScopeMarker(catalog.academicYears[1].id),
  );
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await manualRetryResponsePromise;
  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Phạm vi năm học đã thay đổi trong khi tải dữ liệu/),
  ).toHaveCount(0);

  await expect.poll(() => recorder.settled()).toBe(true);
  const manualAttempts = recorder.attempts.slice(attemptsBeforeClick);
  expect(manualAttempts.map((a) => `${a.kind}:${a.outcome}`)).toEqual([
    "me:completed",
    "paged:completed",
  ]);

  assertBrowser();
});

test("held year lookup hides rows and totals and prevents early page clamp on /classrooms?page=2 (TC-09, TC-10)", async ({
  page,
}) => {
  await installUrlHistoryTracker(page);
  let releaseYearLookup!: () => void;
  const yearLookupGate = new Promise<void>((resolve) => {
    releaseYearLookup = resolve;
  });

  const catalog = await stubCatalogApi(page);
  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (method === "GET" && pathname === "/api/catalog/academic-years") {
      await yearLookupGate;
    }
  });
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

  const page2ClassroomsResponse = page.waitForResponse(
    (res) =>
      res.request().method() === "GET" &&
      new URL(res.url()).pathname === "/api/catalog/classrooms/paged" &&
      new URL(res.url()).searchParams.get("page") === "2" &&
      res.status() === 200,
  );

  await openApp(page, "/classrooms?page=2", {
    username: "manager.heldyear",
    isAdministrator: false,
    permissions: [
      { function: "ACADEMIC_YEAR", action: "VIEW" },
      { function: "ACADEMIC_YEAR", action: "UPDATE" },
      { function: "CLASS", action: "VIEW" },
      { function: "DIVISION", action: "VIEW" },
    ],
  });

  // Synchronize on browser receiving successful page-2 classroom response while year lookup is held
  await page2ClassroomsResponse;

  const paging = page.getByRole("navigation", { name: "Phân trang lớp học" });
  // Must keep page=2 without clamping, and hide unverified rows/totals while year lookup is pending
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(paging).not.toContainText("32");

  // Release year lookup -> page 2 stays intact without transient clamp and rows/totals render
  releaseYearLookup();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("table")).toBeVisible();
  await expect(paging).toContainText("32");

  const classroomUrls = (await readTrackedUrlHistory(page)).filter(
    (entry) => new URL(entry).pathname === "/classrooms",
  );
  expect(classroomUrls.length).toBeGreaterThanOrEqual(1);
  for (const entry of classroomUrls) {
    expect(new URL(entry).searchParams.get("page")).toBe("2");
  }

  assertBrowser();
});

test("in-flight classroom export is discarded after search change with no browser download (TC-10)", async ({
  page,
}) => {
  let notifyExportStarted!: (request: Request) => void;
  const exportStarted = new Promise<Request>((resolve) => {
    notifyExportStarted = resolve;
  });
  let releaseExport!: () => void;
  const exportGate = new Promise<void>((resolve) => {
    releaseExport = resolve;
  });

  const catalog = await stubCatalogApi(page);
  let holdNextExport = true;
  catalog.setBeforeRespond(async ({ request, method, pathname }) => {
    if (
      holdNextExport &&
      method === "GET" &&
      pathname.includes("/api/catalog/classrooms/export/templates/") &&
      pathname.endsWith("/workbook")
    ) {
      holdNextExport = false;
      notifyExportStarted(request);
      await exportGate;
    }
  });
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

  let downloadCount = 0;
  page.on("download", () => {
    downloadCount += 1;
  });
  const workbookRequests: Request[] = [];
  page.on("request", (req) => {
    if (isClassroomWorkbookExportRequest(req)) workbookRequests.push(req);
  });

  await openApp(page, "/classrooms", {
    username: "restricted.export",
    isAdministrator: false,
    permissions: [
      { function: "ACADEMIC_YEAR", action: "VIEW" },
      { function: "CLASS", action: "VIEW" },
      { function: "CLASS", action: "EXPORT" },
      { function: "DIVISION", action: "VIEW" },
    ],
  });

  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();

  // Capture the exact held export Request object (identity), not just any workbook request.
  const exportButton = page.getByRole("button", { name: "Xuất Excel", exact: true });
  await exportButton.click();
  const heldExportRequest = await exportStarted;
  const heldExportSettlement = trackRequestSettlement(page, heldExportRequest);
  expect(workbookRequests).toEqual([heldExportRequest]);
  await expect(exportButton).toHaveAttribute("aria-busy", "true");

  // Mutate search context while export is in flight
  await page.getByRole("searchbox", { name: "Tìm kiếm lớp học" }).fill("AN");
  await expect(page).toHaveURL(/q=AN/);

  // Release the held response, then await requestfinished/requestfailed of that exact request
  releaseExport();
  const settlement = await heldExportSettlement;
  await test.info().attach("held-export-request-settlement", {
    body: JSON.stringify({ url: heldExportRequest.url(), settlement }, null, 2),
    contentType: "application/json",
  });
  await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "CC-01", exact: true })).toHaveCount(0);
  await expect(exportButton).toBeEnabled();
  await expect(exportButton).not.toHaveAttribute("aria-busy", "true");
  expect(downloadCount).toBe(0);
  await expect(
    page.getByText("Xuất tệp Excel lớp học thành công."),
  ).toHaveCount(0);
  expect(workbookRequests).toHaveLength(1);

  // Fresh export after context stabilizes succeeds
  const downloadPromise = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("classrooms-export.xlsx");
  expect(downloadCount).toBe(1);

  assertBrowser();
});

test("stale edit and delete classroom dialogs close automatically on grant loss (TC-10)", async ({
  page,
}) => {
  const initialPermissions = [
    { function: "ACADEMIC_YEAR", action: "VIEW" },
    { function: "DIVISION", action: "VIEW" },
    { function: "CLASS", action: "VIEW" },
    { function: "CLASS", action: "UPDATE" },
    { function: "CLASS", action: "DELETE" },
  ];
  const accessOptions = {
    username: "classroom.editor",
    isAdministrator: false,
    permissions: initialPermissions,
  };
  const access = await stubAccessApi(page, accessOptions);
  const catalog = await stubCatalogApi(page);
  const targetClassroom = catalog.classrooms.find(
    (c) =>
      c.academicYearId === catalog.academicYears[1].id &&
      c.classCode === "AN-01",
  )!;

  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [
      {
        method: "PUT",
        pathname: `/api/catalog/classrooms/${targetClassroom.id}`,
        status: 403,
        count: 1,
      },
      {
        method: "POST",
        pathname: "/api/catalog/classrooms/bulk-delete",
        status: 403,
        count: 1,
      },
    ],
  });

  await openApp(page, "/classrooms", accessOptions);
  const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });

  // 1) Open Edit dialog, revoke CLASS:UPDATE, submit -> 403 refreshes grants and closes stale edit dialog
  await page.getByRole("row", { name: /AN-01/ }).click();
  await toolbar.getByRole("button", { name: "Sửa", exact: true }).click();
  const editDialog = page.getByRole("dialog");
  await expect(editDialog).toBeVisible();

  access.setPermissions([
    { function: "ACADEMIC_YEAR", action: "VIEW" },
    { function: "DIVISION", action: "VIEW" },
    { function: "CLASS", action: "VIEW" },
    { function: "CLASS", action: "DELETE" },
  ]);
  await editDialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(editDialog).toBeHidden();
  await expect(toolbar.getByRole("button", { name: "Sửa", exact: true })).toHaveCount(0);

  // 2) Open Delete dialog, revoke CLASS:DELETE, confirm -> 403 refreshes grants and closes stale delete dialog
  await page.getByRole("row", { name: /AN-01/ }).click();
  await toolbar.getByRole("button", { name: "Xóa", exact: true }).click();
  const deleteDialog = page.getByRole("dialog");
  await expect(deleteDialog).toBeVisible();

  access.setPermissions([
    { function: "ACADEMIC_YEAR", action: "VIEW" },
    { function: "DIVISION", action: "VIEW" },
    { function: "CLASS", action: "VIEW" },
  ]);
  await deleteDialog.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(deleteDialog).toBeHidden();
  await expect(toolbar.getByRole("button", { name: "Xóa", exact: true })).toHaveCount(0);
  await expect(page.getByRole("row", { name: /AN-01/ })).toBeVisible();

  assertBrowser();
});

test("restricted Assignment URL preserves valid current classroom, removes invalid history, and resets page before reads (TC-08, TC-09)", async ({
  page,
}) => {
  const catalog = await stubCatalogApi(page);
  const historicalYearId = catalog.academicYears[0].id;
  const currentYearId = catalog.academicYears[1].id;
  const currentClassroomId = catalog.classrooms.find(
    (c) => c.academicYearId === currentYearId && c.classCode === "AN-01",
  )!.id;
  const historicalClassroomId = catalog.classrooms.find(
    (c) => c.academicYearId === historicalYearId,
  )!.id;
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });
  const expectedMarker = catalog.computeYearScopeMarker(currentYearId);

  // Ordered page-side log (per document): request-time page URL + exact API query for every /api fetch
  // and every lookup/classroom response with its year-scope marker.
  await installBrowserApiLog(page);
  const networkAssignmentReads: string[] = [];
  page.on("request", (req) => {
    if (
      req.method().toUpperCase() === "GET" &&
      new URL(req.url()).pathname === "/api/catalog/catechist-assignments"
    ) {
      networkAssignmentReads.push(req.url());
    }
  });

  // 1) Valid current classroom is preserved while historical year is stripped and page resets before reads
  await openApp(
    page,
    `/catechist-assignments?academicYearId=${historicalYearId}&classroomId=${currentClassroomId}&page=2&q=AN`,
    {
      username: "restricted.assignurl",
      isAdministrator: false,
      permissions: [
        { function: "ACADEMIC_YEAR", action: "VIEW" },
        { function: "CLASS", action: "VIEW" },
        { function: "DIVISION", action: "VIEW" },
        { function: "CATECHIST", action: "VIEW" },
        { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
      ],
    },
  );

  await expect(page).not.toHaveURL(/academicYearId=/);
  await expect(page).not.toHaveURL(/page=2/);
  await expect(page).toHaveURL(new RegExp(`classroomId=${currentClassroomId}`));
  await expect(page).toHaveURL(/q=AN/);
  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: "CC-01", exact: true })).toHaveCount(0);

  const validLog = await readBrowserApiLog(page);
  await test.info().attach("assignment-url-valid-browser-api-log", {
    body: JSON.stringify(validLog, null, 2),
    contentType: "application/json",
  });
  const validRead = expectFirstAssignmentReadAfterMarkerAgreement(
    validLog,
    expectedMarker,
  );
  // Request-time page URL: historical year and page already stripped, valid classroom and search kept
  const validPageUrl = new URL(validRead.pageUrl!);
  expect(validPageUrl.pathname).toBe("/catechist-assignments");
  expect(validPageUrl.searchParams.get("academicYearId")).toBeNull();
  expect(validPageUrl.searchParams.get("classroomId")).toBe(currentClassroomId);
  expect(validPageUrl.searchParams.get("page")).toBeNull();
  expect(validPageUrl.searchParams.get("q")).toBe("AN");
  // Actual API query carries the expected classroom filter and never the historical year
  const validApiQuery = new URLSearchParams(validRead.search);
  expect(validApiQuery.get("academicYearId")).toBeNull();
  expect(validApiQuery.get("classroomId")).toBe(currentClassroomId);
  expect(networkAssignmentReads[0]).toBeDefined();
  expect(new URL(networkAssignmentReads[0]).search).toBe(validRead.search);

  const validReadCalls = catalog.trace.filter(
    (entry) =>
      entry.method === "GET" &&
      entry.pathname === "/api/catalog/catechist-assignments",
  );
  expect(validReadCalls.length).toBeGreaterThanOrEqual(1);
  expect(validReadCalls[0].search).toContain(`classroomId=${currentClassroomId}`);
  expect(
    catalog.trace.some((entry) =>
      entry.pathname.includes(`/academic-years/${historicalYearId}/`),
    ),
  ).toBe(false);

  // 2) Invalid historical classroom stays safely unfiltered on first read and is removed from URL once all markers agree
  catalog.trace.length = 0;
  networkAssignmentReads.length = 0;
  await page.goto(
    `/catechist-assignments?academicYearId=${historicalYearId}&classroomId=${historicalClassroomId}&page=2`,
  );
  await expect(page).not.toHaveURL(/academicYearId=/);
  await expect(page).not.toHaveURL(/classroomId=/);
  await expect(page).not.toHaveURL(/page=2/);
  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();

  // New document => fresh page-side log containing only this navigation
  const invalidLog = await readBrowserApiLog(page);
  await test.info().attach("assignment-url-invalid-browser-api-log", {
    body: JSON.stringify(invalidLog, null, 2),
    contentType: "application/json",
  });
  const invalidRead = expectFirstAssignmentReadAfterMarkerAgreement(
    invalidLog,
    expectedMarker,
  );
  const invalidPageUrl = new URL(invalidRead.pageUrl!);
  expect(invalidPageUrl.pathname).toBe("/catechist-assignments");
  expect(invalidPageUrl.searchParams.get("academicYearId")).toBeNull();
  expect(invalidPageUrl.searchParams.get("classroomId")).toBe(
    historicalClassroomId,
  );
  expect(invalidPageUrl.searchParams.get("page")).toBeNull();
  const invalidApiQuery = new URLSearchParams(invalidRead.search);
  expect(invalidApiQuery.get("academicYearId")).toBeNull();
  expect(invalidApiQuery.get("classroomId")).toBeNull();
  expect(invalidApiQuery.get("page")).toBeNull();
  expect(networkAssignmentReads[0]).toBeDefined();
  expect(new URL(networkAssignmentReads[0]).search).toBe(invalidRead.search);

  expect(
    catalog.trace.some(
      (entry) =>
        entry.method === "GET" &&
        entry.pathname === "/api/catalog/catechist-assignments" &&
        entry.search.includes(`classroomId=${historicalClassroomId}`),
    ),
  ).toBe(false);

  assertBrowser();
});

test("boundary probe: classroom permitted year lookup 503 suppresses rows, totals, and page clamp (TC-10)", async ({
  page,
}) => {
  await installUrlHistoryTracker(page);
  let releaseYearLookup!: () => void;
  const yearLookupGate = new Promise<void>((resolve) => {
    releaseYearLookup = resolve;
  });

  const catalog = await stubCatalogApi(page);
  let failYearLookup = true;
  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (
      failYearLookup &&
      method === "GET" &&
      pathname === "/api/catalog/academic-years"
    ) {
      await yearLookupGate;
      return { status: 503 };
    }
  });
  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [
      {
        method: "GET",
        pathname: "/api/catalog/academic-years",
        status: 503,
        count: 1,
      },
    ],
  });

  const page2ClassroomsResponse = page.waitForResponse(
    (res) =>
      res.request().method() === "GET" &&
      new URL(res.url()).pathname === "/api/catalog/classrooms/paged" &&
      new URL(res.url()).searchParams.get("page") === "2" &&
      res.status() === 200,
  );
  const year503Response = page.waitForResponse(
    (res) =>
      res.request().method() === "GET" &&
      new URL(res.url()).pathname === "/api/catalog/academic-years" &&
      res.status() === 503,
  );

  await openApp(page, "/classrooms?page=2", {
    username: "manager.year503",
    isAdministrator: false,
    permissions: [
      { function: "ACADEMIC_YEAR", action: "VIEW" },
      { function: "ACADEMIC_YEAR", action: "UPDATE" },
      { function: "CLASS", action: "VIEW" },
      { function: "DIVISION", action: "VIEW" },
    ],
  });

  // Synchronize on browser receiving successful page-2 classroom response while year lookup is held
  await page2ClassroomsResponse;

  // Deliver 503 and await rendered unavailable state before checking rows, totals, and clamping
  releaseYearLookup();
  await year503Response;
  await expect(
    page.getByText("Không thể tải danh sách lớp học."),
  ).toBeVisible();

  const paging = page.getByRole("navigation", { name: "Phân trang lớp học" });
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(paging).not.toContainText("32");

  const classroomUrls = (await readTrackedUrlHistory(page)).filter(
    (entry) => new URL(entry).pathname === "/classrooms",
  );
  expect(classroomUrls.length).toBeGreaterThanOrEqual(1);
  for (const entry of classroomUrls) {
    expect(new URL(entry).searchParams.get("page")).toBe("2");
  }

  failYearLookup = false;
  assertBrowser();
});

test("boundary probe: stale classroom export is discarded when list verification is lost (TC-10)", async ({
  page,
}) => {
  let notifyExportStarted!: (request: Request) => void;
  const exportStarted = new Promise<Request>((resolve) => {
    notifyExportStarted = resolve;
  });
  let releaseExport!: () => void;
  const exportGate = new Promise<void>((resolve) => {
    releaseExport = resolve;
  });

  const catalog = await stubCatalogApi(page);
  let holdExport = true;
  let failNextClassroomList = false;
  catalog.setBeforeRespond(async ({ request, method, pathname }) => {
    if (
      holdExport &&
      method === "GET" &&
      pathname.includes("/api/catalog/classrooms/export/templates/") &&
      pathname.endsWith("/workbook")
    ) {
      holdExport = false;
      notifyExportStarted(request);
      await exportGate;
      return;
    }
    if (
      failNextClassroomList &&
      method === "GET" &&
      pathname === "/api/catalog/classrooms/paged"
    ) {
      failNextClassroomList = false;
      return { status: 503 };
    }
  });

  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [
      {
        method: "GET",
        pathname: "/api/catalog/classrooms/paged",
        status: 503,
        count: 1,
      },
    ],
  });

  let downloadCount = 0;
  page.on("download", () => {
    downloadCount += 1;
  });
  const workbookRequests: Request[] = [];
  page.on("request", (req) => {
    if (isClassroomWorkbookExportRequest(req)) workbookRequests.push(req);
  });

  await openApp(page, "/classrooms", {
    username: "restricted.export.lost",
    isAdministrator: false,
    permissions: [
      { function: "ACADEMIC_YEAR", action: "VIEW" },
      { function: "CLASS", action: "VIEW" },
      { function: "CLASS", action: "DELETE" },
      { function: "CLASS", action: "EXPORT" },
      { function: "DIVISION", action: "VIEW" },
    ],
  });

  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();

  // Start export and hold it in flight; capture the exact held Request object (identity)
  const exportButton = page.getByRole("button", { name: "Xuất Excel", exact: true });
  await exportButton.click();
  const heldExportRequest = await exportStarted;
  const heldExportSettlement = trackRequestSettlement(page, heldExportRequest);
  expect(workbookRequests).toEqual([heldExportRequest]);
  await expect(exportButton).toHaveAttribute("aria-busy", "true");

  // Trigger a list invalidation whose refetch fails (503) so list verification is lost while export is in flight
  failNextClassroomList = true;
  const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
  await page.getByRole("row", { name: /CC-01/ }).click();
  await toolbar.getByRole("button", { name: "Xóa", exact: true }).click();
  const deleteDialog = page.getByRole("dialog");
  await deleteDialog.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(deleteDialog).toBeHidden();
  await expect(
    page.getByText("Không thể tải danh sách lớp học."),
  ).toBeVisible();

  // Release the held response, then await requestfinished/requestfailed of that exact request
  releaseExport();
  const settlement = await heldExportSettlement;
  await test.info().attach("held-export-request-settlement", {
    body: JSON.stringify({ url: heldExportRequest.url(), settlement }, null, 2),
    contentType: "application/json",
  });
  await expect(exportButton).toBeDisabled();
  await expect(exportButton).not.toHaveAttribute("aria-busy", "true");
  expect(downloadCount).toBe(0);
  await expect(
    page.getByText("Xuất tệp Excel lớp học thành công."),
  ).toHaveCount(0);
  expect(workbookRequests).toHaveLength(1);

  assertBrowser();
});

test("boundary probe: assignment pending year lookup does not drop a saved valid classroom before marker agreement (TC-09, TC-10)", async ({
  page,
}) => {
  await installUrlHistoryTracker(page);
  await installBrowserApiLog(page);
  let notifyYearRequested!: () => void;
  const yearRequested = new Promise<void>((resolve) => {
    notifyYearRequested = resolve;
  });
  let releaseYearLookup!: () => void;
  const yearLookupGate = new Promise<void>((resolve) => {
    releaseYearLookup = resolve;
  });

  const catalog = await stubCatalogApi(page);
  const oldYearId = catalog.academicYears[0].id;
  const currentYearId = catalog.academicYears[1].id;
  const validCurrentClassroomId = catalog.classrooms.find(
    (c) => c.academicYearId === currentYearId && c.classCode === "AN-01",
  )!.id;

  // Simulate current year transitioning from oldYearId -> currentYearId while /academic-years is still pending:
  // First /classrooms returns stale oldYearId marker/items; /academic-years is held and resolves with currentYearId.
  let holdYearLookup = true;
  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (
      holdYearLookup &&
      method === "GET" &&
      pathname === "/api/catalog/academic-years"
    ) {
      notifyYearRequested();
      await yearLookupGate;
    }
  });
  // Start with oldYearId designated so the first /classrooms response lacks validCurrentClassroomId
  catalog.setCurrentAcademicYearId(oldYearId);

  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

  const oldClassroomsMarker = catalog.computeYearScopeMarker(oldYearId);
  const oldClassroomsResponse = page.waitForResponse(
    (res) =>
      res.request().method() === "GET" &&
      new URL(res.url()).pathname === "/api/catalog/classrooms" &&
      res.status() === 200 &&
      res.headers()["eym-year-scope"] === oldClassroomsMarker,
  );

  await openApp(
    page,
    `/catechist-assignments?classroomId=${validCurrentClassroomId}`,
    {
      username: "restricted.pendingyear",
      isAdministrator: false,
      permissions: [
        { function: "ACADEMIC_YEAR", action: "VIEW" },
        { function: "CLASS", action: "VIEW" },
        { function: "DIVISION", action: "VIEW" },
        { function: "CATECHIST", action: "VIEW" },
        { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
      ],
    },
  );

  await yearRequested;
  // Synchronize on browser receiving the old classroom marker while /academic-years is still held
  await oldClassroomsResponse;
  await expect(page).toHaveURL(
    new RegExp(`classroomId=${validCurrentClassroomId}`),
  );
  expect(
    catalog.trace.some(
      (entry) =>
        entry.method === "GET" &&
        entry.pathname === "/api/catalog/catechist-assignments",
    ),
  ).toBe(false);

  // Switch server designation to currentYearId and release /academic-years so mismatch triggers recovery
  catalog.setCurrentAcademicYearId(currentYearId);
  holdYearLookup = false;
  releaseYearLookup();

  // After recovery settles on currentYearId, the saved valid current classroomId MUST still be preserved
  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(
    new RegExp(`classroomId=${validCurrentClassroomId}`),
  );
  await expect(page.getByRole("cell", { name: "CC-01", exact: true })).toHaveCount(0);

  const log = await readBrowserApiLog(page);
  await test.info().attach("assignment-pending-browser-api-log", {
    body: JSON.stringify(log, null, 2),
    contentType: "application/json",
  });
  const firstRead = expectFirstAssignmentReadAfterMarkerAgreement(
    log,
    catalog.computeYearScopeMarker(currentYearId),
  );
  expect(new URL(firstRead.pageUrl!).searchParams.get("classroomId")).toBe(validCurrentClassroomId);
  expect(new URLSearchParams(firstRead.search).get("classroomId")).toBe(validCurrentClassroomId);

  // Verify classroomId filter was never dropped throughout hold or recovery
  const assignmentUrls = (await readTrackedUrlHistory(page)).filter(
    (entry) => new URL(entry).pathname === "/catechist-assignments",
  );
  expect(assignmentUrls.length).toBeGreaterThanOrEqual(1);
  for (const entry of assignmentUrls) {
    expect(new URL(entry).searchParams.get("classroomId")).toBe(
      validCurrentClassroomId,
    );
  }

  assertBrowser();
});

test("boundary probe: A->B switch before first Assignments response preserves saved classroom, page 2, and newer search across held access recovery (TC-08, TC-10)", async ({
  browser,
}) => {
  // Part 1: observe both A lookup responses before releasing B assignment response; preserve classroomId + page=2.
  const page2Context = await browser.newContext();
  try {
    const page = await page2Context.newPage();
    await installUrlHistoryTracker(page);
    await installBrowserApiLog(page);
    const catalog = await stubCatalogApi(page);
    const yearAId = catalog.academicYears[0].id;
    const yearBId = catalog.academicYears[1].id;
    const yearAMarker = catalog.computeYearScopeMarker(yearAId);
    const yearBMarker = catalog.computeYearScopeMarker(yearBId);
    const classroomInBId = catalog.classrooms.find(
      (c) => c.academicYearId === yearBId && c.classCode === "AN-01",
    )!.id;

    // Seed 26 total assignments in classroomInBId so page 2 is valid at default pageSize=25.
    const existingInClassroom = catalog.assignments.filter(
      (a) => a.academicYearId === yearBId && a.classroomId === classroomInBId,
    ).length;
    for (let i = existingInClassroom; i < 26; i += 1) {
      const catechistId = `69000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
      catalog.catechists.push({
        id: catechistId,
        saintName: "Giuse",
        surnameAndMiddleName: "Nguyễn Văn",
        givenName: `Mở Rộng ${String(i + 1).padStart(2, "0")}`,
        dateOfBirth: "1998-01-01",
      });
      catalog.assignments.push({
        academicYearId: yearBId,
        classroomId: classroomInBId,
        catechistId,
      });
    }

    catalog.setCurrentAcademicYearId(yearAId);

    let notifyFirstAssignment!: (search: string) => void;
    const firstAssignmentRequested = new Promise<string>((resolve) => {
      notifyFirstAssignment = resolve;
    });
    let releaseFirstAssignment!: () => void;
    const firstAssignmentGate = new Promise<void>((resolve) => {
      releaseFirstAssignment = resolve;
    });

    let holdFirstAssignment = true;
    catalog.setBeforeRespond(async ({ method, pathname, search }) => {
      if (
        holdFirstAssignment &&
        method === "GET" &&
        pathname === "/api/catalog/catechist-assignments"
      ) {
        holdFirstAssignment = false;
        notifyFirstAssignment(search);
        await firstAssignmentGate;
      }
    });

    const yearALookupYear = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        new URL(res.url()).pathname === "/api/catalog/academic-years" &&
        res.status() === 200 &&
        res.headers()["eym-year-scope"] === yearAMarker,
    );
    const yearALookupClassrooms = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        new URL(res.url()).pathname === "/api/catalog/classrooms" &&
        res.status() === 200 &&
        res.headers()["eym-year-scope"] === yearAMarker,
    );

    const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

    await openApp(
      page,
      `/catechist-assignments?classroomId=${classroomInBId}&page=2`,
      {
        username: "restricted.ab.page2",
        isAdministrator: false,
        permissions: [
          { function: "ACADEMIC_YEAR", action: "VIEW" },
          { function: "CLASS", action: "VIEW" },
          { function: "DIVISION", action: "VIEW" },
          { function: "CATECHIST", action: "VIEW" },
          { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
        ],
      },
    );

    await Promise.all([yearALookupYear, yearALookupClassrooms]);
    const firstSearch = await firstAssignmentRequested;
    expect(new URLSearchParams(firstSearch).get("classroomId")).toBeNull();
    await expect(page).toHaveURL(
      new RegExp(`classroomId=${classroomInBId}.*page=2|page=2.*classroomId=${classroomInBId}`),
    );

    catalog.setCurrentAcademicYearId(yearBId);
    releaseFirstAssignment();

    await expect(page).toHaveURL(
      new RegExp(`classroomId=${classroomInBId}`),
    );
    await expect(page).toHaveURL(/page=2/);
    await expect(
      page.getByRole("navigation", { name: "Phân trang phân công giáo lý viên" }).getByText("26/26 Bản ghi"),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Đến trang" })).toHaveValue("2");

    // Verify filtered year-B assignment request followed agreeing year-B lookup responses.
    const log = await readBrowserApiLog(page);
    const filteredReqIndex = log.findIndex(
      (e) =>
        e.phase === "request" &&
        e.method === "GET" &&
        e.path === "/api/catalog/catechist-assignments" &&
        new URLSearchParams(e.search).get("classroomId") === classroomInBId,
    );
    expect(filteredReqIndex).toBeGreaterThanOrEqual(0);
    const beforeFiltered = log.slice(0, filteredReqIndex);
    expect(
      beforeFiltered.some(
        (e) =>
          e.phase === "response" &&
          e.path === "/api/catalog/academic-years" &&
          e.status === 200 &&
          e.marker === yearBMarker,
      ),
    ).toBe(true);
    expect(
      beforeFiltered.some(
        (e) =>
          e.phase === "response" &&
          e.path === "/api/catalog/classrooms" &&
          e.status === 200 &&
          e.marker === yearBMarker,
      ),
    ).toBe(true);

    // Saved classroomId and page=2 were never stripped during the A->B switch.
    const assignmentUrls = (await readTrackedUrlHistory(page)).filter(
      (entry) => new URL(entry).pathname === "/catechist-assignments",
    );
    for (const entry of assignmentUrls) {
      const parsed = new URL(entry);
      expect(parsed.searchParams.get("classroomId")).toBe(classroomInBId);
      expect(parsed.searchParams.get("page")).toBe("2");
    }

    assertBrowser();
  } finally {
    await page2Context.close();
  }

  // Part 2: hold recovery /api/access/me while user edits search; newer search must not be overwritten.
  const searchContext = await browser.newContext();
  try {
    const page = await searchContext.newPage();
    await installBrowserApiLog(page);
    const catalog = await stubCatalogApi(page);
    const yearAId = catalog.academicYears[0].id;
    const yearBId = catalog.academicYears[1].id;
    const yearAMarker = catalog.computeYearScopeMarker(yearAId);
    const yearBMarker = catalog.computeYearScopeMarker(yearBId);
    const classroomInBId = catalog.classrooms.find(
      (c) => c.academicYearId === yearBId && c.classCode === "AN-01",
    )!.id;

    catalog.setCurrentAcademicYearId(yearAId);

    let notifyFirstAssignment!: () => void;
    const firstAssignmentRequested = new Promise<void>((resolve) => {
      notifyFirstAssignment = resolve;
    });
    let releaseFirstAssignment!: () => void;
    const firstAssignmentGate = new Promise<void>((resolve) => {
      releaseFirstAssignment = resolve;
    });

    let holdFirstAssignment = true;
    catalog.setBeforeRespond(async ({ method, pathname }) => {
      if (
        holdFirstAssignment &&
        method === "GET" &&
        pathname === "/api/catalog/catechist-assignments"
      ) {
        holdFirstAssignment = false;
        notifyFirstAssignment();
        await firstAssignmentGate;
      }
    });

    let holdNextMe = false;
    let notifyRecoveryMe!: () => void;
    const recoveryMeRequested = new Promise<void>((resolve) => {
      notifyRecoveryMe = resolve;
    });
    let releaseRecoveryMe!: () => void;
    const recoveryMeGate = new Promise<void>((resolve) => {
      releaseRecoveryMe = resolve;
    });

    const yearALookupYear = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        new URL(res.url()).pathname === "/api/catalog/academic-years" &&
        res.status() === 200 &&
        res.headers()["eym-year-scope"] === yearAMarker,
    );
    const yearALookupClassrooms = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        new URL(res.url()).pathname === "/api/catalog/classrooms" &&
        res.status() === 200 &&
        res.headers()["eym-year-scope"] === yearAMarker,
    );

    const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

    await openApp(
      page,
      `/catechist-assignments?classroomId=${classroomInBId}`,
      {
        username: "restricted.ab.search",
        isAdministrator: false,
        permissions: [
          { function: "ACADEMIC_YEAR", action: "VIEW" },
          { function: "CLASS", action: "VIEW" },
          { function: "DIVISION", action: "VIEW" },
          { function: "CATECHIST", action: "VIEW" },
          { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
        ],
      },
    );

    // Intercept subsequent /api/access/me (recovery) after openApp has registered its access stub.
    await page.route("**/api/access/me", async (route) => {
      if (holdNextMe) {
        holdNextMe = false;
        notifyRecoveryMe();
        await recoveryMeGate;
      }
      await route.fallback();
    });

    await Promise.all([yearALookupYear, yearALookupClassrooms]);
    await firstAssignmentRequested;

    holdNextMe = true;
    catalog.setCurrentAcademicYearId(yearBId);
    releaseFirstAssignment();
    await recoveryMeRequested;

    // While recovery /api/access/me is held, user enters a new search query.
    const searchBox = page.getByRole("searchbox", { name: "Tìm kiếm phân công" });
    await searchBox.fill("An 01");
    await expect(page).toHaveURL(/q=An(\+|%20)01/);

    releaseRecoveryMe();

    await expect(
      page.getByRole("cell", { name: "AN-01", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`classroomId=${classroomInBId}`));
    await expect(page).toHaveURL(/q=An(\+|%20)01/);
    await expect(searchBox).toHaveValue("An 01");

    const log = await readBrowserApiLog(page);
    const filteredReqIndex = log.findIndex(
      (e) =>
        e.phase === "request" &&
        e.method === "GET" &&
        e.path === "/api/catalog/catechist-assignments" &&
        new URLSearchParams(e.search).get("classroomId") === classroomInBId,
    );
    expect(filteredReqIndex).toBeGreaterThanOrEqual(0);
    const beforeFiltered = log.slice(0, filteredReqIndex);
    expect(
      beforeFiltered.some(
        (e) =>
          e.phase === "response" &&
          e.path === "/api/catalog/academic-years" &&
          e.marker === yearBMarker,
      ),
    ).toBe(true);
    expect(
      beforeFiltered.some(
        (e) =>
          e.phase === "response" &&
          e.path === "/api/catalog/classrooms" &&
          e.marker === yearBMarker,
      ),
    ).toBe(true);

    assertBrowser();
  } finally {
    await searchContext.close();
  }
});

test("boundary probe: sustained assignment marker mismatch with held refreshed lookup triggers only one automatic /api/access/me (TC-10)", async ({
  page,
}) => {
  await installBrowserApiLog(page);
  const catalog = await stubCatalogApi(page);
  const yearAId = catalog.academicYears[0].id;
  const yearBId = catalog.academicYears[1].id;
  const yearAMarker = catalog.computeYearScopeMarker(yearAId);
  const yearBMarker = catalog.computeYearScopeMarker(yearBId);
  const classroomInBId = catalog.classrooms.find(
    (c) => c.academicYearId === yearBId && c.classCode === "AN-01",
  )!.id;

  catalog.setCurrentAcademicYearId(yearAId);
  // Sustained mismatch: lookups always report year A while assignments always report year B.
  catalog.setYearScopeHeaderOverride(({ pathname }) => {
    if (pathname === "/api/catalog/catechist-assignments") return yearBMarker;
    if (
      pathname === "/api/catalog/academic-years" ||
      pathname === "/api/catalog/classrooms"
    ) {
      return yearAMarker;
    }
    return undefined;
  });

  let classroomsCount = 0;
  let notifyHeldRefreshedClassrooms!: () => void;
  const heldRefreshedClassrooms = new Promise<void>((resolve) => {
    notifyHeldRefreshedClassrooms = resolve;
  });
  let releaseRefreshedClassrooms!: () => void;
  const refreshedClassroomsGate = new Promise<void>((resolve) => {
    releaseRefreshedClassrooms = resolve;
  });

  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (method === "GET" && pathname === "/api/catalog/classrooms") {
      classroomsCount += 1;
      if (classroomsCount === 2) {
        notifyHeldRefreshedClassrooms();
        await refreshedClassroomsGate;
      }
    }
  });

  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

  await openApp(
    page,
    `/catechist-assignments?classroomId=${classroomInBId}`,
    {
      username: "restricted.sustained.mismatch",
      isAdministrator: false,
      permissions: [
        { function: "ACADEMIC_YEAR", action: "VIEW" },
        { function: "CLASS", action: "VIEW" },
        { function: "DIVISION", action: "VIEW" },
        { function: "CATECHIST", action: "VIEW" },
        { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
      ],
    },
  );

  // Wait for the refreshed /classrooms lookup to be held after the single automatic recovery, then release it.
  await heldRefreshedClassrooms;
  releaseRefreshedClassrooms();

  // Recovery settles in mismatch error state without issuing a second automatic /api/access/me.
  await expect(
    page.getByText(
      "Phạm vi năm học đã thay đổi trong khi tải dữ liệu. Vui lòng thử lại.",
    ),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`classroomId=${classroomInBId}`));
  // Wait briefly to confirm no second automatic /api/access/me is fired.
  await page.waitForTimeout(300);

  const browserLog = await readBrowserApiLog(page);
  const firstAssignmentIdx = browserLog.findIndex(
    (e) =>
      e.phase === "request" &&
      e.method === "GET" &&
      e.path === "/api/catalog/catechist-assignments",
  );
  expect(firstAssignmentIdx).toBeGreaterThanOrEqual(0);
  const automaticRecoveryMeRequests = browserLog
    .slice(firstAssignmentIdx)
    .filter(
      (e) =>
        e.phase === "request" &&
        e.method === "GET" &&
        e.path === "/api/access/me",
    );
  expect(automaticRecoveryMeRequests).toHaveLength(1);

  assertBrowser();
});

test("boundary probe: assignment permitted year lookup 503 refetch hides cached year labels during held retry and reconnects without extra /api/access/me (TC-08, TC-10)", async ({
  page,
}) => {
  await installBrowserApiLog(page);
  const catalog = await stubCatalogApi(page);
  let yearLookupMode: "ok" | "hold-fail-503" | "hold-retry-ok" = "ok";
  let notifyHeldFailure!: () => void;
  const heldFailureRequested = new Promise<void>((resolve) => {
    notifyHeldFailure = resolve;
  });
  let releaseHeldFailure!: () => void;
  const heldFailureGate = new Promise<void>((resolve) => {
    releaseHeldFailure = resolve;
  });
  let notifyHeldRetry!: () => void;
  const heldRetryRequested = new Promise<void>((resolve) => {
    notifyHeldRetry = resolve;
  });
  let releaseHeldRetry!: () => void;
  const heldRetryGate = new Promise<void>((resolve) => {
    releaseHeldRetry = resolve;
  });

  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (method === "GET" && pathname === "/api/catalog/academic-years") {
      if (yearLookupMode === "hold-fail-503") {
        yearLookupMode = "ok";
        notifyHeldFailure();
        await heldFailureGate;
        return { status: 503 };
      }
      if (yearLookupMode === "hold-retry-ok") {
        yearLookupMode = "ok";
        notifyHeldRetry();
        await heldRetryGate;
      }
    }
  });

  let meCount = 0;
  page.on("request", (req) => {
    if (
      req.method().toUpperCase() === "GET" &&
      new URL(req.url()).pathname === "/api/access/me"
    ) {
      meCount += 1;
    }
  });

  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [
      {
        method: "GET",
        pathname: "/api/catalog/academic-years",
        status: 503,
        count: 1,
      },
    ],
  });

  await openApp(page, "/catechist-assignments", {
    username: "restricted.year503.heldretry",
    isAdministrator: false,
    permissions: [
      { function: "ACADEMIC_YEAR", action: "VIEW" },
      { function: "CLASS", action: "VIEW" },
      { function: "DIVISION", action: "VIEW" },
      { function: "CATECHIST", action: "VIEW" },
      { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
    ],
  });

  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("2026–2027", { exact: true }).first(),
  ).toBeVisible();
  const meCountAfterInitialLoad = meCount;

  // Baseline: verified rows, year label, and totals are all visible before the reconnect refetch.
  const paging = page.getByRole("navigation", {
    name: "Phân trang phân công giáo lý viên",
  });
  await expect(paging).toContainText("Bản ghi");
  await expect(page.getByRole("table")).toBeVisible();

  // Trigger same-session reconnect refetch -> hold the initial failing /academic-years response.
  const lookupRequestsBeforeReconnect = (await readBrowserApiLog(page)).filter(
    (e) =>
      e.phase === "request" &&
      e.method === "GET" &&
      e.path === "/api/catalog/academic-years",
  ).length;
  yearLookupMode = "hold-fail-503";
  const year503Promise = page.waitForResponse(
    (res) =>
      res.request().method() === "GET" &&
      new URL(res.url()).pathname === "/api/catalog/academic-years" &&
      res.status() === 503,
  );
  await page.evaluate(() => {
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
  });
  await heldFailureRequested;

  // Browser-observed: the reconnect lookup request is in flight and has not received any response yet.
  const heldLog = await readBrowserApiLog(page);
  const lookupRequests = heldLog.filter(
    (e) =>
      e.phase === "request" &&
      e.method === "GET" &&
      e.path === "/api/catalog/academic-years",
  );
  expect(lookupRequests).toHaveLength(lookupRequestsBeforeReconnect + 1);
  const heldLookupSeq = lookupRequests[lookupRequests.length - 1].seq;
  expect(
    heldLog.some((e) => e.seq === heldLookupSeq && e.phase !== "request"),
    "the reconnect year lookup must still be unanswered while held",
  ).toBe(false);

  // While the failing lookup is held (loading): totals, year label, and rows are hidden.
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText("2026–2027")).toHaveCount(0);
  await expect(paging).not.toContainText("Bản ghi");

  // Release the held 503 -> failure state also keeps totals, year label, and rows hidden.
  releaseHeldFailure();
  await year503Promise;

  await expect(
    page.getByText("Không thể tải danh sách phân công giáo lý viên."),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText("2026–2027")).toHaveCount(0);
  await expect(paging).not.toContainText("Bản ghi");

  // Click Retry while retried /academic-years 200 response is held -> cached rows/year labels remain hidden.
  yearLookupMode = "hold-retry-ok";
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await heldRetryRequested;
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText("2026–2027")).toHaveCount(0);
  await expect(paging).not.toContainText("Bản ghi");

  // Release retried 200 -> data and year labels return with zero additional /api/access/me calls.
  releaseHeldRetry();
  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("2026–2027", { exact: true }).first(),
  ).toBeVisible();
  await expect(paging).toContainText("Bản ghi");
  expect(meCount).toBe(meCountAfterInitialLoad);

  assertBrowser();
});

interface DebounceGateState {
  armed: number;
  pending: number;
  elapsedWhileHeld: number;
  cleared: number;
  fired: number;
}

interface DebounceGateWindow {
  __eymDebounceGate?: {
    hold(): void;
    release(): void;
    state(): DebounceGateState;
  };
}

// Page-side coordination for the 300 ms list search debounce (useListUrlState). While held, a debounce
// timer that elapses is parked instead of committing q to the URL; release() runs the parked callbacks.
// Clearing a timer (the app cancelling its debounce) removes it, so a lost debounce is observable.
async function installSearchDebounceGate(page: Page) {
  await page.addInitScript(() => {
    const nativeSetTimeout = window.setTimeout.bind(window);
    const nativeClearTimeout = window.clearTimeout.bind(window);
    let holding = false;
    let armed = 0;
    let elapsedWhileHeld = 0;
    let cleared = 0;
    let fired = 0;
    const pending = new Set<number>();
    const parked = new Map<number, () => void>();
    (window as unknown as DebounceGateWindow).__eymDebounceGate = {
      hold() {
        holding = true;
      },
      release() {
        holding = false;
        for (const [handle, run] of [...parked]) {
          parked.delete(handle);
          pending.delete(handle);
          fired += 1;
          run();
        }
      },
      state: () => ({
        armed,
        pending: pending.size,
        elapsedWhileHeld,
        cleared,
        fired,
      }),
    };
    window.setTimeout = ((
      handler: TimerHandler,
      timeout?: number,
      ...args: unknown[]
    ) => {
      if (!holding || typeof handler !== "function" || timeout !== 300) {
        return nativeSetTimeout(handler, timeout, ...args);
      }
      armed += 1;
      const handle: number = nativeSetTimeout(() => {
        if (holding) {
          elapsedWhileHeld += 1;
          parked.set(handle, () => handler(...args));
          return;
        }
        pending.delete(handle);
        fired += 1;
        handler(...args);
      }, timeout);
      pending.add(handle);
      return handle;
    }) as typeof window.setTimeout;
    window.clearTimeout = ((handle?: number) => {
      if (handle !== undefined) {
        if (pending.delete(handle)) cleared += 1;
        parked.delete(handle);
      }
      nativeClearTimeout(handle);
    }) as typeof window.clearTimeout;
  });
}

async function readSearchDebounceGate(page: Page): Promise<DebounceGateState> {
  return page.evaluate(
    () => (window as unknown as DebounceGateWindow).__eymDebounceGate!.state(),
  );
}

test("invalid saved classroom: verified cleanup commits pending search before its debounce fires (TC-08, TC-09)", async ({
  page,
}) => {
  await installUrlHistoryTracker(page);
  await installBrowserApiLog(page);
  await installSearchDebounceGate(page);
  const catalog = await stubCatalogApi(page);
  const currentYearId = catalog.academicYears[1].id;
  const historicalClassroomId = catalog.classrooms.find(
    (c) => c.academicYearId === catalog.academicYears[0].id,
  )!.id;
  // Seed 26 current-year assignments so the saved page=2 stays valid for the unfiltered read
  // (no list clamp can mask the classroom normalization).
  const currentClassroomId = catalog.classrooms.find(
    (c) => c.academicYearId === currentYearId && c.classCode === "AN-01",
  )!.id;
  const existingInClassroom = catalog.assignments.filter(
    (a) => a.academicYearId === currentYearId,
  ).length;
  for (let i = existingInClassroom; i < 26; i += 1) {
    const catechistId = `69000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
    catalog.catechists.push({
      id: catechistId,
      saintName: "Giuse",
      surnameAndMiddleName: "Nguyễn Văn",
      givenName: `Mở Rộng ${String(i + 1).padStart(2, "0")}`,
      dateOfBirth: "1998-01-01",
    });
    catalog.assignments.push({
      academicYearId: currentYearId,
      classroomId: currentClassroomId,
      catechistId,
    });
  }
  catalog.setCurrentAcademicYearId(currentYearId);

  let releaseAssignmentRead!: () => void;
  const assignmentReadGate = new Promise<void>((resolve) => {
    releaseAssignmentRead = resolve;
  });
  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (method === "GET" && pathname === "/api/catalog/catechist-assignments") {
      await assignmentReadGate;
    }
  });
  const assertBrowser = observeBrowser(page, { allowCatalogApi: true });

  await openApp(
    page,
    `/catechist-assignments?classroomId=${historicalClassroomId}&page=2`,
    {
      username: "restricted.invalid.debounce",
      isAdministrator: false,
      permissions: [
        { function: "ACADEMIC_YEAR", action: "VIEW" },
        { function: "CLASS", action: "VIEW" },
        { function: "DIVISION", action: "VIEW" },
        { function: "CATECHIST", action: "VIEW" },
        { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
      ],
    },
  );

  // Browser-observed: the unfiltered assignment read is in flight and unanswered.
  await page.waitForFunction(() =>
    (
      (window as unknown as { __eymApiLog?: { phase: string; path?: string }[] })
        .__eymApiLog ?? []
    ).some(
      (e) =>
        e.phase === "request" && e.path === "/api/catalog/catechist-assignments",
    ),
  );
  const heldLog = await readBrowserApiLog(page);
  const heldRead = heldLog.find(
    (e) =>
      e.phase === "request" &&
      e.method === "GET" &&
      e.path === "/api/catalog/catechist-assignments",
  )!;
  expect(new URLSearchParams(heldRead.search).get("classroomId")).toBeNull();
  expect(
    heldLog.some(
      (e) =>
        e.path === "/api/catalog/catechist-assignments" &&
        e.phase !== "request",
    ),
    "the assignment read must still be unanswered when the user types",
  ).toBe(false);

  // Type the new search and keep its debounce commit parked until the normalization has happened.
  const searchBox = page.getByRole("searchbox", { name: "Tìm kiếm phân công" });
  await page.evaluate(() =>
    (window as unknown as DebounceGateWindow).__eymDebounceGate!.hold(),
  );
  await searchBox.fill("An 01");
  await expect(searchBox).toHaveValue("An 01");
  await page.waitForFunction(
    () =>
      (window as unknown as DebounceGateWindow).__eymDebounceGate!.state()
        .armed >= 1,
  );
  const debounceBeforeResponse = await readSearchDebounceGate(page);
  expect(debounceBeforeResponse.pending).toBeGreaterThan(0);
  expect(debounceBeforeResponse.fired).toBe(0);
  const pendingUrl = new URL(page.url());
  expect(pendingUrl.searchParams.get("classroomId")).toBe(historicalClassroomId);
  expect(pendingUrl.searchParams.get("page")).toBe("2");
  expect(pendingUrl.searchParams.get("q")).toBeNull();
  releaseAssignmentRead();
  await page.waitForFunction(() =>
    (
      (window as unknown as { __eymApiLog?: { phase: string; path?: string; status?: number }[] })
        .__eymApiLog ?? []
    ).some(
      (e) =>
        e.phase === "response" &&
        e.path === "/api/catalog/catechist-assignments" &&
        e.status === 200,
    ),
  );

  // Normalization removes the genuinely invalid classroom and resets the saved page...
  await expect(page).not.toHaveURL(/classroomId=/);
  await expect(page).not.toHaveURL(/page=/);
  // ...and the app has committed that location: it cancelled the debounce timer of the pre-normalization
  // render (page-observed clearTimeout), so the next read of the search box is post-commit.
  await expect
    .poll(async () => (await readSearchDebounceGate(page)).cleared)
    .toBeGreaterThan(debounceBeforeResponse.cleared);
  // ...without discarding the text the user typed.
  await expect(searchBox).toHaveValue("An 01");
  // The URL cleanup itself must commit q while the debounce callback is still held.
  await expect(page).toHaveURL(/q=An(\+|%20)01/);
  expect((await readSearchDebounceGate(page)).fired).toBe(0);
  const committed = new URL(page.url());
  expect(committed.searchParams.get("q")).toBe("An 01");
  expect(committed.searchParams.get("classroomId")).toBeNull();
  expect(committed.searchParams.get("page")).toBeNull();
  await page.evaluate(() =>
    (window as unknown as DebounceGateWindow).__eymDebounceGate!.release(),
  );
  await expect(searchBox).toHaveValue("An 01");
  await expect(
    page.getByRole("cell", { name: "AN-01", exact: true }).first(),
  ).toBeVisible();

  await expect(
    page.getByRole("textbox", { name: "Đến trang" }),
  ).toHaveValue("1");

  // The invalid classroom never reached the server and never returned to the URL.
  const log = await readBrowserApiLog(page);
  for (const entry of log.filter(
    (e) =>
      e.phase === "request" &&
      e.method === "GET" &&
      e.path === "/api/catalog/catechist-assignments",
  )) {
    expect(new URLSearchParams(entry.search).get("classroomId")).toBeNull();
  }
  const afterNormalization = (await readTrackedUrlHistory(page)).filter(
    (entry) => new URL(entry).pathname === "/catechist-assignments",
  );
  const stripIndex = afterNormalization.findIndex(
    (entry) => new URL(entry).searchParams.get("classroomId") === null,
  );
  expect(stripIndex).toBeGreaterThanOrEqual(0);
  for (const entry of afterNormalization.slice(stripIndex)) {
    expect(new URL(entry).searchParams.get("classroomId")).toBeNull();
  }

  assertBrowser();
});

const reconnectCases = [
  { view: "Academic Years", path: "/academic-years", held: "academic-years" },
  { view: "Academic Years", path: "/academic-years", held: "classrooms" },
  { view: "Academic Years with year view only", path: "/academic-years", held: "academic-years" },
  { view: "Dashboard", path: "/", held: "classrooms" },
  { view: "Divisions", path: "/divisions", held: "classrooms" },
] as const;

for (const { view, path, held } of reconnectCases) {
  test(`reconnect freshness: ${view} hides stale scope while ${held} is held (TC-10)`, async ({ page }) => {
    const catalog = await stubCatalogApi(page);
    const yearA = catalog.academicYears[1];
    const yearB = catalog.academicYears[0];
    const division = catalog.divisions[0];
    const yearViewOnly = view === "Academic Years with year view only";
    const readsYears = path === "/academic-years";
    const readsBoth = readsYears && !yearViewOnly;
    const divisionRow = page.getByRole("row").filter({
      has: page.getByRole("cell", { name: division.name, exact: true }),
    });
    const metric = page.getByRole("region", { name: "Lớp học", exact: true });
    const yearRow = (name: string) =>
      page.getByRole("row").filter({
        has: page.getByRole("checkbox", { name: `Chọn ${name}`, exact: true }),
      });
    const oldValue = readsYears
      ? yearRow(yearA.name)
      : path === "/"
        ? metric.getByText("10", { exact: true })
        : divisionRow.getByRole("cell", { name: "2", exact: true });
    const newValue = readsYears
      ? yearRow(yearB.name)
      : path === "/"
        ? metric.getByText("12", { exact: true })
        : divisionRow.getByRole("cell", { name: "3", exact: true });

    await openApp(page, path, {
      username: "restricted.reconnect",
      isAdministrator: false,
      permissions: [
        ...(readsYears ? [{ function: "ACADEMIC_YEAR", action: "VIEW" }] : []),
        ...(!yearViewOnly ? [{ function: "CLASS", action: "VIEW" }] : []),
        ...(path === "/divisions" ? [{ function: "DIVISION", action: "VIEW" }] : []),
      ],
    });
    await expect(oldValue).toBeVisible();
    if (readsBoth) {
      await expect(oldValue.getByRole("cell", { name: "10", exact: true })).toBeVisible();
    }

    const heldPath = `/api/catalog/${held}`;
    const otherPath = `/api/catalog/${held === "academic-years" ? "classrooms" : "academic-years"}`;
    const heldStarted = page.waitForRequest(
      (request) => request.method() === "GET" && new URL(request.url()).pathname === heldPath,
    );
    const markerB = catalog.computeYearScopeMarker(yearB.id);
    const otherSettled = readsBoth
      ? page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === otherPath &&
            response.headers()["eym-year-scope"] === markerB,
        )
      : Promise.resolve(null);
    let releaseOther!: () => void;
    const otherGate = new Promise<void>((resolve) => {
      releaseOther = resolve;
    });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    catalog.setBeforeRespond(async ({ method, pathname }) => {
      if (method !== "GET") return;
      if (pathname === heldPath) await gate;
      if (readsBoth && pathname === otherPath) await otherGate;
    });
    catalog.setCurrentAcademicYearId(yearB.id);
    try {
      await page.evaluate(() => {
        window.dispatchEvent(new Event("offline"));
        window.dispatchEvent(new Event("online"));
      });
      await heldStarted;
      await expect(oldValue).toHaveCount(0, { timeout: 1500 });
      releaseOther();
      const otherResponse = await otherSettled;
      if (otherResponse) {
        expect(await otherResponse.finished()).toBeNull();
        await expect(page.getByRole("status", { name: "Đang tải" })).toBeVisible();
        await expect(oldValue).toHaveCount(0);
        await expect(newValue).toHaveCount(0);
      }
      if (path === "/divisions") await expect(divisionRow).toBeVisible();
    } finally {
      releaseOther();
      release();
    }
    await expect(newValue).toBeVisible();
    await expect(oldValue).toHaveCount(0);
    if (readsBoth) {
      await expect(newValue.getByRole("cell", { name: "12", exact: true })).toBeVisible();
    }
    if (!readsYears) {
      expect(catalog.trace.some((request) => request.pathname === "/api/catalog/academic-years")).toBe(false);
    }
    if (yearViewOnly) {
      expect(catalog.trace.some((request) => request.pathname === "/api/catalog/classrooms")).toBe(false);
    }
  });
}

test("settled mismatched Year and count markers suppress year B until recovery", async ({ page }) => {
  const catalog = await stubCatalogApi(page);
  const yearA = catalog.academicYears[1];
  const yearB = catalog.academicYears[0];
  const yearRow = (name: string) => page.getByRole("row").filter({ has: page.getByRole("checkbox", { name: `Chọn ${name}`, exact: true }) });
  await openApp(page, "/academic-years", {
    username: "restricted.mismatch",
    isAdministrator: false,
    permissions: [
      { function: "ACADEMIC_YEAR", action: "VIEW" },
      { function: "CLASS", action: "VIEW" },
    ],
  });
  await expect(yearRow(yearA.name).getByRole("cell", { name: "10", exact: true })).toBeVisible();
  const markerA = catalog.computeYearScopeMarker(yearA.id);
  catalog.setCurrentAcademicYearId(yearB.id);
  catalog.setYearScopeHeaderOverride(({pathname}) => pathname === "/api/catalog/classrooms" ? markerA : undefined);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
  });
  const retry = page.getByRole("button", { name: "Thử lại", exact: true });
  await expect(retry).toBeVisible();
  await expect(yearRow(yearA.name)).toHaveCount(0);
  await expect(yearRow(yearB.name)).toHaveCount(0);
  catalog.setYearScopeHeaderOverride(undefined);
  await retry.click();
  await expect(yearRow(yearB.name).getByRole("cell", { name: "12", exact: true })).toBeVisible();
});

