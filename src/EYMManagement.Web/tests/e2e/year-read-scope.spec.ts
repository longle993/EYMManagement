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

const yearsPagePath = "/api/catalog/academic-years/paged";
const currentYearPath = "/api/catalog/academic-years/current";
const classroomsPagePath = "/api/catalog/classrooms/paged";

function assignmentPage(yearId: string) {
  return "/api/catalog/academic-years/" + yearId + "/catechist-assignments/paged";
}

function isAssignmentPage(path: string | undefined) {
  return path !== undefined && /^\/api\/catalog\/academic-years\/[^/]+\/catechist-assignments\/paged$/.test(path);
}

function gate() {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  return { pending, release };
}

const assignmentGrants = [
  { function: "ACADEMIC_YEAR", action: "VIEW" },
  { function: "CLASS", action: "VIEW" },
  { function: "CATECHIST", action: "VIEW" },
  { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
];

async function reconnect(page: Page) {
  await page.evaluate(() => {
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
  });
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

  // An obsolete URL must never dispatch an assignment request for the historical year or classroom.
  catalog.trace.length = 0;
  await page.goto(
    `/catechist-assignments?academicYearId=${historicalYearId}&classroomId=${historicalClassroomId}`,
  );
  await expect(
    page.getByRole("heading", { name: "Phân công giáo lý viên", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: /CC-2501/ })).toHaveCount(0);

  expect(
    catalog.trace.some((entry) =>
      isAssignmentPage(entry.pathname) &&
        (entry.pathname === assignmentPage(historicalYearId) ||
          new URLSearchParams(entry.search).get("classroomId") === historicalClassroomId),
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
      catalog.trace.some((e) => e.pathname.startsWith("/api/catalog/academic-years")),
    ).toBe(false);
    expect(
      catalog.trace.some((e) => e.pathname.startsWith("/api/catalog/divisions")),
    ).toBe(false);

    // Dashboard shows restricted current-year classroom count (10, not 32) without year lookup
    await page.goto("/");
    const classroomsWidget = page.getByRole("region", {
      name: "Lớp học",
      exact: true,
    });
    await expect(classroomsWidget).toContainText("10");
    expect(
      catalog.trace.some((e) => e.pathname.startsWith("/api/catalog/academic-years")),
    ).toBe(false);

    assertBrowser();
  } finally {
    await classContext.close();
  }

  // 2) An assignment viewer without a permitted year gets guidance without a collection read.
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
    await expect(page.locator("main").getByText(/không thể xác định.*năm học|không có quyền xem năm học|mở.*lớp học/i).first()).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    expect(catalog.trace.filter(({ pathname }) =>
      /\/api\/catalog\/(?:academic-years|classrooms|divisions|catechists)(?:\/|$)/.test(pathname) ||
      pathname === "/api/catalog/catechist-assignments",
    )).toEqual([]);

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

  // 2) A division viewer may open details without requesting a denied classroom count.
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
    await expect(auNhiRow.getByRole("cell", { name: "—", exact: true })).toHaveCount(0);
    await auNhiRow.click();
    await page.getByRole("button", { name: "Xem", exact: true }).click();
    await expect(page.getByRole("dialog").getByText("Ấu nhi", { exact: true })).toBeVisible();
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
    if (method === "GET" && pathname === currentYearPath) {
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
        method: "DELETE",
        pathname: `/api/catalog/classrooms/${targetClassroom.id}`,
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

test("restricted Assignment URL verifies its current classroom and omits obsolete filters (TC-02, TC-10)", async ({ page }) => {
  await installBrowserApiLog(page);
  const catalog = await stubCatalogApi(page);
  const [oldYear, year] = catalog.academicYears;
  const room = catalog.classrooms.find((item) => item.academicYearId === year.id && item.classCode === "AN-01")!;
  const delayed = gate();
  let requested = false;
  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (method === "GET" && pathname === currentYearPath) {
      requested = true;
      await delayed.pending;
    }
  });
  const query = new URLSearchParams({
    academicYearId: oldYear.id, classroomId: room.id, page: "2",
    q: "obsolete", sort: "unsupported",
  });
  try {
    await openApp(page, "/catechist-assignments?" + query, {
      username: "restricted.assignurl", isAdministrator: false, permissions: assignmentGrants,
    });
    await expect.poll(() => requested).toBe(true);
    expect((await readBrowserApiLog(page)).filter(({ path }) => isAssignmentPage(path))).toEqual([]);
  } finally {
    delayed.release();
  }
  await expect(page.getByRole("cell", { name: room.classCode, exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "CC-01", exact: true })).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Tìm kiếm phân công" })).toHaveCount(0);
  const log = await readBrowserApiLog(page);
  const first = log.findIndex((entry) => entry.phase === "request" && isAssignmentPage(entry.path));
  expect(first).toBeGreaterThan(0);
  expect(log.slice(0, first)).toContainEqual(expect.objectContaining({
    phase: "response", path: currentYearPath, status: 200,
  }));
  expect(log[first].path).toBe(assignmentPage(year.id));
  const params = new URLSearchParams(log[first].search);
  expect(params.get("classroomId")).toBe(room.id);
  expect(params.get("page")).toBe("1");
  expect(params.has("q")).toBe(false);
  expect(params.has("sort")).toBe(false);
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
      pathname === currentYearPath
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
        pathname: currentYearPath,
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
      new URL(res.url()).pathname === currentYearPath &&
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
  await page.getByRole("row", { name: /CC-02/ }).click();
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

test("a saved classroom survives a delayed current-year verification (TC-02, TC-10)", async ({ page }) => {
  await installUrlHistoryTracker(page);
  const catalog = await stubCatalogApi(page);
  const [oldYear, year] = catalog.academicYears;
  const room = catalog.classrooms.find((item) => item.academicYearId === year.id && item.classCode === "AN-01")!;
  catalog.setCurrentAcademicYearId(oldYear.id);
  const delayed = gate();
  let requested = false;
  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (method === "GET" && pathname === currentYearPath) {
      requested = true;
      await delayed.pending;
    }
  });
  try {
    await openApp(page, "/catechist-assignments?classroomId=" + room.id, {
      username: "restricted.pendingyear", isAdministrator: false, permissions: assignmentGrants,
    });
    await expect.poll(() => requested).toBe(true);
    await expect(page).toHaveURL(new RegExp("classroomId=" + room.id));
    expect(catalog.trace.filter(({ pathname }) => isAssignmentPage(pathname))).toEqual([]);
    catalog.setCurrentAcademicYearId(year.id);
  } finally {
    delayed.release();
  }
  await expect(page.getByRole("cell", { name: room.classCode, exact: true })).toBeVisible();
  const request = catalog.trace.find(({ pathname }) => isAssignmentPage(pathname))!;
  expect(request.pathname).toBe(assignmentPage(year.id));
  expect(new URLSearchParams(request.search).get("classroomId")).toBe(room.id);
  const entries = (await readTrackedUrlHistory(page)).map((entry) => new URL(entry))
    .filter((url) => url.pathname === "/catechist-assignments");
  expect(entries.length).toBeGreaterThan(0);
  expect(entries.every((url) => url.searchParams.get("classroomId") === room.id)).toBe(true);
});

test("an old assignment page settling after a year change stays hidden (TC-02, TC-10)", async ({ page }) => {
  const catalog = await stubCatalogApi(page);
  const [oldYear, year] = catalog.academicYears;
  const oldAssignment = catalog.assignments.find((item) => item.academicYearId === oldYear.id)!;
  const oldRoom = catalog.classrooms.find((item) => item.id === oldAssignment.classroomId)!;
  const delayed = gate();
  const oldRequested = gate();
  let settleOldPage!: Promise<RequestSettlement>;
  catalog.setCurrentAcademicYearId(oldYear.id);
  await page.route((url) => url.pathname === assignmentPage(oldYear.id), async (route) => {
    settleOldPage = trackRequestSettlement(page, route.request());
    oldRequested.release();
    await delayed.pending;
    await route.fulfill({
      headers: { "EYM-Year-Scope": catalog.computeYearScopeMarker(oldYear.id) },
      json: { items: [oldAssignment], page: 1, pageSize: 25, totalCount: 1 },
    });
  });
  try {
    await openApp(page, "/catechist-assignments", {
      username: "restricted.assignment.switch", isAdministrator: false, permissions: assignmentGrants,
    });
    await oldRequested.pending;
    catalog.setCurrentAcademicYearId(year.id);
    await reconnect(page);
    await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toBeVisible();
    expect(catalog.trace.some(({ pathname, yearScopeHeader }) =>
      pathname === assignmentPage(year.id) && yearScopeHeader === catalog.computeYearScopeMarker(year.id),
    )).toBe(true);
  } finally {
    delayed.release();
  }
  const settlement = await settleOldPage;
  expect(settlement.kind === "finished" || /ERR_ABORTED/.test(settlement.errorText)).toBe(true);
  await expect(page.getByRole("cell", { name: oldRoom.classCode, exact: true })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toBeVisible();
});

test("a sustained assignment page marker mismatch triggers one automatic access refresh (TC-10)", async ({ page }) => {
  await installBrowserApiLog(page);
  const catalog = await stubCatalogApi(page);
  const [otherYear, year] = catalog.academicYears;
  const path = assignmentPage(year.id);
  const mismatchedMarker = catalog.computeYearScopeMarker(otherYear.id);
  catalog.setYearScopeHeaderOverride(({ pathname }) => pathname === path ? mismatchedMarker : undefined);
  await openApp(page, "/catechist-assignments", {
    username: "restricted.assignment.marker", isAdministrator: false, permissions: assignmentGrants,
  });
  await expect(page.getByText(/phạm vi năm học đã thay đổi/i)).toBeVisible();
  const log = await readBrowserApiLog(page);
  const firstPage = log.findIndex((entry) => entry.phase === "request" && entry.path === path);
  expect(firstPage).toBeGreaterThanOrEqual(0);
  expect(log.slice(firstPage).filter(({ phase, path }) =>
    phase === "request" && path === "/api/access/me",
  )).toHaveLength(1);
  expect(catalog.trace.filter(({ pathname, yearScopeHeader }) =>
    pathname === path && yearScopeHeader === mismatchedMarker,
  ).length).toBeGreaterThanOrEqual(1);
  await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toHaveCount(0);
  const retry = page.getByRole("button", { name: "Thử lại", exact: true });
  await expect(retry).toBeVisible();
  catalog.setYearScopeHeaderOverride(undefined);
  await retry.click();
  await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toBeVisible();
});

test("a failed current-year reconnect hides cached assignments until an authorized retry (TC-02, TC-10)", async ({ page }) => {
  const catalog = await stubCatalogApi(page);
  const heldFailure = gate();
  const heldRetry = gate();
  let state: "initial" | "fail" | "retry" = "initial";
  let heldFailureStarted = false;
  let heldRetryStarted = false;
  catalog.setBeforeRespond(async ({ method, pathname }) => {
    if (method !== "GET" || pathname !== currentYearPath) return;
    if (state === "fail") {
      heldFailureStarted = true;
      await heldFailure.pending;
      return { status: 503 };
    }
    if (state === "retry") {
      heldRetryStarted = true;
      await heldRetry.pending;
    }
  });
  const assertBrowser = observeBrowser(page, {
    allowCatalogApi: true,
    expectedHttpErrors: [{ method: "GET", pathname: currentYearPath, status: 503, count: 1 }],
  });
  const access = await stubAccessApi(page);
  await openApp(page, "/catechist-assignments", {
    username: "restricted.assignment.retry", isAdministrator: false, permissions: assignmentGrants,
  });
  const row = page.getByRole("cell", { name: "AN-01", exact: true });
  await expect(row).toBeVisible();
  const before = access.trace.filter(({ endpoint }) => endpoint === "me").length;
  try {
    state = "fail";
    await reconnect(page);
    await expect.poll(() => heldFailureStarted).toBe(true);
    await expect(row).toHaveCount(0);
    heldFailure.release();
    const retry = page.getByRole("button", { name: "Thử lại", exact: true });
    await expect(retry).toBeVisible();
    await expect(row).toHaveCount(0);
    state = "retry";
    await retry.click();
    await expect.poll(() => heldRetryStarted).toBe(true);
    await expect(row).toHaveCount(0);
  } finally {
    heldFailure.release();
    heldRetry.release();
  }
  await expect(row).toBeVisible();
  expect(access.trace.filter(({ endpoint }) => endpoint === "me")).toHaveLength(before);
  assertBrowser();
});

test("a paged assignment filter resolves authorized labels without obsolete search (TC-01, TC-02)", async ({ page }) => {
  const catalog = await stubCatalogApi(page);
  const year = catalog.academicYears[1];
  const room = catalog.classrooms.find((item) => item.academicYearId === year.id && item.classCode === "AN-01")!;
  const initial = catalog.assignments.find((item) => item.classroomId === room.id)!;
  for (let index = 1; index < 26; index += 1) {
    const id = "69000000-0000-4000-8000-" + String(index).padStart(12, "0");
    catalog.catechists.push({
      id, saintName: null, surnameAndMiddleName: "Routed", givenName: "Catechist " + index,
      dateOfBirth: "1998-01-01",
    });
    catalog.assignments.push({ ...initial, catechistId: id });
  }
  const query = new URLSearchParams({ classroomId: room.id, page: "2", q: "obsolete", sort: "descending" });
  await openApp(page, "/catechist-assignments?" + query, {
    username: "restricted.assignment.paged", isAdministrator: false, permissions: assignmentGrants,
  });
  await expect(page.getByRole("navigation", { name: "Phân trang phân công giáo lý viên" })).toContainText("26/26");
  await expect(page.getByRole("cell", { name: "AN-01", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "CC-01", exact: true })).toHaveCount(0);
  const reads = catalog.trace.filter(({ pathname }) => isAssignmentPage(pathname));
  expect(reads[0].pathname).toBe(assignmentPage(year.id));
  const params = new URLSearchParams(reads[0].search);
  expect(params.get("page")).toBe("2");
  expect(params.get("classroomId")).toBe(room.id);
  expect(params.has("q")).toBe(false);
  expect(params.has("sort")).toBe(false);
});

test("a late catechist option reply cannot restore a replaced assignment search (TC-01, TC-10)", async ({ page }) => {
  const catalog = await stubCatalogApi(page);
  const [earlier, later] = catalog.catechists;
  earlier.givenName = "Delayed option";
  later.givenName = "New option";
  const held = gate();
  const seen = gate();
  let settle!: Promise<RequestSettlement>;
  await page.route((url) =>
    url.pathname === "/api/catalog/catechists/paged" &&
    url.searchParams.get("q") === earlier.givenName,
  async (route) => {
    settle = trackRequestSettlement(page, route.request());
    seen.release();
    await held.pending;
    await route.fulfill({ json: { items: [earlier], page: 1, pageSize: 25, totalCount: 1 } });
  });
  await openApp(page, "/catechist-assignments");
  const picker = page.getByRole("button", { name: "Giáo lý viên", exact: true });
  await picker.click();
  const search = page.getByRole("combobox", { name: "Tìm lựa chọn" });
  const option = page.getByRole("option", { name: /New option/ });
  try {
    await search.fill(earlier.givenName);
    await seen.pending;
    await search.fill(later.givenName);
    await expect(option).toBeVisible();
  } finally {
    held.release();
  }
  const settlement = await settle;
  expect(settlement.kind === "finished" || /ERR_ABORTED/.test(settlement.errorText)).toBe(true);
  await expect(page.getByRole("option", { name: /Delayed option/ })).toHaveCount(0);
  await option.click();
  await expect(page).toHaveURL(new RegExp("catechistId=" + later.id));
  await expect.poll(() => {
    const pageRead = catalog.trace.filter(({ pathname }) => isAssignmentPage(pathname)).at(-1);
    return pageRead ? new URLSearchParams(pageRead.search).get("catechistId") : null;
  }).toBe(later.id);
});

const reconnectCases = [
  { name: "Academic Years with year view only", route: "/academic-years", dependency: yearsPagePath },
  { name: "Academic Years with classroom view", route: "/academic-years", dependency: yearsPagePath },
  { name: "Dashboard", route: "/", dependency: classroomsPagePath },
  { name: "Division detail", route: "/divisions", dependency: classroomsPagePath },
] as const;

for (const scenario of reconnectCases) {
  test(scenario.name + " hides old scope while its paged read reconnects (TC-03, TC-10)", async ({ page }) => {
    const catalog = await stubCatalogApi(page);
    const [newYear, oldYear] = catalog.academicYears;
    const division = catalog.divisions[0];
    const years = scenario.route === "/academic-years";
    const dashboard = scenario.route === "/";
    await openApp(page, scenario.route, {
      username: "restricted.reconnect", isAdministrator: false,
      permissions: years
        ? [
            { function: "ACADEMIC_YEAR", action: "VIEW" },
            ...(scenario.name === "Academic Years with classroom view" ? [{ function: "CLASS", action: "VIEW" }] : []),
          ]
        : [
            { function: "CLASS", action: "VIEW" },
            ...(!dashboard ? [{ function: "DIVISION", action: "VIEW" }] : []),
          ],
    });
    if (scenario.route === "/divisions") {
      const row = page.getByRole("row").filter({ hasText: division.name });
      await expect(row.getByRole("cell", { name: "2", exact: true })).toHaveCount(0);
      await row.click();
      await page.getByRole("button", { name: "Xem", exact: true }).click();
    }
    const content = dashboard
      ? page.getByRole("region", { name: "Lớp học", exact: true })
      : page.getByRole("dialog");
    const oldValue = years
      ? page.getByRole("row").filter({ hasText: oldYear.name })
      : content.getByText(dashboard ? "10" : "2", { exact: true });
    const newValue = years
      ? page.getByRole("row").filter({ hasText: newYear.name })
      : content.getByText(dashboard ? "12" : "3", { exact: true });
    await expect(oldValue).toBeVisible();

    const requested = gate();
    const delayed = gate();
    catalog.setBeforeRespond(async ({ method, pathname }) => {
      if (method === "GET" && pathname === scenario.dependency) {
        requested.release();
        await delayed.pending;
      }
    });
    catalog.setCurrentAcademicYearId(newYear.id);
    try {
      await reconnect(page);
      await requested.pending;
      await expect(oldValue).toHaveCount(0);
      await expect(newValue).toHaveCount(0);
    } finally {
      delayed.release();
    }
    await expect(newValue).toBeVisible();
    await expect(oldValue).toHaveCount(0);
    expect(catalog.trace.filter(({ pathname }) => pathname === scenario.dependency).at(-1)?.yearScopeHeader)
      .toBe(catalog.computeYearScopeMarker(newYear.id));
    if (years) {
      expect(catalog.trace.filter(({ pathname }) => pathname === classroomsPagePath)).toEqual([]);
    } else {
      expect(catalog.trace.filter(({ pathname }) => pathname.startsWith("/api/catalog/academic-years"))).toEqual([]);
    }
  });
}

test("a mismatched academic-year detail count stays hidden until its scope is verified (TC-03, TC-10)", async ({ page }) => {
  const catalog = await stubCatalogApi(page);
  const [otherYear, year] = catalog.academicYears;
  const wrongMarker = catalog.computeYearScopeMarker(otherYear.id);
  catalog.setYearScopeHeaderOverride(({ pathname }) => pathname === classroomsPagePath ? wrongMarker : undefined);
  await openApp(page, "/academic-years", {
    username: "restricted.detail.marker", isAdministrator: false,
    permissions: [{ function: "ACADEMIC_YEAR", action: "VIEW" }, { function: "CLASS", action: "VIEW" }],
  });
  const row = page.getByRole("row").filter({ hasText: year.name });
  await expect(row.getByRole("cell", { name: "10", exact: true })).toHaveCount(0);
  await row.click();
  await page.getByRole("button", { name: "Xem", exact: true }).click();
  const detail = page.getByRole("dialog");
  const retry = detail.getByRole("button", { name: "Thử lại", exact: true });
  await expect(retry).toBeVisible();
  await expect(detail.getByText("10", { exact: true })).toHaveCount(0);
  expect(catalog.trace.some(({ pathname, yearScopeHeader }) =>
    pathname === classroomsPagePath && yearScopeHeader === wrongMarker,
  )).toBe(true);
  catalog.setYearScopeHeaderOverride(undefined);
  await retry.click();
  await expect(detail.getByText("10", { exact: true })).toBeVisible();
  const count = catalog.trace.filter(({ pathname }) => pathname === classroomsPagePath).at(-1)!;
  expect(Object.fromEntries(new URLSearchParams(count.search))).toMatchObject({
    page: "1", pageSize: "1", academicYearId: year.id,
  });
  expect(count.yearScopeHeader).toBe(catalog.computeYearScopeMarker(year.id));
});
