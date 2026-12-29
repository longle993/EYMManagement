import { createHash } from "node:crypto";
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { startCutoverHttpsFixture } from "./https-fixture.mjs";

const XLSX_MEDIA =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function appendRowToBlankXlsx(
  blankZip: Buffer,
  rowIndex: number,
  cells: Record<string, string>,
): Buffer {
  let eocdOffset = -1;
  for (let i = blankZip.length - 22; i >= Math.max(0, blankZip.length - 65557); i--) {
    if (blankZip.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("Invalid XLSX archive: missing EOCD.");

  const entryCount = blankZip.readUInt16LE(eocdOffset + 10);
  let cdPos = blankZip.readUInt32LE(eocdOffset + 16);
  const entries: { name: string; data: Buffer }[] = [];

  for (let i = 0; i < entryCount; i++) {
    if (blankZip.readUInt32LE(cdPos) !== 0x02014b50) {
      throw new Error("Invalid XLSX archive: corrupt central directory.");
    }
    const method = blankZip.readUInt16LE(cdPos + 10);
    const compressedSize = blankZip.readUInt32LE(cdPos + 20);
    const nameLen = blankZip.readUInt16LE(cdPos + 28);
    const extraLen = blankZip.readUInt16LE(cdPos + 30);
    const commentLen = blankZip.readUInt16LE(cdPos + 32);
    const localOffset = blankZip.readUInt32LE(cdPos + 42);
    const name = blankZip.subarray(cdPos + 46, cdPos + 46 + nameLen).toString("utf8");
    cdPos += 46 + nameLen + extraLen + commentLen;

    const lhNameLen = blankZip.readUInt16LE(localOffset + 26);
    const lhExtraLen = blankZip.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;
    const rawCompressed = blankZip.subarray(dataStart, dataStart + compressedSize);
    let data = method === 0 ? Buffer.from(rawCompressed) : inflateRawSync(rawCompressed);

    if (name === "xl/worksheets/sheet1.xml") {
      const xml = data.toString("utf8");
      const closingMatch = xml.match(/<\/([a-zA-Z0-9_]+:)?sheetData>/);
      if (!closingMatch) {
        throw new Error("Invalid XLSX worksheet: missing </sheetData>.");
      }
      const prefix = closingMatch[1] ?? "";
      const cellXml = Object.entries(cells)
        .map(
          ([col, val]) =>
            `<${prefix}c r="${col}${rowIndex}" t="inlineStr"><${prefix}is><${prefix}t>${xmlEscape(val)}</${prefix}t></${prefix}is></${prefix}c>`,
        )
        .join("");
      const rowXml = `<${prefix}row r="${rowIndex}">${cellXml}</${prefix}row>`;
      data = Buffer.from(xml.replace(closingMatch[0], `${rowXml}${closingMatch[0]}`), "utf8");
    }

    entries.push({ name, data });
  }

  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const checksum = crc32(entry.data) >>> 0;
    const compressed = deflateRawSync(entry.data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localParts.push(localHeader, nameBuf, compressed);

    const cdHeader = Buffer.alloc(46);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4);
    cdHeader.writeUInt16LE(20, 6);
    cdHeader.writeUInt16LE(0, 8);
    cdHeader.writeUInt16LE(8, 10);
    cdHeader.writeUInt32LE(checksum, 16);
    cdHeader.writeUInt32LE(compressed.length, 20);
    cdHeader.writeUInt32LE(entry.data.length, 24);
    cdHeader.writeUInt16LE(nameBuf.length, 28);
    cdHeader.writeUInt32LE(offset, 42);
    cdParts.push(cdHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const cdBuffer = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuffer, eocd]);
}

let fixture: Awaited<ReturnType<typeof startCutoverHttpsFixture>>;

test.beforeAll(async () => {
  fixture = await startCutoverHttpsFixture();
});

test.afterAll(async () => {
  await fixture?.close();
});

test.afterEach(() => {
  fixture?.clearFault();
  fixture?.clearRecordedRequests();
  fixture?.resetRedirectCounters();
});

async function signInThroughUi(
  page: Page,
  options: { username?: string; password?: string; returnTo?: string } = {},
) {
  const username = options.username ?? fixture.username;
  const password = options.password ?? fixture.password;
  const loginUrl = options.returnTo
    ? `${fixture.origin}/login?returnTo=${encodeURIComponent(options.returnTo)}`
    : `${fixture.origin}/login`;
  await page.goto(loginUrl);
  await page.getByLabel("Tên đăng nhập").fill(username);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function seedChild(givenName: string, surname = "Nguyễn Văn", dob = "2016-05-15") {
  const bearer = await fixture.getAdminBearer();
  const res = await fixture.apiRequest("POST", "/api/catalog/children", {
    bearer,
    body: {
      saintName: "Giuse",
      surnameAndMiddleName: surname,
      givenName,
      dateOfBirth: dob,
      parentPhone: "0901234567",
    },
  });
  expect(res.status).toBe(201);
  return res.json.id as string;
}

async function seedCatechist(givenName: string, surname = "Trần Minh", dob = "1996-08-20") {
  const bearer = await fixture.getAdminBearer();
  const res = await fixture.apiRequest("POST", "/api/catalog/catechists", {
    bearer,
    body: {
      saintName: "Maria",
      surnameAndMiddleName: surname,
      givenName,
      dateOfBirth: dob,
    },
  });
  expect(res.status).toBe(201);
  return res.json.id as string;
}

let nextAcademicYearStart = 2020;

async function seedClassroomGraph(
  code: string,
  name: string,
  options: { isCurrent?: boolean } = {},
) {
  const bearer = await fixture.getAdminBearer();
  const suffix = code.replace(/[^A-Za-z0-9]/g, "");
  const startYear = nextAcademicYearStart++;
  const yearRes = await fixture.apiRequest("POST", "/api/catalog/academic-years", {
    bearer,
    body: {
      name: `NH-${suffix}-${startYear}`,
      startDate: `${startYear}-09-01`,
      endDate: `${startYear + 1}-05-31`,
      ...(options.isCurrent ? { isCurrent: true } : {}),
    },
  });
  expect(yearRes.status).toBe(201);
  const yearId = yearRes.json.id as string;

  const divRes = await fixture.apiRequest("POST", "/api/catalog/divisions", {
    bearer,
    body: { name: `Ngành ${suffix}` },
  });
  expect(divRes.status).toBe(201);
  const divisionId = divRes.json.id as string;

  const classRes = await fixture.apiRequest("POST", "/api/catalog/classrooms", {
    bearer,
    body: {
      academicYearId: yearId,
      classCode: code,
      name,
      divisionId,
    },
  });
  expect(classRes.status).toBe(201);
  return {
    yearId,
    yearName: `NH-${suffix}-${startYear}`,
    divisionId,
    divisionName: `Ngành ${suffix}`,
    classroomId: classRes.json.id as string,
  };
}

async function seedClassroomInRefs(
  yearId: string,
  divisionId: string,
  code: string,
  name: string,
) {
  const bearer = await fixture.getAdminBearer();
  const classRes = await fixture.apiRequest("POST", "/api/catalog/classrooms", {
    bearer,
    body: {
      academicYearId: yearId,
      classCode: code,
      name,
      divisionId,
    },
  });
  expect(classRes.status).toBe(201);
  return classRes.json.id as string;
}

// ============================================================================
// 1. Isolated dual-leg TLS HTTPS ingress redirect protection (TC-06)
// ============================================================================

test("TC-06: isolated HTTPS ingress rejects real upstream 302 via common proxy path without touching redirect sink", async ({
  request,
}) => {
  fixture.armFault({
    kind: "upstream_redirect",
    pathPrefix: "/api/access/me",
    once: true,
  });

  const response = await request.get(`${fixture.origin}/api/access/me`);
  expect(response.status()).toBe(502);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const body = await response.json();
  expect(body.code).toBe("upstream_redirect_rejected");
  expect(
    fixture.getUpstreamRedirectHits(),
    "Real controlled upstream must have received the request and emitted 302.",
  ).toBe(1);
  expect(
    fixture.getRedirectSinkHits(),
    "Proxy must never follow the upstream 302 to the redirect sink.",
  ).toBe(0);
});

// ============================================================================
// 2. Separable HTTPS browser session scenarios (AC-04–AC-09, TC-02–TC-05)
// ============================================================================

test("AC-04, TC-02: HTTPS sign-in uses /api/access/session/login, opens protected workspace, and keeps bearer out of Web storage", async ({
  browser,
}) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    let loginStatus = 0;
    let sessionIdHeader: string | undefined;
    let sessionExpiresHeader: string | undefined;
    page.on("response", (res) => {
      if (res.url().endsWith("/api/access/session/login")) {
        loginStatus = res.status();
        sessionIdHeader = res.headers()["eym-session-id"];
        sessionExpiresHeader = res.headers()["eym-session-expires-at"];
      }
    });

    await signInThroughUi(page, { returnTo: "/children" });
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    expect(
      loginStatus,
      "Web sign-in must call POST /api/access/session/login and receive 200.",
    ).toBe(200);
    expect(sessionIdHeader).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(sessionExpiresHeader).toBeTruthy();

    const cookies = await context.cookies(fixture.origin);
    const expectedCookieName = `__Host-EymRefresh-${sessionIdHeader}`;
    const refreshCookie = cookies.find((c) => c.name === expectedCookieName);
    expect(
      refreshCookie,
      `Web sign-in must issue family-scoped cookie ${expectedCookieName}.`,
    ).toBeDefined();
    expect(refreshCookie?.httpOnly).toBe(true);
    expect(refreshCookie?.secure).toBe(true);
    expect(refreshCookie?.sameSite).toBe("Strict");

    const storageDump = await page.evaluate(() => ({
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
    }));
    expect(storageDump.local).not.toContain("eyJ");
    expect(storageDump.session).not.toContain("eyJ");
  } finally {
    await context.close();
  }
});

test("AC-05, TC-02, TC-03: reload and concurrent peer tab restore shared renewable session and render protected state", async ({
  browser,
}) => {
  const sharedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const tab1 = await sharedContext.newPage();
    await signInThroughUi(tab1, { returnTo: "/children" });
    await expect(tab1.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    fixture.clearRecordedRequests();
    const tab2 = await sharedContext.newPage();

    // Concurrent restoration: reload tab1 while opening protected /catechists in peer tab2.
    await Promise.all([tab1.reload(), tab2.goto(`${fixture.origin}/catechists`)]);

    await expect(tab1.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
    await expect(tab2.getByRole("heading", { name: "Giáo lý viên", exact: true })).toBeVisible();

    const refreshCalls = fixture
      .getRecordedRequests()
      .filter((r) => r.pathname === "/api/access/session/refresh" && r.method === "POST");
    expect(
      refreshCalls.length,
      "Reload and peer tab restoration must renew via POST /api/access/session/refresh.",
    ).toBeGreaterThanOrEqual(1);
  } finally {
    await sharedContext.close();
  }
});

test("AC-05, TC-02, TC-03: forced timed renewal renews automatically before access expiry without reload", async ({
  browser,
}) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    let credentialLoginObserved = false;
    let observedExpiresIn: number | null = null;
    const loginRouteMatcher = (url: URL) =>
      url.origin === fixture.origin && url.pathname === "/api/access/session/login";
    const onLoginResponse = async (res: import("@playwright/test").Response) => {
      const parsed = new URL(res.url());
      if (
        parsed.origin === fixture.origin &&
        parsed.pathname === "/api/access/session/login" &&
        res.request().method() === "POST"
      ) {
        credentialLoginObserved = true;
        try {
          const body = (await res.json()) as { expiresIn?: number };
          observedExpiresIn = typeof body.expiresIn === "number" ? body.expiresIn : null;
        } catch {
          observedExpiresIn = null;
        }
      }
    };

    // Scope one-shot expiresIn=3 rewrite strictly to the exact credential login POST hop
    // so prepared POST /api/access/session/login-attempt does not consume the prefix fault.
    await page.route(loginRouteMatcher, async (route) => {
      if (route.request().method() === "POST") {
        fixture.armFault({
          kind: "rewrite_expires_in",
          pathPrefix: "/api/access/session/login",
          method: "POST",
          expiresIn: 3,
          once: true,
        });
      }
      await route.continue();
    });
    page.on("response", onLoginResponse);
    try {
      await signInThroughUi(page, { returnTo: "/children" });
    } finally {
      page.off("response", onLoginResponse);
      await page.unroute(loginRouteMatcher);
    }

    expect(
      credentialLoginObserved,
      "Exact credential login POST /api/access/session/login must be observed.",
    ).toBe(true);
    expect(
      observedExpiresIn,
      "Credential login response must carry rewritten expiresIn === 3.",
    ).toBe(3);
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    fixture.clearRecordedRequests();

    // Do NOT reload: wait for automatic scheduled renewal before expiry.
    await expect
      .poll(
        () =>
          fixture
            .getRecordedRequests()
            .filter((r) => r.pathname === "/api/access/session/refresh" && r.method === "POST")
            .length,
        {
          timeout: 8_000,
          message: "Timed renewal must call POST /api/access/session/refresh automatically without reload.",
        },
      )
      .toBeGreaterThanOrEqual(1);

    await expect(page).toHaveURL(/\/children/);
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("AC-09, TC-03, TC-05: uncertain refresh response requires fresh sign-in without repeat refresh or interrupted-write replay", async ({
  browser,
}) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: "/children" });
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Open Create dialog and prepare a write that will be interrupted by a 401 + dropped refresh response.
    await page.getByRole("button", { name: /Thêm/i }).click();
    await expect(page.getByLabel(/Họ và tên đệm/i)).toBeVisible();
    await page.getByLabel(/Họ và tên đệm/i).fill("Phạm Quốc");
    await page.getByLabel(/^Tên$/i).fill("InterruptedWriteChild");
    await page.getByLabel(/Ngày sinh/i).fill("2015-08-08");

    fixture.clearRecordedRequests();
    fixture.armFault({
      kind: "status_override",
      pathPrefix: "/api/catalog/children",
      method: "POST",
      status: 401,
      code: "unauthorized",
      once: true,
    });
    fixture.armFault({
      kind: "drop_after_upstream",
      pathPrefix: "/api/access/session/refresh",
      method: "POST",
      once: false,
    });

    await page.getByRole("button", { name: /Lưu/i }).click();

    // Uncertain refresh must require fresh sign-in (redirect to /login) without repeat refresh attempts.
    await expect(page).toHaveURL(/\/login/, { timeout: 8_000 });
    await page.waitForTimeout(400);

    const refreshCallsBeforeReload = fixture
      .getRecordedRequests()
      .filter((r) => r.pathname === "/api/access/session/refresh" && r.method === "POST");
    expect(
      refreshCallsBeforeReload.length,
      "Uncertain refresh must dispatch at most one refresh attempt (no repeat refresh loop).",
    ).toBe(1);

    // Reloading must NOT auto-restore or retry refresh while sign-in is required.
    await page.reload();
    await expect(page).toHaveURL(/\/login/);
    const refreshCallsAfterReload = fixture
      .getRecordedRequests()
      .filter((r) => r.pathname === "/api/access/session/refresh" && r.method === "POST");
    expect(refreshCallsAfterReload.length).toBe(1);

    // After fresh sign-in, the interrupted write must NOT be automatically replayed.
    fixture.clearFault();
    const writesBeforeSignIn = fixture
      .getRecordedRequests()
      .filter((r) => r.pathname === "/api/catalog/children" && r.method === "POST").length;

    await signInThroughUi(page, { returnTo: "/children" });
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
    await page.waitForTimeout(400);

    const writesAfterSignIn = fixture
      .getRecordedRequests()
      .filter((r) => r.pathname === "/api/catalog/children" && r.method === "POST").length;
    expect(
      writesAfterSignIn,
      "Interrupted catalog write must never be silently replayed after fresh sign-in.",
    ).toBe(writesBeforeSignIn);

    const bearer = await fixture.getAdminBearer();
    const listRes = await fixture.apiRequest("GET", "/api/catalog/children", { bearer });
    expect(listRes.status).toBe(200);
    expect(JSON.stringify(listRes.json)).not.toContain("InterruptedWriteChild");
  } finally {
    await context.close();
  }
});

test("AC-05, AC-07, AC-09, TC-03: abandoned renewal owner exit followed by peer sign-out revokes family upstream while independent family survives", async ({
  browser,
}) => {
  const sharedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const independentContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const tab1 = await sharedContext.newPage();
    let capturedFamilyId = "";
    tab1.on("response", (res) => {
      if (new URL(res.url()).pathname === "/api/access/session/login" && res.status() === 200) {
        capturedFamilyId = res.headers()["eym-session-id"] ?? "";
      }
    });
    await signInThroughUi(tab1, { returnTo: "/children" });
    await expect(tab1.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
    expect(capturedFamilyId, "Sign-in must return Eym-Session-Id for family-scoped cookie capture.").toBeTruthy();

    const expectedCookieName = `__Host-EymRefresh-${capturedFamilyId}`;
    const sharedCookieBefore = (await sharedContext.cookies(fixture.origin)).find(
      (c) => c.name === expectedCookieName,
    );
    expect(sharedCookieBefore?.value).toBeTruthy();

    const tab2 = await sharedContext.newPage();
    await tab2.goto(`${fixture.origin}/catechists`);
    await expect(tab2.getByRole("heading", { name: "Giáo lý viên", exact: true })).toBeVisible();

    const otherDevice = await independentContext.newPage();
    await signInThroughUi(otherDevice, { returnTo: "/children" });
    await expect(otherDevice.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Hold tab1's refresh in-flight, then abruptly close tab1 (simulating owner termination during renewal).
    let notifyHeld!: () => void;
    const heldPromise = new Promise<void>((resolve) => {
      notifyHeld = resolve;
    });
    fixture.armFault({
      kind: "hold_before_reply",
      pathPrefix: "/api/access/session/refresh",
      method: "POST",
      once: true,
      onHeld: () => notifyHeld(),
    });

    const reloadTask = tab1.reload().catch(() => {});
    await Promise.race([
      heldPromise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Timed out waiting for refresh to be dispatched by tab1.")), 8_000),
      ),
    ]);
    await tab1.close();
    await reloadTask;
    fixture.releaseHeld();

    const sharedCookieAfterHold = (await sharedContext.cookies(fixture.origin)).find(
      (c) => c.name === expectedCookieName,
    );

    // Peer tab2 signs out; retained family must be revoked on the upstream server.
    await tab2.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await tab2.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(tab2).toHaveURL(/\/login/);

    await tab2.reload();
    await expect(tab2).toHaveURL(/\/login/);

    // Direct upstream verification: captured refresh cookie(s) from the abandoned family MUST be rejected (401).
    const probeCookies = [sharedCookieBefore, sharedCookieAfterHold].filter(
      (c): c is NonNullable<typeof c> => Boolean(c?.value),
    );
    expect(
      probeCookies.length,
      "At least one family-scoped refresh cookie must be captured for upstream revocation probing.",
    ).toBeGreaterThanOrEqual(1);
    const seen = new Set<string>();
    for (const cookie of probeCookies) {
      const pair = `${cookie.name}=${cookie.value}`;
      if (seen.has(pair)) continue;
      seen.add(pair);
      const upstreamProbe = await fixture.apiRequest("POST", "/api/access/session/refresh", {
        headers: {
          Origin: fixture.origin,
          "Eym-Session-Id": capturedFamilyId,
          Cookie: pair,
        },
      });
      expect(
        upstreamProbe.status,
        "Abandoned family cookie must be revoked upstream after peer sign-out.",
      ).toBe(401);
    }

    // Independent context on another device remains signed in and renders live protected content.
    await otherDevice.reload();
    await expect(otherDevice.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
  } finally {
    await sharedContext.close();
    await independentContext.close();
  }
});

test("AC-07, AC-08, TC-04, TC-05: live peer closes immediately on logout intent without reload, and dropped logout keeps pending sign-out until deliberate retry confirms", async ({
  browser,
}) => {
  const sharedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const independentContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const tab1 = await sharedContext.newPage();
    await signInThroughUi(tab1, { returnTo: "/children" });
    await expect(tab1.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    const tab2 = await sharedContext.newPage();
    await tab2.goto(`${fixture.origin}/catechists`);
    await expect(tab2.getByRole("heading", { name: "Giáo lý viên", exact: true })).toBeVisible();

    const otherDevice = await independentContext.newPage();
    await signInThroughUi(otherDevice, { returnTo: "/children" });

    // Drop the first logout response after server commit so Web receives an uncertain result.
    fixture.armFault({
      kind: "drop_after_upstream",
      pathPrefix: "/api/access/session/logout",
      method: "POST",
      once: true,
    });

    await tab1.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await tab1.getByRole("button", { name: "Đăng xuất", exact: true }).click();

    // Live peer tab2 must close protected content immediately on logout intent WITHOUT calling tab2.reload().
    await expect(tab2).toHaveURL(/\/login/, { timeout: 8_000 });
    await expect(tab2.getByRole("heading", { name: "Giáo lý viên", exact: true })).toHaveCount(0);

    // Tab1 must close and stay closed across reload and Back while pending.
    await expect(tab1).toHaveURL(/\/login/);
    await tab1.reload();
    await expect(tab1).toHaveURL(/\/login/);
    await tab1.goBack();
    await expect(tab1).toHaveURL(/\/login/);

    // Peer tab2 must also stay closed on reload.
    await tab2.reload();
    await expect(tab2).toHaveURL(/\/login/);

    // Deliberate retry button must be offered for unconfirmed logout and confirm via 204.
    const retryButton = tab1.getByRole("button", { name: /Thử lại|Đăng xuất/i }).first();
    await expect(retryButton).toBeVisible();
    const confirmPromise = tab1.waitForResponse(
      (res) =>
        res.url().endsWith("/api/access/session/logout") &&
        res.request().method() === "POST" &&
        res.status() === 204,
    );
    await retryButton.click();
    await confirmPromise;

    // Independent context remains signed in.
    await otherDevice.reload();
    await expect(otherDevice.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
  } finally {
    await sharedContext.close();
    await independentContext.close();
  }
});

test("AC-07, TC-03, TC-05: late protected response completing after sign-out is suppressed and cannot restore protected content", async ({
  browser,
}) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: "/children" });
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    let notifyHeld!: () => void;
    const heldPromise = new Promise<void>((resolve) => {
      notifyHeld = resolve;
    });
    fixture.armFault({
      kind: "hold_before_reply",
      pathPrefix: "/api/catalog/children/paged",
      method: "GET",
      once: true,
      onHeld: () => notifyHeld(),
    });

    // Trigger a protected live query, then sign out before it resolves.
    await page.getByPlaceholder(/Tìm/i).fill("LateCheck");
    await Promise.race([
      heldPromise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Timed out waiting for live /api/catalog/children/paged request.")), 8_000),
      ),
    ]);

    await page.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(page).toHaveURL(/\/login/);

    // Release the late protected response and assert protected UI stays closed.
    fixture.releaseHeld();
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

// ============================================================================
// 3. Separable live catalog browser scenarios (AC-10–AC-19, TC-07–TC-11)
// ============================================================================

test("AC-10, AC-11, AC-12, TC-07, TC-08: live Children workspace renders API data, excludes demo fields, persists create, and restores URL query", async ({
  browser,
}) => {
  await seedChild("ChildLiveSeed");
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: "/children" });
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    await expect(page.getByText("Dữ liệu mẫu")).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Ngành" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Lớp" })).toHaveCount(0);
    await expect(page.getByText("ChildLiveSeed")).toBeVisible();

    // Create a new live Child via UI and verify persistence after reload.
    await page.getByRole("button", { name: /Thêm/i }).click();
    await page.getByLabel(/Họ và tên đệm/i).fill("Lê Văn");
    await page.getByLabel(/^Tên$/i).fill("ChildUiCreated");
    await page.getByLabel(/Ngày sinh/i).fill("2015-09-10");
    await page.getByRole("button", { name: /Lưu/i }).click();
    await expect(page.getByText("ChildUiCreated")).toBeVisible();

    await page.goto(`${fixture.origin}/children?q=ChildUiCreated&sort=name-asc`);
    await expect(page.getByText("ChildUiCreated")).toBeVisible();
    await expect(page.getByText("ChildLiveSeed")).toHaveCount(0);
    await page.reload();
    await expect(page).toHaveURL(/q=ChildUiCreated/);
    await expect(page.getByText("ChildUiCreated")).toBeVisible();
  } finally {
    await context.close();
  }
});

test("AC-10, AC-12, TC-07, TC-08: live Catechists workspace renders API data, persists create, and restores URL query", async ({
  browser,
}) => {
  await seedCatechist("CatLiveSeed");
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: "/catechists" });
    await expect(page.getByRole("heading", { name: "Giáo lý viên", exact: true })).toBeVisible();

    await expect(page.getByText("Dữ liệu mẫu")).toHaveCount(0);
    await expect(page.getByText("CatLiveSeed")).toBeVisible();

    await page.getByRole("button", { name: /Thêm/i }).click();
    await page.getByLabel(/Họ và tên đệm/i).fill("Phạm Thị");
    await page.getByLabel(/^Tên$/i).fill("CatUiCreated");
    await page.getByLabel(/Ngày sinh/i).fill("1997-03-12");
    await page.getByRole("button", { name: /Lưu/i }).click();
    await expect(page.getByText("CatUiCreated")).toBeVisible();

    await page.goto(`${fixture.origin}/catechists?q=CatUiCreated`);
    await expect(page.getByText("CatUiCreated")).toBeVisible();
    await expect(page.getByText("CatLiveSeed")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("CatUiCreated")).toBeVisible();
  } finally {
    await context.close();
  }
});

test("AC-10, AC-12, TC-07, TC-08: live Classrooms workspace uses live lookups, persists create, and never substitutes demo values when lookup grants are missing", async ({
  browser,
}) => {
  const seeded = await seedClassroomGraph("CL-LIVE1", "Lớp Live Một", {
    isCurrent: true,
  });
  const limited = await fixture.createScopedUser("class-no-ref", "ScopedPassword!2026", [
    ["CLASS", "VIEW"],
  ]);

  const adminContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const limitedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const adminPage = await adminContext.newPage();
    await signInThroughUi(adminPage, { returnTo: "/classrooms" });
    await expect(adminPage.getByRole("heading", { name: "Lớp học", exact: true })).toBeVisible();
    await expect(adminPage.getByText("Dữ liệu mẫu")).toHaveCount(0);
    await expect(adminPage.getByText("CL-LIVE1")).toBeVisible();
    await expect(adminPage.getByText(seeded.divisionName)).toBeVisible();

    // Scoped user with CLASS:VIEW only (no ACADEMIC_YEAR:VIEW or DIVISION:VIEW) must still see live class code
    // and must NOT see demo division labels substituted.
    const limitedPage = await limitedContext.newPage();
    await signInThroughUi(limitedPage, {
      username: limited.username,
      password: limited.password,
      returnTo: "/classrooms",
    });
    await expect(limitedPage.getByText("CL-LIVE1")).toBeVisible();
    await expect(limitedPage.getByText("Dữ liệu mẫu")).toHaveCount(0);
    await expect(limitedPage.getByText("Nghĩa sĩ")).toHaveCount(0);
  } finally {
    await adminContext.close();
    await limitedContext.close();
  }
});

// ============================================================================
// 4. Parameterized real XLSX import & scoped export for all 3 workspaces (AC-13, TC-09)
// ============================================================================

const WORKBOOK_WORKSPACES = [
  {
    name: "Children",
    route: "/children",
    heading: "Thiếu nhi",
    collection: "children",
    catalogFunction: "CHILD",
    recordMarker: "ExcelChildRoundTrip",
    extraGrants: [] as [string, string][],
    scopedByAcademicYear: false,
  },
  {
    name: "Catechists",
    route: "/catechists",
    heading: "Giáo lý viên",
    collection: "catechists",
    catalogFunction: "CATECHIST",
    recordMarker: "ExcelCatRoundTrip",
    extraGrants: [] as [string, string][],
    scopedByAcademicYear: false,
  },
  {
    name: "Classrooms",
    route: "/classrooms",
    heading: "Lớp học",
    collection: "classrooms",
    catalogFunction: "CLASS",
    recordMarker: "CL-XLSX1",
    extraGrants: [
      ["ACADEMIC_YEAR", "VIEW"],
      ["DIVISION", "VIEW"],
    ] as [string, string][],
    scopedByAcademicYear: true,
  },
] as const;

for (const ws of WORKBOOK_WORKSPACES) {
  test(`AC-13, TC-09 (${ws.name}): real XLSX import preview/confirm and scoped export execute against live API`, async ({
    browser,
  }) => {
    let seededId = "";
    let scopedYearId: string | null = null;
    let scopedDivisionId: string | null = null;
    if (ws.collection === "children") {
      seededId = await seedChild(ws.recordMarker);
    } else if (ws.collection === "catechists") {
      seededId = await seedCatechist(ws.recordMarker);
    } else {
      const graph = await seedClassroomGraph(ws.recordMarker, "Lớp Excel Một", {
        isCurrent: true,
      });
      seededId = graph.classroomId;
      scopedYearId = graph.yearId;
      scopedDivisionId = graph.divisionId;
      // Seed a second historical/non-current academic year so current-year restriction on export is meaningful.
      await seedClassroomGraph("CL-XLSX2", "Lớp Excel Hai");
    }

    const scopedUser = await fixture.createScopedUser(
      `excel-${ws.collection}-op`,
      "ScopedPassword!2026",
      [
        [ws.catalogFunction, "VIEW"],
        [ws.catalogFunction, "IMPORT"],
        [ws.catalogFunction, "EXPORT"],
        [ws.catalogFunction, "DELETE"],
        ...ws.extraGrants,
      ],
    );
    const loginRes = await fixture.apiRequest("POST", "/api/access/session/login", {
      headers: { Origin: fixture.origin },
      body: { username: scopedUser.username, password: scopedUser.password },
    });
    expect(loginRes.status).toBe(200);
    const bearer = loginRes.json.accessToken as string;

    // Fetch default import blank workbook (matching the live API's default basic import template)
    // and populate one valid data row, then delete seed so re-import proves live commit.
    const importTemplatesRes = await fixture.apiRequest(
      "GET",
      `/api/catalog/${ws.collection}/import/templates`,
      { bearer },
    );
    expect(importTemplatesRes.status).toBe(200);
    const defaultImportTemplate = importTemplatesRes.json.items.find(
      (t: { isDefault: boolean }) => t.isDefault,
    )?.id as string;
    expect(defaultImportTemplate).toBeTruthy();

    const blankRes = await fixture.apiRequest(
      "GET",
      `/api/catalog/${ws.collection}/import/templates/${defaultImportTemplate}/blank`,
      { bearer },
    );
    expect(blankRes.status).toBe(200);
    expect(blankRes.headers["content-type"]).toContain(XLSX_MEDIA);
    expect(blankRes.buffer.subarray(0, 2).toString("ascii")).toBe("PK");

    const rowCells: Record<string, string> =
      ws.collection === "children"
        ? { B: "Nguyễn Văn", C: ws.recordMarker, D: "2015-06-15" }
        : ws.collection === "catechists"
          ? { B: "Trần Thị", C: ws.recordMarker, D: "1997-04-12" }
          : {
              B: scopedYearId!,
              C: ws.recordMarker,
              D: "Lớp Excel Một",
              E: scopedDivisionId!,
            };
    const importWorkbookBuffer = appendRowToBlankXlsx(blankRes.buffer, 4, rowCells);
    expect(importWorkbookBuffer.subarray(0, 2).toString("ascii")).toBe("PK");

    const delRes = await fixture.apiRequest("POST", `/api/catalog/${ws.collection}/bulk-delete`, {
      bearer,
      body: { ids: [seededId] },
    });
    expect(delRes.status).toBe(204);

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      const page = await context.newPage();
      const targetRoute = scopedYearId ? `${ws.route}?academicYearId=${scopedYearId}` : ws.route;
      await signInThroughUi(page, {
        username: scopedUser.username,
        password: scopedUser.password,
        returnTo: targetRoute,
      });
      await expect(page.getByRole("heading", { name: ws.heading, exact: true })).toBeVisible();

      // 1) Real UI Excel import preview + confirm using real XLSX bytes and published proof header.
      await page.getByRole("button", { name: /Nhập Excel/i }).click();
      const importDialog = page.getByRole("dialog");
      await expect(importDialog).toBeVisible();

      const previewPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/catalog/${ws.collection}/import/templates/`) &&
          res.url().includes("/preview") &&
          res.request().method() === "POST",
        { timeout: 8_000 },
      );
      await importDialog.locator('input[type="file"]').setInputFiles({
        name: `${ws.collection}-cutover.xlsx`,
        mimeType: XLSX_MEDIA,
        buffer: importWorkbookBuffer,
      });
      const previewRes = await previewPromise;
      expect(previewRes.status()).toBe(200);
      expect(previewRes.request().headers()["content-type"]).toContain(XLSX_MEDIA);

      const confirmPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/catalog/${ws.collection}/import/templates/`) &&
          res.url().includes("/confirm") &&
          res.request().method() === "POST",
        { timeout: 8_000 },
      );
      await importDialog.getByRole("button", { name: /Xác nhận nhập/i }).click();
      const confirmRes = await confirmPromise;
      expect(confirmRes.status()).toBe(200);
      expect(confirmRes.request().headers()["content-type"]).toContain(XLSX_MEDIA);
      expect(confirmRes.request().headers()["x-import-preview"]).toBeTruthy();

      await page.reload();
      await expect(page.getByText(ws.recordMarker)).toBeVisible();

      // Verify imported record persisted in live API.
      const verifyList = await fixture.apiRequest("GET", `/api/catalog/${ws.collection}`, { bearer });
      expect(verifyList.status).toBe(200);
      expect(JSON.stringify(verifyList.json)).toContain(ws.recordMarker);

      // 2) Real UI Excel export calls /export/templates/{id}/workbook (with academicYearId scope for Classrooms).
      const exportPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/catalog/${ws.collection}/export/templates/`) &&
          res.url().includes("/workbook") &&
          res.status() === 200,
        { timeout: 8_000 },
      );
      await page.getByRole("button", { name: /Xuất Excel/i }).click();
      const uiExportRes = await exportPromise;
      expect(uiExportRes.headers()["content-type"]).toContain(XLSX_MEDIA);
      if (ws.scopedByAcademicYear && scopedYearId) {
        const expectedMarker = `current-${createHash("sha256")
          .update(scopedYearId.toLowerCase(), "utf8")
          .digest("hex")}`;
        expect(uiExportRes.headers()["eym-year-scope"]).toBe(expectedMarker);
        expect(uiExportRes.url()).not.toContain("academicYearId=");
      }
      const uiExportBytes = await uiExportRes.body();
      expect(uiExportBytes.subarray(0, 2).toString("ascii")).toBe("PK");
    } finally {
      await context.close();
    }
  });
}

// ============================================================================
// 5. Parameterized bulk-delete (1/many/cancel/pending duplicate/persisted) for all 3 workspaces
// ============================================================================

const BULK_DELETE_WORKSPACES = [
  {
    name: "Children",
    route: "/children",
    collection: "children",
    markers: ["BulkChildOne", "BulkChildTwo", "BulkChildThree", "BulkChildKeep"],
  },
  {
    name: "Catechists",
    route: "/catechists",
    collection: "catechists",
    markers: ["BulkCatOne", "BulkCatTwo", "BulkCatThree", "BulkCatKeep"],
  },
  {
    name: "Classrooms",
    route: "/classrooms",
    collection: "classrooms",
    markers: ["BD-CL1", "BD-CL2", "BD-CL3", "BD-KEEP"],
  },
] as const;

for (const ws of BULK_DELETE_WORKSPACES) {
  test(`AC-15, AC-16, AC-17, TC-10 (${ws.name}): one-row and multi-row bulk-delete, cancel, pending duplicate protection, and persisted reload`, async ({
    browser,
  }) => {
    const [m1, m2, m3, mKeep] = ws.markers;
    let id1 = "";
    let id2 = "";
    let id3 = "";
    if (ws.collection === "children") {
      id1 = await seedChild(m1);
      id2 = await seedChild(m2);
      id3 = await seedChild(m3);
      await seedChild(mKeep);
    } else if (ws.collection === "catechists") {
      id1 = await seedCatechist(m1);
      id2 = await seedCatechist(m2);
      id3 = await seedCatechist(m3);
      await seedCatechist(mKeep);
    } else {
      const g = await seedClassroomGraph(m1, "Lớp Bulk 1");
      id1 = g.classroomId;
      id2 = await seedClassroomInRefs(g.yearId, g.divisionId, m2, "Lớp Bulk 2");
      id3 = await seedClassroomInRefs(g.yearId, g.divisionId, m3, "Lớp Bulk 3");
      await seedClassroomInRefs(g.yearId, g.divisionId, mKeep, "Lớp Bulk Keep");
    }

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      const page = await context.newPage();
      await signInThroughUi(page, { returnTo: ws.route });
      await expect(page.getByText(m1)).toBeVisible();
      await expect(page.getByText(m2)).toBeVisible();
      await expect(page.getByText(m3)).toBeVisible();
      await expect(page.getByText(mKeep)).toBeVisible();

      // 1) Exact ONE-row selection: Edit enabled, Delete enabled, confirmation shows "1", sends single-ID batch.
      await page.getByRole("checkbox", { name: new RegExp(m1, "i") }).check();
      await expect(page.getByRole("button", { name: /Sửa/i })).toBeEnabled();
      await expect(page.getByRole("button", { name: /Xóa/i })).toBeEnabled();

      let onePayload: { ids?: string[] } | null = null;
      const onePromise = page.waitForResponse((res) => {
        if (
          res.url().endsWith(`/api/catalog/${ws.collection}/bulk-delete`) &&
          res.request().method() === "POST"
        ) {
          onePayload = res.request().postDataJSON();
          return true;
        }
        return false;
      });
      await page.getByRole("button", { name: /Xóa/i }).click();
      const oneDialog = page.getByRole("dialog");
      await expect(oneDialog).toContainText("1");
      await oneDialog.getByRole("button", { name: /^Xóa$/i }).click();
      const oneRes = await onePromise;
      expect(oneRes.status()).toBe(204);
      expect(onePayload?.ids).toEqual([id1]);

      // 2) MANY-row selection (2 rows): Edit disabled, Delete enabled, Cancel sends zero requests.
      await page.getByRole("checkbox", { name: new RegExp(m2, "i") }).check();
      await page.getByRole("checkbox", { name: new RegExp(m3, "i") }).check();
      await expect(page.getByRole("button", { name: /Sửa/i })).toBeDisabled();
      await expect(page.getByRole("button", { name: /Xóa/i })).toBeEnabled();

      fixture.clearRecordedRequests();
      await page.getByRole("button", { name: /Xóa/i }).click();
      const cancelDialog = page.getByRole("dialog");
      await expect(cancelDialog).toContainText("2");
      await cancelDialog.getByRole("button", { name: /Hủy/i }).click();
      await expect(cancelDialog).toHaveCount(0);
      expect(
        fixture.getRecordedRequests().filter((r) => r.pathname.endsWith("/bulk-delete")),
      ).toHaveLength(0);

      // 3) Pending duplicate-submit protection: hold bulk-delete in-flight, verify confirm cannot dispatch twice.
      let notifyHeld!: () => void;
      const heldPromise = new Promise<void>((resolve) => {
        notifyHeld = resolve;
      });
      fixture.armFault({
        kind: "hold_before_reply",
        pathPrefix: `/api/catalog/${ws.collection}/bulk-delete`,
        method: "POST",
        once: true,
        onHeld: () => notifyHeld(),
      });

      let manyPayload: { ids?: string[] } | null = null;
      const manyPromise = page.waitForResponse((res) => {
        if (
          res.url().endsWith(`/api/catalog/${ws.collection}/bulk-delete`) &&
          res.request().method() === "POST"
        ) {
          manyPayload = res.request().postDataJSON();
          return true;
        }
        return false;
      });

      await page.getByRole("button", { name: /Xóa/i }).click();
      const confirmBtn = page.getByRole("dialog").getByRole("button", { name: /^Xóa$/i });
      await confirmBtn.click();
      await Promise.race([
        heldPromise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Timed out waiting for held bulk-delete request.")), 8_000),
        ),
      ]);
      // Confirm control must be disabled while pending and must not dispatch a duplicate request.
      await expect(confirmBtn).toBeDisabled();
      fixture.releaseHeld();

      const manyRes = await manyPromise;
      expect(manyRes.status()).toBe(204);
      expect(manyPayload?.ids?.slice().sort()).toEqual([id2, id3].sort());
      expect(
        fixture
          .getRecordedRequests()
          .filter((r) => r.pathname === `/api/catalog/${ws.collection}/bulk-delete`),
      ).toHaveLength(1);

      // 4) Reload persistence: deleted rows gone, unselected row remains.
      await page.reload();
      await expect(page.getByText(m1)).toHaveCount(0);
      await expect(page.getByText(m2)).toHaveCount(0);
      await expect(page.getByText(m3)).toHaveCount(0);
      await expect(page.getByText(mKeep)).toBeVisible();
    } finally {
      await context.close();
    }
  });
}

test("AC-15, AC-16, AC-17, TC-10: stale page confirmation invalidates on list navigation and final-page deletion clamps to nearest remaining page", async ({
  browser,
}) => {
  // Seed 11 uniquely prefixed Children so pageSize=10 yields 10 rows on page 1 and 1 row on page 2.
  const prefix = "ClampSeq";
  for (let i = 1; i <= 11; i++) {
    await seedChild(`${prefix}${String(i).padStart(2, "0")}`, "Nguyễn Văn", `2016-01-${String(i).padStart(2, "0")}`);
  }

  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: `/children?q=${prefix}&page=1&pageSize=10` });
    await expect(page.getByText(`${prefix}01`)).toBeVisible();

    // 1) Stale page confirmation invalidation: navigate to page 2, open delete dialog, then Back to page 1.
    await page.goto(`${fixture.origin}/children?q=${prefix}&page=2&pageSize=10`);
    const page2Checkboxes = page.getByRole("checkbox", { name: /^Chọn (?!tất cả)/ });
    await expect(page2Checkboxes).toHaveCount(1);
    await page2Checkboxes.first().check();

    fixture.clearRecordedRequests();
    await page.getByRole("button", { name: /Xóa/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(`${prefix}01`)).toBeVisible();
    expect(
      fixture.getRecordedRequests().filter((r) => r.pathname.endsWith("/bulk-delete")),
    ).toHaveLength(0);

    // 2) Final-page clamp: return to page 2, delete its only row, verify Web clamps back to page 1 with remaining rows.
    await page.goto(`${fixture.origin}/children?q=${prefix}&page=2&pageSize=10`);
    const finalRowCheckbox = page.getByRole("checkbox", { name: /^Chọn (?!tất cả)/ }).first();
    await expect(finalRowCheckbox).toBeVisible();
    await finalRowCheckbox.check();

    await page.getByRole("button", { name: /Xóa/i }).click();
    const deletePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith("/api/catalog/children/bulk-delete") &&
        res.request().method() === "POST" &&
        res.status() === 204,
    );
    await page.getByRole("dialog").getByRole("button", { name: /^Xóa$/i }).click();
    await deletePromise;

    // URL must clamp off empty page 2 and display remaining page 1 rows.
    await expect(page).not.toHaveURL(/page=2/);
    await expect(page.getByText(`${prefix}01`)).toBeVisible();
  } finally {
    await context.close();
  }
});

test("AC-18, TC-11: confirmed pre-commit rollback (Eym-Bulk-Delete-Outcome: rolled-back) preserves record without replay and allows explicit retry", async ({
  browser,
}) => {
  await seedChild("RollbackConfirmedTarget");
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: "/children?q=RollbackConfirmedTarget" });
    await expect(page.getByText("RollbackConfirmedTarget")).toBeVisible();

    await page.getByRole("checkbox", { name: /RollbackConfirmedTarget/i }).check();
    fixture.clearRecordedRequests();
    fixture.armFault({
      kind: "status_override",
      pathPrefix: "/api/catalog/children/bulk-delete",
      method: "POST",
      status: 500,
      code: "server_error",
      headers: { "Eym-Bulk-Delete-Outcome": "rolled-back" },
      once: true,
    });

    await page.getByRole("button", { name: /Xóa/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Xóa$/i }).click();

    await expect(page.getByRole("alert").first()).toBeVisible();
    expect(
      fixture
        .getRecordedRequests()
        .filter((r) => r.pathname === "/api/catalog/children/bulk-delete" && r.method === "POST"),
    ).toHaveLength(1);
    await expect(page.getByText("RollbackConfirmedTarget")).toBeVisible();

    // Explicit user retry after fault clears succeeds and deletes the record.
    const retryPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith("/api/catalog/children/bulk-delete") &&
        res.request().method() === "POST" &&
        res.status() === 204,
    );
    const dialogVisible = await page.getByRole("dialog").isVisible().catch(() => false);
    if (!dialogVisible) {
      await page.getByRole("checkbox", { name: /RollbackConfirmedTarget/i }).check();
      await page.getByRole("button", { name: /Xóa/i }).click();
    }
    await page.getByRole("dialog").getByRole("button", { name: /^Xóa$/i }).click();
    await retryPromise;
    await expect(page.getByText("RollbackConfirmedTarget")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("AC-18, AC-19, TC-11: uncertain bulk-delete failure (no rollback confirmation) reconciles live state without automatic replay", async ({
  browser,
}) => {
  await seedChild("UncertainDelTarget");
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: "/children?q=UncertainDelTarget" });
    await expect(page.getByText("UncertainDelTarget")).toBeVisible();

    await page.getByRole("checkbox", { name: /UncertainDelTarget/i }).check();
    fixture.clearRecordedRequests();
    fixture.armFault({
      kind: "drop_after_upstream",
      pathPrefix: "/api/catalog/children/bulk-delete",
      method: "POST",
      once: true,
    });

    await page.getByRole("button", { name: /Xóa/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Xóa$/i }).click();

    // Wait for reconciliation reread of /api/catalog/children/paged.
    await expect
      .poll(() =>
        fixture
          .getRecordedRequests()
          .filter((r) => r.pathname === "/api/catalog/children/paged").length,
      )
      .toBeGreaterThanOrEqual(1);

    // Must never automatically replay POST /bulk-delete on uncertain failure.
    const bulkCalls = fixture
      .getRecordedRequests()
      .filter((r) => r.pathname === "/api/catalog/children/bulk-delete" && r.method === "POST");
    expect(bulkCalls).toHaveLength(1);
    await expect(page.getByText("UncertainDelTarget")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("AC-13, AC-14, AC-15: scoped permissions enforce directional Excel grants, Dashboard uses live classroom count with remaining sample widgets, and Assignments uses live reads", async ({
  browser,
}) => {
  await seedChild("LiveOnlyIsolationChild");
  const readOnlyUser = await fixture.createScopedUser("child-view-only", "ScopedPassword!2026", [
    ["CHILD", "VIEW"],
  ]);
  const exportOnlyUser = await fixture.createScopedUser("child-export-only", "ScopedPassword!2026", [
    ["CHILD", "VIEW"],
    ["CHILD", "EXPORT"],
  ]);

  const readOnlyContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const exportOnlyContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const adminContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    // 1) Read-only user sees live row but cannot Create, Edit, Delete, Import, or Export.
    const roPage = await readOnlyContext.newPage();
    await signInThroughUi(roPage, {
      username: readOnlyUser.username,
      password: readOnlyUser.password,
      returnTo: "/children",
    });
    await expect(roPage.getByText("LiveOnlyIsolationChild")).toBeVisible();
    await expect(roPage.getByRole("button", { name: /Thêm/i })).toHaveCount(0);
    await expect(roPage.getByRole("button", { name: /Xóa/i })).toHaveCount(0);
    await expect(roPage.getByRole("button", { name: /Nhập Excel/i })).toHaveCount(0);
    await expect(roPage.getByRole("button", { name: /Xuất Excel/i })).toHaveCount(0);

    // 2) Export-only user sees Export but not Import.
    const expPage = await exportOnlyContext.newPage();
    await signInThroughUi(expPage, {
      username: exportOnlyUser.username,
      password: exportOnlyUser.password,
      returnTo: "/children",
    });
    await expect(expPage.getByText("LiveOnlyIsolationChild")).toBeVisible();
    await expect(expPage.getByRole("button", { name: /Xuất Excel/i })).toBeVisible();
    await expect(expPage.getByRole("button", { name: /Nhập Excel/i })).toHaveCount(0);

    // 3) Dashboard fetches live classroom count while keeping sample badge/isolation for remaining widgets,
    //    and Catechist Assignments loads live scoped API data with no sample badge.
    const adminBearer = await fixture.getAdminBearer();
    const liveClassroomsRes = await fixture.apiRequest("GET", "/api/catalog/classrooms", {
      bearer: adminBearer,
    });
    expect(liveClassroomsRes.status).toBe(200);
    const liveClassroomCount = (liveClassroomsRes.json as unknown[]).length;

    const adminPage = await adminContext.newPage();
    const dashboardClassroomsPromise = adminPage.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/catalog/classrooms" &&
        res.request().method() === "GET" &&
        res.status() === 200,
    );
    await signInThroughUi(adminPage, { returnTo: "/" });
    const dashboardClassroomsRes = await dashboardClassroomsPromise;
    expect(dashboardClassroomsRes.headers()["eym-year-scope"]).toBe("all");
    await expect(
      adminPage.getByRole("region", { name: "Lớp học", exact: true }),
    ).toContainText(String(liveClassroomCount));
    await expect(adminPage.getByText("Dữ liệu mẫu").first()).toBeVisible();
    await expect(adminPage.getByText("LiveOnlyIsolationChild")).toHaveCount(0);

    const assignmentsPromise = adminPage.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/catalog/catechist-assignments" &&
        res.request().method() === "GET" &&
        res.status() === 200,
    );
    await adminPage.goto(`${fixture.origin}/catechist-assignments`);
    const assignmentsRes = await assignmentsPromise;
    expect(assignmentsRes.headers()["eym-year-scope"]).toBe("all");
    await expect(
      adminPage.getByRole("heading", { name: "Phân công giáo lý viên", exact: true }),
    ).toBeVisible();
    await expect(adminPage.getByText("Dữ liệu mẫu")).toHaveCount(0);
    await expect(adminPage.getByText("LiveOnlyIsolationChild")).toHaveCount(0);
  } finally {
    await readOnlyContext.close();
    await exportOnlyContext.close();
    await adminContext.close();
  }
});

test("AC-01, AC-03: Accounts workspace links and unlinks a catechist against live API, preserves both records, and persists state across reload", async ({
  browser,
}) => {
  const adminBearer = await fixture.getAdminBearer();
  const targetUsername = "accounts-link-smoke";
  const userRes = await fixture.apiRequest("POST", "/api/access/users", {
    bearer: adminBearer,
    body: {
      username: targetUsername,
      password: "ScopedPassword!2026",
    },
  });
  expect(userRes.status).toBe(201);
  const targetUserId = userRes.json.id as string;

  const catechistGivenName = "CatLinkSmoke";
  const catechistId = await seedCatechist(catechistGivenName);

  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, { returnTo: "/admin/accounts" });
    await expect(page.getByRole("heading", { name: "Tài khoản", exact: true })).toBeVisible();

    const searchBox = page.getByRole("searchbox", { name: "Tìm kiếm tài khoản" });
    await searchBox.fill(targetUsername);
    const row = page.locator("tbody tr", { hasText: targetUsername });
    await expect(row).toBeVisible();
    await expect(row).toContainText("Chưa liên kết");

    // 1) Link target account to seeded catechist via directory lookup and verify reload persistence.
    await row.getByRole("button", { name: /Liên kết GLV/i }).click();
    const linkDialog = page.getByRole("dialog");
    await expect(linkDialog).toBeVisible();
    await linkDialog
      .getByRole("searchbox", { name: "Tìm giáo lý viên" })
      .fill(catechistGivenName);
    const catechistOption = linkDialog
      .getByRole("list", { name: "Kết quả tìm kiếm giáo lý viên" })
      .getByRole("button", { name: new RegExp(catechistId, "i") });
    await expect(catechistOption).toBeVisible();
    await catechistOption.click();

    const linkPromise = page.waitForResponse(
      (res) =>
        new URL(res.url()).pathname.toLowerCase() ===
          `/api/access/users/${targetUserId}/catechists/${catechistId}`.toLowerCase() &&
        res.request().method() === "PUT" &&
        res.ok(),
    );
    await linkDialog
      .getByRole("button", { name: "Xác nhận liên kết", exact: true })
      .click();
    await linkPromise;

    await expect(linkDialog).toHaveCount(0);
    await expect(row).toContainText(catechistGivenName);
    await expect(row).toContainText(catechistId);
    await expect(row.getByRole("button", { name: /Hủy liên kết/i })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Tài khoản", exact: true })).toBeVisible();
    await page.getByRole("searchbox", { name: "Tìm kiếm tài khoản" }).fill(targetUsername);
    const linkedRow = page.locator("tbody tr", { hasText: targetUsername });
    await expect(linkedRow).toBeVisible();
    await expect(linkedRow).toContainText(catechistGivenName);
    await expect(linkedRow).toContainText(catechistId);
    await expect(linkedRow.getByRole("button", { name: /Hủy liên kết/i })).toBeVisible();

    const usersAfterLinkRes = await fixture.apiRequest(
      "GET",
      `/api/access/users?q=${encodeURIComponent(targetUsername)}&page=1&pageSize=25`,
      { bearer: adminBearer },
    );
    expect(usersAfterLinkRes.status).toBe(200);
    const linkedAccount = (
      usersAfterLinkRes.json.items as Array<{
        id: string;
        username: string;
        catechistId?: string | null;
      }>
    ).find((item) => item.id === targetUserId);
    expect(linkedAccount?.username).toBe(targetUsername);
    expect(linkedAccount?.catechistId?.toLowerCase()).toBe(catechistId.toLowerCase());

    // 2) Confirm unlink, verify both records remain intact, and verify reload persistence.
    await linkedRow.getByRole("button", { name: /Hủy liên kết/i }).click();
    const unlinkDialog = page.getByRole("alertdialog");
    await expect(unlinkDialog).toBeVisible();
    await expect(unlinkDialog).toContainText(targetUsername);
    await expect(unlinkDialog).toContainText(catechistId);

    const unlinkPromise = page.waitForResponse(
      (res) =>
        new URL(res.url()).pathname.toLowerCase() ===
          `/api/access/users/${targetUserId}/catechists/${catechistId}`.toLowerCase() &&
        res.request().method() === "DELETE" &&
        res.ok(),
    );
    await unlinkDialog
      .getByRole("button", { name: "Hủy liên kết", exact: true })
      .click();
    await unlinkPromise;

    await expect(unlinkDialog).toHaveCount(0);
    await expect(linkedRow).toContainText("Chưa liên kết");
    await expect(linkedRow).not.toContainText(catechistId);
    await expect(linkedRow.getByRole("button", { name: /Liên kết GLV/i })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Tài khoản", exact: true })).toBeVisible();
    await page.getByRole("searchbox", { name: "Tìm kiếm tài khoản" }).fill(targetUsername);
    const unlinkedRow = page.locator("tbody tr", { hasText: targetUsername });
    await expect(unlinkedRow).toBeVisible();
    await expect(unlinkedRow).toContainText("Chưa liên kết");
    await expect(unlinkedRow).not.toContainText(catechistId);
    await expect(unlinkedRow.getByRole("button", { name: /Liên kết GLV/i })).toBeVisible();

    const usersAfterUnlinkRes = await fixture.apiRequest(
      "GET",
      `/api/access/users?q=${encodeURIComponent(targetUsername)}&page=1&pageSize=25`,
      { bearer: adminBearer },
    );
    expect(usersAfterUnlinkRes.status).toBe(200);
    const unlinkedAccount = (
      usersAfterUnlinkRes.json.items as Array<{
        id: string;
        username: string;
        catechistId?: string | null;
      }>
    ).find((item) => item.id === targetUserId);
    expect(unlinkedAccount?.username).toBe(targetUsername);
    expect(unlinkedAccount?.catechistId ?? null).toBeNull();

    const catechistAfterUnlinkRes = await fixture.apiRequest(
      "GET",
      `/api/catalog/catechists/${catechistId}`,
      { bearer: adminBearer },
    );
    expect(catechistAfterUnlinkRes.status).toBe(200);
    expect((catechistAfterUnlinkRes.json.id as string).toLowerCase()).toBe(
      catechistId.toLowerCase(),
    );
  } finally {
    await context.close();
  }
});