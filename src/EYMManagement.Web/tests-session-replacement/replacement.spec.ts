import crypto from "node:crypto";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { startReplacementHttpsFixture } from "./https-fixture.mjs";

let fixture: Awaited<ReturnType<typeof startReplacementHttpsFixture>>;

test.beforeAll(async () => {
  fixture = await startReplacementHttpsFixture();
});

test.afterAll(async () => {
  await fixture?.close();
});

test.afterEach(() => {
  fixture?.setActiveBundle("v2");
  fixture?.clearFault();
  fixture?.clearRecordedRequests();
});

interface CapturedLoginGrant {
  familyId: string;
  accessToken: string;
  cookieName: string;
  cookieValue: string;
}

async function signInThroughUi(
  page: Page,
  context: BrowserContext,
  options: { username?: string; password?: string; returnTo?: string } = {},
): Promise<CapturedLoginGrant> {
  const username = options.username ?? fixture.username;
  const password = options.password ?? fixture.password;
  const loginUrl = options.returnTo
    ? `${fixture.origin}/login?returnTo=${encodeURIComponent(options.returnTo)}`
    : `${fixture.origin}/login`;

  let familyId = "";
  let accessToken = "";
  const onResponse = async (res: import("@playwright/test").Response) => {
    const url = new URL(res.url());
    if (url.pathname === "/api/access/session/login" && res.status() === 200) {
      familyId = res.headers()["eym-session-id"] ?? "";
      try {
        const body = (await res.json()) as { accessToken?: string };
        accessToken = body.accessToken ?? "";
      } catch {
        // Ignore non-JSON.
      }
    }
  };
  page.on("response", onResponse);
  try {
    await page.goto(loginUrl);
    await page.getByLabel("Tên đăng nhập").fill(username);
    await page.getByLabel("Mật khẩu").fill(password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
  } finally {
    page.off("response", onResponse);
  }

  const cookies = await context.cookies(fixture.origin);
  const scopedName = familyId ? `__Host-EymRefresh-${familyId}` : "";
  const matchedCookie =
    cookies.find((c) => scopedName && c.name === scopedName) ??
    cookies.find((c) => c.name === "__Host-EymRefresh");

  return {
    familyId,
    accessToken,
    cookieName: matchedCookie?.name ?? "",
    cookieValue: matchedCookie?.value ?? "",
  };
}

function withDeadline<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Timed out after ${ms}ms waiting for: ${label}`)), ms),
    ),
  ]);
}

async function getScopedRefreshCookies(context: BrowserContext) {
  const cookies = await context.cookies(fixture.origin);
  return cookies.filter((c) => c.name.startsWith("__Host-EymRefresh-"));
}

async function assertGrantRevokedUpstream(grant: {
  familyId: string;
  accessToken: string | null | undefined;
  cookieName: string;
  cookieValue: string;
}) {
  expect(grant.familyId, "Captured family ID is required for targeted upstream probe.").toBeTruthy();
  expect(grant.accessToken, "Captured bearer token is required for upstream probe.").toBeTruthy();
  expect(grant.cookieName, "Captured refresh cookie name is required for upstream probe.").toBeTruthy();
  expect(grant.cookieValue, "Captured refresh cookie value is required for upstream probe.").toBeTruthy();

  const meProbe = await fixture.apiRequest("GET", "/api/access/me", {
    bearer: grant.accessToken!,
  });
  expect(meProbe.status, `Bearer for revoked family ${grant.familyId} must return 401.`).toBe(401);

  const refreshProbe = await fixture.apiRequest("POST", "/api/access/session/refresh", {
    headers: {
      Origin: fixture.origin,
      "Eym-Session-Id": grant.familyId,
      Cookie: `${grant.cookieName}=${grant.cookieValue}`,
    },
  });
  expect(
    refreshProbe.status,
    `Targeted refresh for revoked family ${grant.familyId} (${grant.cookieName}) must return 401.`,
  ).toBe(401);
}

test("CONV-06 / AC-01: browser signs in cleanly after uncertain renewal retains stale family and refresh cookie is missing", async ({
  browser,
}) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await signInThroughUi(page, context, { returnTo: "/children" });
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Force an uncertain refresh so the durable journal retains the stale family reference.
    fixture.armFault({
      kind: "drop_after_upstream",
      exactPath: "/api/access/session/refresh",
      method: "POST",
      once: true,
    });
    await page.reload();
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });

    // Remove all browser cookies to simulate lost refresh cookie while stale family reference remains in IndexedDB.
    await context.clearCookies();
    fixture.clearFault();
    fixture.clearRecordedRequests();

    // Deliberate sign-in must succeed and establish a fresh scoped session.
    await page.getByLabel("Tên đăng nhập").fill(fixture.username);
    await page.getByLabel("Mật khẩu").fill(fixture.password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    const scopedCookies = await getScopedRefreshCookies(context);
    expect(
      scopedCookies.length,
      "Prepared browser sign-in must issue a family-scoped __Host-EymRefresh-<family-id> cookie.",
    ).toBeGreaterThanOrEqual(1);
    expect(scopedCookies[0].httpOnly).toBe(true);
    expect(scopedCookies[0].secure).toBe(true);
    expect(scopedCookies[0].sameSite).toBe("Strict");
  } finally {
    await context.close();
  }
});

test("CONV-07 / AC-02, AC-08: rejected credentials in Tab B keep active peer Tab A protected requests, renewal, restoration, and separate context intact", async ({
  browser,
}) => {
  const sharedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const independentContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const tabB = await sharedContext.newPage();
    await tabB.goto(`${fixture.origin}/login`);
    await expect(tabB.getByLabel("Tên đăng nhập")).toBeVisible();

    const tabA = await sharedContext.newPage();
    const grantA = await signInThroughUi(tabA, sharedContext, { returnTo: "/children" });
    await expect(tabA.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
    expect(grantA.familyId).toBeTruthy();

    const otherContextTab = await independentContext.newPage();
    await signInThroughUi(otherContextTab, independentContext, { returnTo: "/children" });
    await expect(otherContextTab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    fixture.clearRecordedRequests();

    const rejectionPromise = tabB.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/access/session/login" &&
        res.request().method() === "POST",
    );
    await tabB.getByLabel("Tên đăng nhập").fill(fixture.username);
    await tabB.getByLabel("Mật khẩu").fill("WrongPassword!999");
    await tabB.getByRole("button", { name: "Đăng nhập", exact: true }).click();

    const rejectionRes = await rejectionPromise;
    expect(rejectionRes.status(), "Tab B must receive actual 401 credential rejection.").toBe(401);
    await expect(tabB.getByRole("alert")).toBeVisible({ timeout: 10_000 });
    await expect(tabB).toHaveURL(/\/login/);

    // No targeted logout may have been sent for Tab A's active family.
    expect(
      fixture
        .getRecordedRequests()
        .filter((r) => r.pathname === "/api/access/session/logout"),
    ).toHaveLength(0);

    // Tab A retains live protected request capability, actual renewal, and reload restoration.
    const protectedRes = await fixture.apiRequest("GET", "/api/access/me", {
      bearer: grantA.accessToken,
    });
    expect(protectedRes.status).toBe(200);

    const tabARefreshPromise = tabA.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/access/session/refresh" &&
        res.request().method() === "POST",
    );
    await tabA.reload();
    const tabARefresh = await tabARefreshPromise;
    expect(tabARefresh.status(), "Tab A must renew cleanly after Tab B rejection.").toBe(200);
    await expect(tabA).not.toHaveURL(/\/login/, { timeout: 10_000 });
    await expect(tabA.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Separate context also renews and restores cleanly.
    const indepRefreshPromise = otherContextTab.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/access/session/refresh" &&
        res.request().method() === "POST",
    );
    await otherContextTab.reload();
    expect((await indepRefreshPromise).status()).toBe(200);
    await expect(otherContextTab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
  } finally {
    await sharedContext.close();
    await independentContext.close();
  }
});

test("AC-03, AC-08, TC-04: account switch ends prior family (bearer & targeted refresh), invalidates peer cached content, and preserves separate context", async ({
  browser,
}) => {
  const userB = await fixture.createScopedUser("browser-switch-b", "SwitchBrowserPass!2026", [
    ["CATECHIST", "VIEW"],
  ]);

  const sharedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const independentContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const tabB = await sharedContext.newPage();
    await tabB.goto(`${fixture.origin}/login?returnTo=%2Fcatechists`);
    await expect(tabB.getByLabel("Tên đăng nhập")).toBeVisible();

    const tabA = await sharedContext.newPage();
    const priorGrant = await signInThroughUi(tabA, sharedContext, { returnTo: "/children" });
    await expect(tabA.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    const otherDevice = await independentContext.newPage();
    await signInThroughUi(otherDevice, independentContext, { returnTo: "/children" });
    await expect(otherDevice.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Tab B switches accounts to userB (who has CATECHIST:VIEW but NOT CHILD:VIEW).
    await tabB.getByLabel("Tên đăng nhập").fill(userB.username);
    await tabB.getByLabel("Mật khẩu").fill(userB.password);
    await tabB.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(tabB).not.toHaveURL(/\/login/, { timeout: 15_000 });
    await expect(tabB.getByRole("heading", { name: "Giáo lý viên", exact: true })).toBeVisible();

    // Verify exact prior family bearer AND targeted refresh with Eym-Session-Id are revoked upstream.
    await assertGrantRevokedUpstream(priorGrant);

    // Tab A must NOT retain user A's protected /children content.
    await expect(tabA.getByRole("heading", { name: "Thiếu nhi", exact: true })).toHaveCount(0, {
      timeout: 10_000,
    });

    // Separate browser context for admin remains signed in and renews cleanly.
    const indepRefresh = otherDevice.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/access/session/refresh" &&
        res.request().method() === "POST",
    );
    await otherDevice.reload();
    expect((await indepRefresh).status()).toBe(200);
    await expect(otherDevice.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
  } finally {
    await sharedContext.close();
    await independentContext.close();
  }
});

test("AC-05, AC-06, AC-08, TC-02, TC-03: overlapping sign-out beats held unusable-body login with real Set-Cookie, requires pending retry, revokes both families, and preserves separate context", async ({
  browser,
}) => {
  const sharedContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const independentContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const tabB = await sharedContext.newPage();
    await tabB.goto(`${fixture.origin}/login`);
    await expect(tabB.getByLabel("Tên đăng nhập")).toBeVisible();

    const tabA = await sharedContext.newPage();
    const priorGrant = await signInThroughUi(tabA, sharedContext, { returnTo: "/children" });
    await expect(tabA.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Independent context for the SAME account must survive the entire overlapping close sequence.
    const independentTab = await independentContext.newPage();
    const independentGrant = await signInThroughUi(independentTab, independentContext, {
      returnTo: "/children",
    });
    await expect(independentTab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Match ONLY exact /api/access/session/login (not /login-attempt or /login-attempt/close).
    // Witness the real upstream grant + Set-Cookie, hold delivery until Tab A durably records sign-out,
    // then deliver the real Set-Cookie headers with an unusable JSON body.
    let heldReplacement!: {
      sessionId: string | null;
      accessToken: string | null;
      cookies: { name: string; value: string }[];
      release: () => void;
    };
    let notifyLoginHeld!: () => void;
    const loginHeldPromise = new Promise<void>((resolve) => {
      notifyLoginHeld = resolve;
    });
    fixture.armFault({
      kind: "headers_then_corrupt_body",
      exactPath: "/api/access/session/login",
      method: "POST",
      once: true,
      holdBeforeDeliver: true,
      onHeld: (captured: typeof heldReplacement) => {
        heldReplacement = captured;
        notifyLoginHeld();
      },
    });

    await tabB.getByLabel("Tên đăng nhập").fill(fixture.username);
    await tabB.getByLabel("Mật khẩu").fill(fixture.password);
    await tabB.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await loginHeldPromise;

    expect(heldReplacement.sessionId, "Upstream login must have issued a replacement family.").toBeTruthy();
    expect(heldReplacement.accessToken, "Upstream login must have issued a replacement bearer.").toBeTruthy();
    const expectedReplacementCookieName = `__Host-EymRefresh-${heldReplacement.sessionId}`;
    const replacementCookie = heldReplacement.cookies.find(
      (c) => c.name === expectedReplacementCookieName,
    );
    expect(
      replacementCookie?.value,
      `Upstream prepared login must issue exact family-scoped cookie ${expectedReplacementCookieName}.`,
    ).toBeTruthy();

    // Drop the first attempt-close response so pending sign-out is guaranteed to remain unconfirmed
    // and require deliberate retry after reload, Back, and new tab.
    fixture.armFault({
      kind: "drop_after_upstream",
      exactPath: "/api/access/session/login-attempt/close",
      method: "POST",
      once: true,
    });

    await tabA.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await tabA.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(tabA).toHaveURL(/\/login/, { timeout: 10_000 });
    // Verify Tab A has durably entered logout_pending BEFORE releasing the corrupt-body response to Tab B.
    const retryBtn = tabA.getByRole("button", { name: /Thử lại đăng xuất/i });
    await expect(retryBtn).toBeVisible({ timeout: 10_000 });

    // Deliver the real Set-Cookie + corrupt body to Tab B AFTER durable close was recorded
    // and witness live browser receipt, unusable JSON body, and scoped cookie application in Chromium.
    const tabBCorruptResponsePromise = tabB.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/access/session/login" &&
        res.request().method() === "POST",
    );
    heldReplacement.release();
    const tabBCorruptRes = await tabBCorruptResponsePromise;
    expect(tabBCorruptRes.status(), "Tab B must receive the upstream 200 headers with corrupt body.").toBe(200);
    const rawCorruptBody = await tabBCorruptRes.text();
    expect(() => JSON.parse(rawCorruptBody), "Delivered browser response body must be unusable JSON.").toThrow();
    const cookiesAfterCorrupt = await sharedContext.cookies(fixture.origin);
    expect(
      cookiesAfterCorrupt.some(
        (c) => c.name === expectedReplacementCookieName && c.value === replacementCookie!.value,
      ),
      `Chromium must have applied exact scoped cookie ${expectedReplacementCookieName} from the corrupt-body response.`,
    ).toBe(true);
    await expect(tabB).toHaveURL(/\/login/, { timeout: 10_000 });

    // Reload, Back, and a newly opened tab must stay closed in logout_pending with retry offered.
    await tabA.reload();
    await expect(tabA).toHaveURL(/\/login/);
    await tabA.goBack();
    await expect(tabA).toHaveURL(/\/login/);

    const tabC = await sharedContext.newPage();
    await tabC.goto(`${fixture.origin}/children`);
    await expect(tabC).toHaveURL(/\/login/, { timeout: 10_000 });

    // Pending recovery MUST explicitly require deliberate retry (no optional skip).
    await expect(retryBtn).toBeVisible({ timeout: 10_000 });

    // QA-06: WHILE shared close is durably pending, witness independent same-account protected
    // access, exact independent-family renewal, and reload restoration, then reassert shared pending.
    const indepMeWhilePending = await fixture.apiRequest("GET", "/api/access/me", {
      bearer: independentGrant.accessToken,
    });
    expect(
      indepMeWhilePending.status,
      "Independent context bearer must remain valid while shared close is pending.",
    ).toBe(200);
    const indepRefreshWhilePending = independentTab.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/access/session/refresh" &&
        res.request().method() === "POST",
    );
    await independentTab.reload();
    const indepRefreshRes = await indepRefreshWhilePending;
    expect(
      indepRefreshRes.status(),
      "Independent context must renew cleanly while shared close is pending.",
    ).toBe(200);
    expect(indepRefreshRes.headers()["eym-session-id"]).toBe(independentGrant.familyId);
    await expect(independentTab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Bracket the pending window: shared context must STILL be durably logout_pending after independent probes.
    await expect(tabA).toHaveURL(/\/login/);
    await expect(retryBtn).toBeVisible();

    fixture.clearFault();
    await retryBtn.click();
    await expect(tabA.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });

    // Independently verify BOTH pinned prior family AND overlapping replacement family are revoked upstream.
    await assertGrantRevokedUpstream(priorGrant);
    await assertGrantRevokedUpstream({
      familyId: heldReplacement.sessionId!,
      accessToken: heldReplacement.accessToken,
      cookieName: replacementCookie!.name,
      cookieValue: replacementCookie!.value,
    });

    // After confirmed close, deliberate sign-in succeeds in the shared context.
    await signInThroughUi(tabA, sharedContext, { returnTo: "/children" });
    await expect(tabA.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // QA-01: Distinct overlapping LOST credential response in a fresh context:
    // prepare Tab B on /login BEFORE Tab A signs in, hold the issued credential response until
    // durable peer close is recorded, then drop the response and prove deliberate retry settles both targets.
    const lostContext = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      const tabBLost = await lostContext.newPage();
      await tabBLost.goto(`${fixture.origin}/login`);
      await expect(tabBLost.getByLabel("Tên đăng nhập")).toBeVisible();

      const tabALost = await lostContext.newPage();
      const priorGrant2 = await signInThroughUi(tabALost, lostContext, { returnTo: "/children" });
      await expect(tabALost.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

      let heldLostLogin!: {
        sessionId: string | null;
        accessToken: string | null;
        requestAttemptId: string | null;
        requestSessionId: string | null;
        cookies: { name: string; value: string }[];
        drop: () => void;
      };
      let notifyLostHeld!: () => void;
      const lostHeldPromise = new Promise<void>((r) => { notifyLostHeld = r; });
      fixture.armFault({
        kind: "drop_after_upstream",
        exactPath: "/api/access/session/login",
        method: "POST",
        once: true,
        holdBeforeDrop: true,
        onHeld: (captured: typeof heldLostLogin) => {
          heldLostLogin = captured;
          notifyLostHeld();
        },
      });

      await tabBLost.getByLabel("Tên đăng nhập").fill(fixture.username);
      await tabBLost.getByLabel("Mật khẩu").fill(fixture.password);
      await tabBLost.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await withDeadline(lostHeldPromise, 10_000, "overlapping lost login upstream hold");

      const heldAttemptId = heldLostLogin.requestAttemptId ?? "";
      expect(heldAttemptId, "Overlapping login must carry a canonical Eym-Login-Attempt-Id.").toBeTruthy();
      expect(heldLostLogin.requestSessionId, "Overlapping login must pin prior family ID.").toBe(priorGrant2.familyId);
      const lostCookie = heldLostLogin.cookies.find(
        (c) => c.name === `__Host-EymRefresh-${heldLostLogin.sessionId}`,
      );
      expect(lostCookie?.value, "Lost overlapping login must have issued an exact scoped cookie.").toBeTruthy();

      // Target ONLY the exact held attempt ID on attempt-close drop, capture the upstream terminal 204
      // + matching attempt receipt, and witness the dropped browser failure BEFORE dropping the held login.
      let firstAttemptCloseCaptured: { status: number; attemptId: string | null } | null = null;
      fixture.armFault({
        kind: "drop_after_upstream",
        exactPath: "/api/access/session/login-attempt/close",
        method: "POST",
        matchHeader: { name: "eym-login-attempt-id", value: heldAttemptId },
        once: true,
        onUpstreamCaptured: (captured: { status: number; attemptId: string | null }) => {
          firstAttemptCloseCaptured = captured;
        },
      });
      const priorFamilyClosePromise = tabALost.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/access/session/logout" &&
          res.request().method() === "POST" &&
          res.request().headers()["eym-session-id"] === priorGrant2.familyId &&
          res.headers()["eym-session-id"] === priorGrant2.familyId &&
          res.status() === 204,
      );
      const firstAttemptCloseBrowserFailure = tabALost.waitForEvent(
        "requestfailed",
        (req) =>
          new URL(req.url()).pathname === "/api/access/session/login-attempt/close" &&
          req.method() === "POST",
      );
      await tabALost.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
      await tabALost.getByRole("button", { name: "Đăng xuất", exact: true }).click();
      await withDeadline(priorFamilyClosePromise, 10_000, "prior family targeted logout 204 confirmation");
      await expect
        .poll(() => firstAttemptCloseCaptured !== null, { timeout: 10_000 })
        .toBe(true);
      expect(
        firstAttemptCloseCaptured!.status,
        "First attempt-close must commit upstream terminal 204 before the response is dropped.",
      ).toBe(204);
      expect(
        firstAttemptCloseCaptured!.attemptId,
        "First attempt-close upstream 204 must echo the exact held attempt ID.",
      ).toBe(heldAttemptId);
      await withDeadline(
        firstAttemptCloseBrowserFailure,
        10_000,
        "dropped first attempt-close browser failure",
      );
      const retryLostBtn = tabALost.getByRole("button", { name: /Thử lại đăng xuất/i });
      await expect(retryLostBtn).toBeVisible({ timeout: 10_000 });

      // Drop the held credential response AFTER upstream terminal 204 close & browser uncertainty are witnessed,
      // and witness the lost browser response settle on tabBLost before reload.
      const lostBrowserFailure = tabBLost.waitForEvent(
        "requestfailed",
        (req) => new URL(req.url()).pathname === "/api/access/session/login" && req.method() === "POST",
      );
      heldLostLogin.drop();
      await withDeadline(lostBrowserFailure, 10_000, "lost browser credential request failure");

      await tabALost.reload();
      await expect(retryLostBtn).toBeVisible({ timeout: 10_000 });
      fixture.clearFault();

      const attemptCloseConfirm = tabALost.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/access/session/login-attempt/close" &&
          res.request().method() === "POST" &&
          res.request().headers()["eym-login-attempt-id"] === heldAttemptId &&
          res.headers()["eym-login-attempt-id"] === heldAttemptId &&
          res.status() === 204,
      );
      await retryLostBtn.click();
      await withDeadline(attemptCloseConfirm, 10_000, `retry confirmation for exact attempt ${heldAttemptId}`);
      await expect(tabALost.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });

      await assertGrantRevokedUpstream(priorGrant2);
      await assertGrantRevokedUpstream({
        familyId: heldLostLogin.sessionId!,
        accessToken: heldLostLogin.accessToken,
        cookieName: lostCookie!.name,
        cookieValue: lostCookie!.value,
      });
    } finally {
      await lostContext.close();
    }
  } finally {
    await sharedContext.close();
    await independentContext.close();
  }
});

test("AC-06, TC-02, TC-03: tab departure during in-flight login followed by peer sign-out revokes both prior and departed-tab grants upstream", async ({
  browser,
}) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const tabB = await context.newPage();
    await tabB.goto(`${fixture.origin}/login`);
    await expect(tabB.getByLabel("Tên đăng nhập")).toBeVisible();

    const tabA = await context.newPage();
    const priorGrant = await signInThroughUi(tabA, context, { returnTo: "/children" });
    await expect(tabA.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    let departedGrant!: {
      sessionId: string | null;
      accessToken: string | null;
      cookies: { name: string; value: string }[];
      release: () => void;
    };
    let notifyLoginHeld!: () => void;
    const loginHeld = new Promise<void>((resolve) => {
      notifyLoginHeld = resolve;
    });
    fixture.armFault({
      kind: "hold_before_reply",
      exactPath: "/api/access/session/login",
      method: "POST",
      once: true,
      onHeld: (captured: typeof departedGrant) => {
        departedGrant = captured;
        notifyLoginHeld();
      },
    });

    await tabB.getByLabel("Tên đăng nhập").fill(fixture.username);
    await tabB.getByLabel("Mật khẩu").fill(fixture.password);
    await tabB.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await loginHeld;

    expect(departedGrant.sessionId, "Upstream must have issued a session for departed Tab B.").toBeTruthy();
    expect(departedGrant.accessToken, "Upstream must have issued a bearer for departed Tab B.").toBeTruthy();
    const departedCookie = departedGrant.cookies.find(
      (c) =>
        c.name === `__Host-EymRefresh-${departedGrant.sessionId}` ||
        c.name === "__Host-EymRefresh",
    );
    expect(departedCookie?.value, "Upstream must have issued a refresh cookie for departed Tab B.").toBeTruthy();

    // Tab B abruptly closes while login is unresolved.
    await tabB.close();
    departedGrant.release();

    // Tab A signs out; close must settle both prior family and departed tab's prepared attempt.
    await tabA.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await tabA.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(tabA).toHaveURL(/\/login/, { timeout: 10_000 });
    await expect(tabA.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });

    await tabA.reload();
    await expect(tabA).toHaveURL(/\/login/);

    // Independently probe BOTH prior and departed-tab grants via bearer and targeted refresh.
    await assertGrantRevokedUpstream(priorGrant);
    await assertGrantRevokedUpstream({
      familyId: departedGrant.sessionId!,
      accessToken: departedGrant.accessToken,
      cookieName: departedCookie!.name,
      cookieValue: departedCookie!.value,
    });
  } finally {
    await context.close();
  }
});

test("AC-07, TC-04: late real Set-Cookie headers from older login/refresh/logout delivered to live Chromium cannot overwrite newer verified session, and unconfirmed issuance requires deliberate sign-in", async ({
  browser,
}) => {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    // Part A: Unconfirmed login (witness actual upstream issuance before dropping response, with no pending sign-out)
    // grants no silent restoration on reload and allows deliberate sign-in.
    const unconfirmedPage = await context.newPage();
    await unconfirmedPage.goto(`${fixture.origin}/login`);
    let unconfirmedCaptured: { sessionId: string | null; accessToken: string | null } | null = null;
    fixture.armFault({
      kind: "drop_after_upstream",
      exactPath: "/api/access/session/login",
      method: "POST",
      once: true,
      onUpstreamCaptured: (captured: { sessionId: string | null; accessToken: string | null }) => {
        unconfirmedCaptured = captured;
      },
    });
    await unconfirmedPage.getByLabel("Tên đăng nhập").fill(fixture.username);
    await unconfirmedPage.getByLabel("Mật khẩu").fill(fixture.password);
    await unconfirmedPage.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect.poll(() => Boolean(unconfirmedCaptured?.sessionId), { timeout: 10_000 }).toBe(true);
    expect(unconfirmedCaptured!.accessToken).toBeTruthy();
    await expect(unconfirmedPage).toHaveURL(/\/login/, { timeout: 10_000 });
    await unconfirmedPage.reload();
    await expect(unconfirmedPage).toHaveURL(/\/login/);

    // Part B: Open newerTab on /login BEFORE olderSession signs in so newerTab shows the sign-in form.
    const newerTab = await context.newPage();
    await newerTab.goto(`${fixture.origin}/login?returnTo=%2Fchildren`);
    await expect(newerTab.getByLabel("Tên đăng nhập")).toBeVisible();

    const olderSession = await signInThroughUi(unconfirmedPage, context, { returnTo: "/children" });
    await expect(unconfirmedPage.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();
    const olderCookieName = `__Host-EymRefresh-${olderSession.familyId}`;
    const olderCookieBefore = (await context.cookies(fixture.origin)).find((c) => c.name === olderCookieName);
    expect(olderCookieBefore?.value, `Older session must own exact scoped cookie ${olderCookieName} before late ops.`).toBeTruthy();

    // Start older scoped refresh, older prepared login, AND older scoped logout BEFORE newer admission
    // and hold all three upstream responses with named deadlines.
    let heldOlderRefresh!: { cookies: { name: string; value: string }[]; release: () => void };
    let notifyOlderRefreshHeld!: () => void;
    const olderRefreshHeld = new Promise<void>((r) => { notifyOlderRefreshHeld = r; });
    fixture.armFault({
      kind: "hold_before_reply",
      exactPath: "/api/access/session/refresh",
      method: "POST",
      once: true,
      onHeld: (captured: typeof heldOlderRefresh) => {
        heldOlderRefresh = captured;
        notifyOlderRefreshHeld();
      },
    });
    const olderRefreshInFlight = unconfirmedPage.evaluate(
      async ({ oldId }) => {
        const res = await fetch("/api/access/session/refresh", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Eym-Session-Id": oldId },
        });
        return res.status;
      },
      { oldId: olderSession.familyId },
    );
    await withDeadline(olderRefreshHeld, 10_000, "held older refresh upstream response");
    const expectedRotatedOlderVal = heldOlderRefresh.cookies.find((c) => c.name === olderCookieName)?.value;
    expect(expectedRotatedOlderVal, "Held older refresh must emit a rotated scoped cookie value.").toBeTruthy();
    expect(
      expectedRotatedOlderVal,
      "Rotated older refresh cookie value must differ from pre-release value.",
    ).not.toBe(olderCookieBefore!.value);

    // Open a dedicated older session whose deletion response will be held across newer admission.
    const olderDelAttempt = await unconfirmedPage.evaluate(async () => {
      const res = await fetch("/api/access/session/login-attempt", { method: "POST", credentials: "same-origin" });
      return { status: res.status, attemptId: res.headers.get("eym-login-attempt-id") ?? "" };
    });
    expect(olderDelAttempt.status).toBe(201);
    const olderDelLogin = await unconfirmedPage.evaluate(
      async ({ attemptId, username, password }) => {
        const res = await fetch("/api/access/session/login", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "Eym-Login-Attempt-Id": attemptId },
          body: JSON.stringify({ username, password }),
        });
        return { status: res.status, familyId: res.headers.get("eym-session-id") ?? "" };
      },
      { attemptId: olderDelAttempt.attemptId, username: fixture.username, password: fixture.password },
    );
    expect(olderDelLogin.status).toBe(200);
    const olderDelCookieName = `__Host-EymRefresh-${olderDelLogin.familyId}`;
    let heldOlderLogout!: { release: () => void };
    let notifyOlderLogoutHeld!: () => void;
    const olderLogoutHeld = new Promise<void>((r) => { notifyOlderLogoutHeld = r; });
    fixture.armFault({
      kind: "hold_before_reply",
      exactPath: "/api/access/session/logout",
      method: "POST",
      once: true,
      onHeld: (captured: typeof heldOlderLogout) => {
        heldOlderLogout = captured;
        notifyOlderLogoutHeld();
      },
    });
    const olderLogoutInFlight = unconfirmedPage.evaluate(
      async ({ oldId }) => {
        const res = await fetch("/api/access/session/logout", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Eym-Session-Id": oldId },
        });
        return res.status;
      },
      { oldId: olderDelLogin.familyId },
    );
    await withDeadline(olderLogoutHeld, 10_000, "held older logout upstream response");

    // Also start an older prepared login BEFORE newer admission and hold its upstream response.
    const olderLoginAttemptRes = await unconfirmedPage.evaluate(async () => {
      const res = await fetch("/api/access/session/login-attempt", { method: "POST", credentials: "same-origin" });
      return { status: res.status, attemptId: res.headers.get("eym-login-attempt-id") ?? "" };
    });
    expect(olderLoginAttemptRes.status).toBe(201);
    let heldOlderLogin!: { sessionId: string | null; cookies: { name: string; value: string }[]; release: () => void };
    let notifyOlderLoginHeld!: () => void;
    const olderLoginHeld = new Promise<void>((r) => { notifyOlderLoginHeld = r; });
    fixture.armFault({
      kind: "hold_before_reply",
      exactPath: "/api/access/session/login",
      method: "POST",
      once: true,
      onHeld: (captured: typeof heldOlderLogin) => {
        heldOlderLogin = captured;
        notifyOlderLoginHeld();
      },
    });
    const olderLoginInFlight = unconfirmedPage.evaluate(
      async ({ attemptId, username, password }) => {
        const res = await fetch("/api/access/session/login", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "Eym-Login-Attempt-Id": attemptId },
          body: JSON.stringify({ username, password }),
        });
        return res.status;
      },
      { attemptId: olderLoginAttemptRes.attemptId, username: fixture.username, password: fixture.password },
    );
    await withDeadline(olderLoginHeld, 10_000, "held older prepared login upstream response");
    const heldOldLoginCookieName = `__Host-EymRefresh-${heldOlderLogin.sessionId}`;
    const expectedOldLoginVal = heldOlderLogin.cookies.find((c) => c.name === heldOldLoginCookieName)?.value;
    expect(expectedOldLoginVal, "Held older prepared login must emit an exact scoped cookie value.").toBeTruthy();

    // Now switch to a fresh verified session in newerTab (newer admission happens while older responses are held).
    let newerFamilyId = "";
    let newerAccessToken = "";
    const onNewerLogin = async (res: import("@playwright/test").Response) => {
      if (new URL(res.url()).pathname === "/api/access/session/login" && res.status() === 200) {
        newerFamilyId = res.headers()["eym-session-id"] ?? "";
        try {
          const body = (await res.json()) as { accessToken?: string };
          newerAccessToken = body.accessToken ?? "";
        } catch {
          // Ignore non-JSON.
        }
      }
    };
    newerTab.on("response", onNewerLogin);
    try {
      await newerTab.getByLabel("Tên đăng nhập").fill(fixture.username);
      await newerTab.getByLabel("Mật khẩu").fill(fixture.password);
      await newerTab.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await expect(newerTab).not.toHaveURL(/\/login/, { timeout: 15_000 });
    } finally {
      newerTab.off("response", onNewerLogin);
    }
    await expect(newerTab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    const newerScopedCookies = await getScopedRefreshCookies(context);
    const newerCookie = newerScopedCookies.find(
      (c) => c.name === `__Host-EymRefresh-${newerFamilyId}`,
    );
    expect(newerCookie, "Newer session must own its family-scoped cookie slot.").toBeDefined();
    expect(newerCookie!.httpOnly).toBe(true);
    expect(newerCookie!.secure).toBe(true);
    expect(newerCookie!.sameSite).toBe("Strict");

    const newerGrant: CapturedLoginGrant = {
      familyId: newerFamilyId,
      accessToken: newerAccessToken,
      cookieName: newerCookie!.name,
      cookieValue: newerCookie!.value,
    };

    // Assert pre-release state in Chromium BEFORE releasing held older refresh and held older login:
    // committed replacement in newerTab legitimately expired olderCookieName (per TC-04), so olderCookieName
    // is absent before delayed refresh recreates that obsolete slot, and heldOldLoginCookieName is absent before release.
    const cookiesBeforeLateRelease = await context.cookies(fixture.origin);
    expect(
      cookiesBeforeLateRelease.find((c) => c.name === olderCookieName)?.value,
      `Pre-release ${olderCookieName} must be expired by committed replacement before delayed refresh recreates the obsolete slot.`,
    ).toBeUndefined();
    expect(
      cookiesBeforeLateRelease.some((c) => c.name === heldOldLoginCookieName),
      `Fresh older-login slot ${heldOldLoginCookieName} must be absent before release.`,
    ).toBe(false);

    // Release held older refresh, held older prepared login, AND held older logout AFTER newer admission,
    // verifying Chromium actually applied the exact rotated/written cookie values (recreating the obsolete slot)
    // and deleted the exact older logout slot without touching newerGrant.
    heldOlderRefresh.release();
    expect(await olderRefreshInFlight).toBe(200);
    heldOlderLogin.release();
    expect(await olderLoginInFlight).toBe(200);
    const cookiesAfterLateWrites = await context.cookies(fixture.origin);
    expect(
      cookiesAfterLateWrites.find((c) => c.name === olderCookieName)?.value,
      `Chromium must recreate obsolete ${olderCookieName} with exact rotated value upon delayed refresh delivery.`,
    ).toBe(expectedRotatedOlderVal);
    expect(
      cookiesAfterLateWrites.find((c) => c.name === heldOldLoginCookieName)?.value,
      `Chromium must apply the exact cookie value from held older prepared login (${heldOldLoginCookieName}).`,
    ).toBe(expectedOldLoginVal);

    // Verify olderDelCookieName exists immediately BEFORE releasing the held older logout deletion.
    expect(
      cookiesAfterLateWrites.some((c) => c.name === olderDelCookieName),
      `Older slot ${olderDelCookieName} must exist immediately before releasing held deletion.`,
    ).toBe(true);
    heldOlderLogout.release();
    expect(await olderLogoutInFlight).toBe(204);
    const cookiesAfterLate = await context.cookies(fixture.origin);
    expect(
      cookiesAfterLate.some((c) => c.name === olderDelCookieName),
      `Older slot ${olderDelCookieName} must be deleted after held older logout arrives.`,
    ).toBe(false);
    const newerCookieStillIntact = cookiesAfterLate.find(
      (c) => c.name === `__Host-EymRefresh-${newerFamilyId}` && c.value === newerCookie!.value,
    );
    expect(newerCookieStillIntact, "Newer session's exact scoped cookie must remain untouched.").toBeDefined();

    // Newer session's scoped cookie must remain untouched and renew + restore cleanly on reload.
    const refreshPromise = newerTab.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/access/session/refresh" &&
        res.request().method() === "POST",
    );
    await newerTab.reload();
    const refreshRes = await refreshPromise;
    expect(refreshRes.status(), "Newer session must renew cleanly after late older headers.").toBe(200);
    expect(refreshRes.headers()["eym-session-id"]).toBe(newerGrant.familyId);
    await expect(newerTab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    // Explicit sign-out of the admitted replacement ends newerGrant cleanly.
    await newerTab.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await newerTab.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(newerTab).toHaveURL(/\/login/, { timeout: 10_000 });
    await expect(newerTab.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });
    await assertGrantRevokedUpstream(newerGrant);
  } finally {
    await context.close();
  }
});

test("AC-04–AC-09, TC-03, TC-04: same-origin V1/V2 rollout fence and independently built compatible rollback bundle preserve pending closes while fixed-cookie callers work throughout", async ({
  browser,
}) => {
  expect(fixture.v1Bundle.verifiedCount).toBe(29);

  async function exerciseFixedCookieCaller() {
    // Untargeted fixed-cookie login -> refresh -> targeted refresh -> logout compatibility.
    const fixedLogin = await fixture.apiRequest("POST", "/api/access/session/login", {
      headers: { Origin: fixture.origin },
      body: { username: fixture.username, password: fixture.password },
    });
    expect(fixedLogin.status).toBe(200);
    const fixedFamilyId = fixedLogin.headers["eym-session-id"] as string;
    expect(fixedFamilyId).toBeTruthy();
    const setCookies = (fixedLogin.headers["set-cookie"] ?? []) as string[];
    const fixedCookie = setCookies.find((c) => c.startsWith("__Host-EymRefresh="));
    expect(fixedCookie).toBeTruthy();
    const cookiePair1 = fixedCookie!.split(";")[0];

    const untargetedRefresh = await fixture.apiRequest("POST", "/api/access/session/refresh", {
      headers: { Origin: fixture.origin, Cookie: cookiePair1 },
    });
    expect(untargetedRefresh.status).toBe(200);
    const cookiePair2 = ((untargetedRefresh.headers["set-cookie"] ?? []) as string[])
      .find((c) => c.startsWith("__Host-EymRefresh="))!
      .split(";")[0];

    const targetedRefresh = await fixture.apiRequest("POST", "/api/access/session/refresh", {
      headers: {
        Origin: fixture.origin,
        "Eym-Session-Id": fixedFamilyId,
        Cookie: cookiePair2,
      },
    });
    expect(targetedRefresh.status).toBe(200);
    const cookiePair3 = ((targetedRefresh.headers["set-cookie"] ?? []) as string[])
      .find((c) => c.startsWith("__Host-EymRefresh="))!
      .split(";")[0];

    const fixedLogout = await fixture.apiRequest("POST", "/api/access/session/logout", {
      headers: { Origin: fixture.origin, Cookie: cookiePair3 },
    });
    expect(fixedLogout.status).toBe(204);
  }

  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    // 1. Serve verified V1 bundle on the origin and persist a V1 pending close.
    fixture.setActiveBundle("v1");
    const v1Tab = await context.newPage();
    const v1Session = await signInThroughUi(v1Tab, context, { returnTo: "/children" });
    await expect(v1Tab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    let v1LogoutCaptured: { status: number; sessionId: string | null } | null = null;
    let notifyV1LogoutCaptured!: () => void;
    const v1LogoutCapturedPromise = new Promise<void>((resolve) => {
      notifyV1LogoutCaptured = resolve;
    });
    fixture.armFault({
      kind: "drop_after_upstream",
      exactPath: "/api/access/session/logout",
      method: "POST",
      once: true,
      onUpstreamCaptured: (captured: { status: number; sessionId: string | null }) => {
        v1LogoutCaptured = captured;
        notifyV1LogoutCaptured();
      },
    });
    await v1Tab.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await v1Tab.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await withDeadline(
      v1LogoutCapturedPromise,
      10_000,
      "V1 targeted logout upstream 204 capture at ingress before switching to V2",
    );
    expect(v1LogoutCaptured!.status).toBe(204);
    expect(v1LogoutCaptured!.sessionId).toBe(v1Session.familyId);
    await expect(v1Tab).toHaveURL(/\/login/, { timeout: 10_000 });
    await expect(v1Tab.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible();

    // Capture the persisted V1 journal record (generation, phase, family) before V2 upgrade.
    const v1StoredRecord = await v1Tab.evaluate(async () => {
      return await new Promise<Record<string, unknown> | null>((resolve, reject) => {
        const req = indexedDB.open("eym-origin-session-v1", 1);
        req.onerror = () => reject(req.error ?? new Error("v1 open failed"));
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("session", "readonly");
          const getReq = tx.objectStore("session").get("current");
          getReq.onsuccess = () => {
            const val = (getReq.result ?? null) as Record<string, unknown> | null;
            db.close();
            resolve(val);
          };
          getReq.onerror = () => {
            db.close();
            reject(getReq.error ?? new Error("v1 get failed"));
          };
        };
      });
    });
    expect(v1StoredRecord).not.toBeNull();
    expect(v1StoredRecord!.version).toBe(1);
    expect(v1StoredRecord!.phase).toBe("logout-pending");
    expect(typeof v1StoredRecord!.generation).toBe("string");
    expect((v1StoredRecord!.generation as string).length).toBeGreaterThan(0);
    expect((v1StoredRecord!.family as { id?: string; expiresAtMs?: number })?.id).toBe(
      v1Session.familyId,
    );

    // 2. Keep v1Tab open (holding IndexedDB v1 connection) and switch origin to V2.
    fixture.clearFault();
    fixture.clearRecordedRequests();
    fixture.setActiveBundle("v2");

    const v2Tab = await context.newPage();
    await v2Tab.goto(`${fixture.origin}/children`);
    await expect(v2Tab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toHaveCount(0);
    await expect(
      v2Tab.getByRole("heading", { name: /không khả dụng/i }),
    ).toBeVisible({ timeout: 10_000 });
    expect(
      fixture
        .getRecordedRequests()
        .filter((r) => r.pathname.startsWith("/api/access/session/")),
    ).toHaveLength(0);

    // Fixed-cookie caller works during V1->V2 rollout.
    await exerciseFixedCookieCaller();

    // 3. Close cached V1 tab -> V2 completes IndexedDB v1->v2 upgrade, preserves V1 generation/phase/family, and retries the exact preserved family.
    await v1Tab.close();
    await v2Tab.reload();
    await expect(v2Tab).toHaveURL(/\/login/, { timeout: 10_000 });
    await expect(v2Tab.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible();

    const v2MigratedRecord = await v2Tab.evaluate(async () => {
      return await new Promise<Record<string, unknown> | null>((resolve, reject) => {
        const req = indexedDB.open("eym-origin-session-v1", 2);
        req.onerror = () => reject(req.error ?? new Error("v2 open failed"));
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("session", "readonly");
          const getReq = tx.objectStore("session").get("current");
          getReq.onsuccess = () => {
            const val = (getReq.result ?? null) as Record<string, unknown> | null;
            db.close();
            resolve(val);
          };
          getReq.onerror = () => {
            db.close();
            reject(getReq.error ?? new Error("v2 get failed"));
          };
        };
      });
    });
    expect(v2MigratedRecord).not.toBeNull();
    expect(v2MigratedRecord!.version).toBe(2);
    expect(v2MigratedRecord!.generation).toBe(v1StoredRecord!.generation);
    expect(v2MigratedRecord!.phase).toBe("logout-pending");
    expect(v2MigratedRecord!.family).toEqual(v1StoredRecord!.family);

    fixture.clearRecordedRequests();
    const v2RetryRespPromise = v2Tab.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        new URL(res.url()).pathname === "/api/access/session/logout",
    );
    await v2Tab.getByRole("button", { name: /Thử lại đăng xuất/i }).click();
    const v2RetryResp = await v2RetryRespPromise;
    expect(v2RetryResp.status()).toBe(204);
    expect(v2RetryResp.headers()["eym-session-id"]).toBe(v1Session.familyId);
    await expect(v2Tab.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });
    const v2RetryLogout = fixture
      .getRecordedRequests()
      .find(
        (r) =>
          r.method === "POST" &&
          r.pathname === "/api/access/session/logout",
      );
    expect(v2RetryLogout, "V2 pending-close retry must target the preserved V1 family.").toBeDefined();
    expect(v2RetryLogout!.sessionIdHeader).toBe(v1Session.familyId);

    // 4. Switch origin back to V1 after V2 activation: V1 reopen hits VersionError and stays closed.
    fixture.clearRecordedRequests();
    fixture.setActiveBundle("v1");
    const v1Reopen = await context.newPage();
    await v1Reopen.goto(`${fixture.origin}/children`);
    await expect(v1Reopen.getByRole("heading", { name: "Thiếu nhi", exact: true })).toHaveCount(0);
    await expect(
      v1Reopen.getByRole("heading", { name: /không khả dụng/i }),
    ).toBeVisible({ timeout: 10_000 });
    expect(
      fixture
        .getRecordedRequests()
        .filter((r) => r.pathname.startsWith("/api/access/session/")),
    ).toHaveLength(0);
    await v1Reopen.close();

    // 5. Create a V2-originated pending close, close V2 tab, then switch origin to an independently
    // built compatible rollback bundle (provided via EYM_REPLACEMENT_ROLLBACK_EVIDENCE after Stage 7 U04/U05
    // implements V2 coordinator/recovery) and recover pending close there.
    expect(
      fixture.rollbackBundle,
      "Distinct compatible rollback bundle manifest (EYM_REPLACEMENT_ROLLBACK_EVIDENCE / --rollback-evidence) is required; cannot relabel V2 candidate output.",
    ).not.toBeNull();
    fixture.setActiveBundle("v2");
    await signInThroughUi(v2Tab, context, { returnTo: "/children" });
    await expect(v2Tab.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible();

    fixture.armFault({
      kind: "drop_after_upstream",
      exactPath: "/api/access/session/logout",
      method: "POST",
      once: true,
    });
    await v2Tab.getByRole("banner").getByRole("button", { name: "Tài khoản" }).click();
    await v2Tab.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(v2Tab).toHaveURL(/\/login/, { timeout: 10_000 });
    await expect(v2Tab.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible();
    await v2Tab.close();

    fixture.clearFault();
    fixture.clearServedRollbackAssets();
    fixture.setActiveBundle("rollback-v2");
    const rollbackTab = await context.newPage();
    const expectedEntryUrl = `${fixture.origin}/${fixture.rollbackBundle!.entryPoint}`;
    const docResponsePromise = rollbackTab.waitForResponse(
      (res) =>
        res.status() === 200 &&
        res.url() === `${fixture.origin}/children` &&
        res.request().resourceType() === "document",
    );
    const entryResponsePromise = rollbackTab.waitForResponse(
      (res) =>
        res.status() === 200 &&
        res.url() === expectedEntryUrl &&
        res.request().resourceType() === "script",
    );
    await rollbackTab.goto(`${fixture.origin}/children`);
    const [docRes, entryRes] = await Promise.all([docResponsePromise, entryResponsePromise]);
    const witnessedDocSha = crypto
      .createHash("sha256")
      .update(await docRes.body())
      .digest("hex")
      .toUpperCase();
    const witnessedEntrySha = crypto
      .createHash("sha256")
      .update(await entryRes.body())
      .digest("hex")
      .toUpperCase();
    await expect(rollbackTab).toHaveURL(/\/login/, { timeout: 10_000 });
    await expect(rollbackTab.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible();

    // Bind Chromium's directly awaited document and executable script bytes + DOM element to verified manifest digests.
    expect(witnessedDocSha).toBe(fixture.rollbackBundle!.indexHtmlSha256);
    expect(witnessedEntrySha).toBe(fixture.rollbackBundle!.entryPointSha256);
    const domScripts = await rollbackTab.evaluate(() =>
      Array.from(document.scripts).map((s) => s.src),
    );
    expect(domScripts).toContain(expectedEntryUrl);
    const servedPaths = fixture.getServedRollbackAssets().map((a: { path: string }) => a.path);
    expect(servedPaths).toContain("index.html");
    expect(servedPaths).toContain(fixture.rollbackBundle!.entryPoint);

    await rollbackTab.getByRole("button", { name: /Thử lại đăng xuất/i }).click();
    await expect(rollbackTab.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });

    // Fixed-cookie caller also works during compatible rollback.
    await exerciseFixedCookieCaller();
  } finally {
    await context.close();
  }
});

const UNREADABLE_JOURNAL_CASES: ReadonlyArray<{
  readonly name: string;
  readonly record: Record<string, unknown>;
}> = [
  {
    name: "unreadable attempt collection alongside readable family",
    record: {
      version: 2,
      phase: "logout-pending",
      generation: "gen-wssr-conv02-non-array-attempts",
      family: {
        id: "11111111-1111-4111-8111-111111111111",
        expiresAtMs: Date.now() + 3_600_000,
      },
      pendingAttempts: "corrupt-not-an-array",
    },
  },
  {
    name: "partially unreadable attempt list with readable entry",
    record: {
      version: 2,
      phase: "logout-pending",
      generation: "gen-wssr-conv02-partial-attempts",
      pendingAttempts: [
        "22222222-2222-4222-8222-222222222222",
        "not-a-valid-uuid",
      ],
    },
  },
  {
    name: "unreadable present family alongside readable attempt targets",
    record: {
      version: 2,
      phase: "logout-pending",
      generation: "gen-wssr-conv02-unreadable-family",
      family: {
        id: "",
        expiresAtMs: -1,
      },
      pendingAttempts: ["33333333-3333-4333-8333-333333333333"],
    },
  },
  {
    name: "logout-pending with malformed non-GUID family id alongside readable attempt",
    record: {
      version: 2,
      phase: "logout-pending",
      generation: "gen-wssr-conv02-malformed-pending-family-id",
      family: {
        id: "not-a-valid-family-guid",
        expiresAtMs: Date.now() + 3_600_000,
      },
      pendingAttempts: ["55555555-5555-4555-8555-555555555555"],
    },
  },
  {
    name: "sign-in-required with malformed non-GUID previousFamily id",
    record: {
      version: 2,
      phase: "sign-in-required",
      generation: "gen-wssr-conv02-malformed-previous-family-id",
      previousFamily: {
        id: "not-a-valid-previous-family-guid",
        expiresAtMs: Date.now() + 3_600_000,
      },
    },
  },
];

async function seedV2JournalRecord(
  page: import("@playwright/test").Page,
  origin: string,
  seededRecord: Record<string, unknown>,
): Promise<void> {
  await page.goto(`${origin}/login`);
  await page.evaluate(async (record) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("eym-origin-session-v1", 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("session")) {
          db.createObjectStore("session");
        }
      };
      req.onerror = () => reject(req.error ?? new Error("open failed"));
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("session", "readwrite");
        tx.objectStore("session").put(record, "current");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("put failed"));
        };
      };
    });
  }, seededRecord);
}

async function readV2JournalRecord(
  page: import("@playwright/test").Page,
): Promise<unknown> {
  return await page.evaluate(async () => {
    return await new Promise<unknown>((resolve, reject) => {
      const req = indexedDB.open("eym-origin-session-v1", 2);
      req.onerror = () => reject(req.error ?? new Error("open failed"));
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("session", "readonly");
        const getReq = tx.objectStore("session").get("current");
        getReq.onsuccess = () => {
          const val = getReq.result;
          db.close();
          resolve(val);
        };
        getReq.onerror = () => {
          db.close();
          reject(getReq.error ?? new Error("get failed"));
        };
      };
    });
  });
}

function instrumentRetryAccessBoundary(source: string): string {
  const marker = "async retryAccess(){";
  const firstIdx = source.indexOf(marker);
  if (firstIdx === -1) {
    throw new Error(`Expected exact single "${marker}" in served entry bundle, found 0.`);
  }
  const secondIdx = source.indexOf(marker, firstIdx + marker.length);
  if (secondIdx !== -1) {
    throw new Error(`Expected exact single "${marker}" in served entry bundle, found multiple.`);
  }

  const bodyStart = firstIdx + marker.length;
  let depth = 1;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let escaped = false;
  let i = bodyStart;
  for (; i < source.length && depth > 0; i++) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inSingle || inDouble || inTemplate) {
      if (ch === "\\") {
        escaped = true;
      } else if (inSingle && ch === "'") {
        inSingle = false;
      } else if (inDouble && ch === '"') {
        inDouble = false;
      } else if (inTemplate && ch === "`") {
        inTemplate = false;
      }
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === "`") inTemplate = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
  }
  if (depth !== 0) {
    throw new Error(`Failed to locate balanced closing brace for "${marker}".`);
  }
  const bodyEnd = i - 1;
  const originalBody = source.slice(bodyStart, bodyEnd);
  const replacement =
    `retryAccess(){const __fn=(async()=>{${originalBody}}).bind(this);const __p=__fn();` +
    `const __hook=globalThis.__wssrRetryAccessHook;if(typeof __hook==="function"){__hook(__p);}return __p;}`;
  return source.slice(0, firstIdx) + replacement + source.slice(i);
}

for (const unreadableCase of UNREADABLE_JOURNAL_CASES) {
  test(`WSSR-CONV-02: unreadable journal fails closed (${unreadableCase.name})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      fixture.clearFault();
      fixture.setActiveBundle("v2");

      const page = await context.newPage();
      await seedV2JournalRecord(page, fixture.origin, unreadableCase.record);

      // Instrument only the served V2 entry module's retryAccess() promise boundary for this case.
      let instrumentedBundleCount = 0;
      await page.route(`${fixture.origin}/assets/index-*.js`, async (route) => {
        const res = await route.fetch();
        const body = await res.text();
        const instrumented = instrumentRetryAccessBoundary(body);
        instrumentedBundleCount += 1;
        await route.fulfill({
          response: res,
          body: instrumented,
        });
      });

      // Observe every request start from before navigation through Retry completion.
      const startedForbiddenRequests: string[] = [];
      page.on("request", (req) => {
        const url = new URL(req.url());
        const hasAuth = Boolean(req.headers()["authorization"]);
        const isSessionOrApi = url.pathname.startsWith("/api/");
        if (hasAuth || isSessionOrApi) {
          startedForbiddenRequests.push(
            `${req.method()} ${url.pathname}${hasAuth ? " [auth]" : ""}`,
          );
        }
      });

      fixture.clearRecordedRequests();
      await page.goto(`${fixture.origin}/children`);

      // Wait for the first observable app decision rather than timing out on a wrong screen.
      const decisionHeading = page.locator("h1").first();
      await expect(decisionHeading).toBeVisible({ timeout: 10_000 });
      const firstObservedHeading = (await decisionHeading.textContent())?.trim() ?? "";

      expect(
        firstObservedHeading,
        `Unreadable journal (${unreadableCase.name}) must fail closed into unavailable state, but rendered heading "${firstObservedHeading}" (started requests: ${JSON.stringify(startedForbiddenRequests)}).`,
      ).toMatch(/không khả dụng/i);

      await expect(
        page.getByRole("heading", { name: "Thiếu nhi", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Đang hoàn tất đăng xuất", exact: true }),
      ).toHaveCount(0);
      await expect(page.getByLabel("Tên đăng nhập")).toHaveCount(0);
      expect(startedForbiddenRequests).toHaveLength(0);
      expect(instrumentedBundleCount).toBe(1);

      // Assert exact stored record intact after initial decision.
      const storedAfterLoad = await readV2JournalRecord(page);
      expect(storedAfterLoad).toEqual(unreadableCase.record);

      // Arm explicit witness directly at the retryAccess() promise boundary before clicking Retry.
      await page.evaluate(() => {
        const state = {
          invocations: 0,
          settled: 0,
          outcome: null as "resolved" | "rejected" | null,
          error: null as string | null,
        };
        let resolveFirstSettled!: () => void;
        const firstSettled = new Promise<void>((resolve) => {
          resolveFirstSettled = resolve;
        });
        (
          window as unknown as {
            __wssrRetryAccessHook?: (p: Promise<unknown>) => void;
            __wssrRetryAccessState?: typeof state;
            __wssrRetryAccessDone?: Promise<void>;
          }
        ).__wssrRetryAccessState = state;
        (
          window as unknown as { __wssrRetryAccessDone?: Promise<void> }
        ).__wssrRetryAccessDone = firstSettled;
        (
          window as unknown as {
            __wssrRetryAccessHook?: (p: Promise<unknown>) => void;
          }
        ).__wssrRetryAccessHook = (promise: Promise<unknown>) => {
          state.invocations += 1;
          void promise.then(
            () => {
              state.settled += 1;
              state.outcome = "resolved";
              resolveFirstSettled();
            },
            (err) => {
              state.settled += 1;
              state.outcome = "rejected";
              state.error = String(err);
              resolveFirstSettled();
            },
          );
        };
      });

      const retryButton = page.getByRole("button", { name: "Thử lại", exact: true });
      await expect(retryButton).toBeVisible();
      await retryButton.click();

      const retryResult = await page.evaluate(async () => {
        const win = window as unknown as {
          __wssrRetryAccessDone?: Promise<void>;
          __wssrRetryAccessState?: {
            invocations: number;
            settled: number;
            outcome: "resolved" | "rejected" | null;
            error: string | null;
          };
        };
        if (!win.__wssrRetryAccessDone || !win.__wssrRetryAccessState) {
          throw new Error("retryAccess() promise witness was not armed.");
        }
        await Promise.race([
          win.__wssrRetryAccessDone,
          new Promise<never>((_, reject) =>
            setTimeout(
              () => reject(new Error("Timed out waiting for retryAccess() promise settlement")),
              10_000,
            ),
          ),
        ]);
        return { ...win.__wssrRetryAccessState };
      });
      expect(retryResult.invocations).toBe(1);
      expect(retryResult.settled).toBe(1);
      expect(retryResult.outcome).toBe("resolved");
      expect(retryResult.error).toBeNull();

      await expect(decisionHeading).toHaveText(/không khả dụng/i, { timeout: 10_000 });
      await expect(
        page.getByRole("heading", { name: "Thiếu nhi", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Đang hoàn tất đăng xuất", exact: true }),
      ).toHaveCount(0);
      await expect(page.getByLabel("Tên đăng nhập")).toHaveCount(0);

      // Assert exact stored unreadable record remains intact after Retry completion.
      const storedAfterRetry = await readV2JournalRecord(page);
      expect(storedAfterRetry).toEqual(unreadableCase.record);

      // Check full request-start window (from before navigation through post-Retry completion
      // and final IndexedDB read) plus ingress ledger for any session or authenticated traffic.
      expect(startedForbiddenRequests).toHaveLength(0);
      const ingressSessionOrProtected = fixture
        .getRecordedRequests()
        .filter((r) => r.pathname.startsWith("/api/"));
      expect(ingressSessionOrProtected).toHaveLength(0);
    } finally {
      await context.close();
    }
  });
}

test("WSSR-CONV-02 controls: valid stored V2 shapes, interrupted opening/renewing recovery, and absent-record legacy restoration", async ({
  browser,
}) => {
  fixture.clearFault();
  fixture.setActiveBundle("v2");

  // 1. Valid targetless optional-field omission (closed without pendingAttempts/family) -> /login.
  // Seed a live fixed-cookie session in the same context so an absent-record fallback would refresh and
  // admit /children; accepting the stored closed record must keep it intact with zero refresh requests.
  {
    const closedFixedLogin = await fixture.apiRequest("POST", "/api/access/session/login", {
      headers: { Origin: fixture.origin },
      body: { username: fixture.username, password: fixture.password },
    });
    expect(closedFixedLogin.status).toBe(200);
    const closedRawCookie = ((closedFixedLogin.headers["set-cookie"] ?? []) as string[]).find(
      (c) => c.startsWith("__Host-EymRefresh="),
    )!;
    const closedCookieVal = closedRawCookie.split(";")[0].split("=")[1];

    const targetlessClosedRecord = {
      version: 2,
      phase: "closed",
      generation: "gen-valid-closed-omitted",
    };

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      await context.addCookies([
        {
          name: "__Host-EymRefresh",
          value: closedCookieVal,
          url: fixture.origin,
          httpOnly: true,
          secure: true,
          sameSite: "Strict",
        },
      ]);
      const page = await context.newPage();
      await seedV2JournalRecord(page, fixture.origin, targetlessClosedRecord);

      const startedRefreshRequests: string[] = [];
      page.on("request", (req) => {
        const url = new URL(req.url());
        if (url.pathname === "/api/access/session/refresh") {
          startedRefreshRequests.push(`${req.method()} ${url.pathname}`);
        }
      });
      fixture.clearRecordedRequests();

      await page.goto(`${fixture.origin}/children`);
      await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
      await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: /không khả dụng/i })).toHaveCount(0);

      // Stored targetless closed record must remain intact and zero refresh requests may occur.
      const storedClosedAfter = await readV2JournalRecord(page);
      expect(storedClosedAfter).toEqual(targetlessClosedRecord);
      expect(startedRefreshRequests).toHaveLength(0);
      expect(
        fixture
          .getRecordedRequests()
          .filter((r) => r.pathname === "/api/access/session/refresh"),
      ).toHaveLength(0);
    } finally {
      await context.close();
    }
  }

  // 2. Valid pending record with family only (no pendingAttempts) -> targeted logout 204 -> /login.
  {
    const famLogin = await fixture.apiRequest("POST", "/api/access/session/login", {
      headers: { Origin: fixture.origin },
      body: { username: fixture.username, password: fixture.password },
    });
    expect(famLogin.status).toBe(200);
    const familyId = famLogin.headers["eym-session-id"] as string;
    const rawCookie = ((famLogin.headers["set-cookie"] ?? []) as string[]).find((c) =>
      c.startsWith("__Host-EymRefresh="),
    )!;
    const cookieVal = rawCookie.split(";")[0].split("=")[1];

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      await context.addCookies([
        {
          name: "__Host-EymRefresh",
          value: cookieVal,
          url: fixture.origin,
          httpOnly: true,
          secure: true,
          sameSite: "Strict",
        },
      ]);
      const page = await context.newPage();
      await seedV2JournalRecord(page, fixture.origin, {
        version: 2,
        phase: "logout-pending",
        generation: "gen-valid-family-only",
        family: { id: familyId, expiresAtMs: Date.now() + 3_600_000 },
      });
      fixture.clearRecordedRequests();
      await page.goto(`${fixture.origin}/children`);
      await expect(page.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible({
        timeout: 10_000,
      });
      const famLogoutRespPromise = page.waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          new URL(res.url()).pathname === "/api/access/session/logout",
      );
      await page.getByRole("button", { name: /Thử lại đăng xuất/i }).click();
      const famLogoutResp = await famLogoutRespPromise;
      expect(famLogoutResp.status()).toBe(204);
      expect(famLogoutResp.headers()["eym-session-id"]).toBe(familyId);
      await expect(page.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });
      expect(
        fixture
          .getRecordedRequests()
          .some(
            (r) =>
              r.method === "POST" &&
              r.pathname === "/api/access/session/logout" &&
              r.sessionIdHeader === familyId,
          ),
      ).toBe(true);
    } finally {
      await context.close();
    }
  }

  // 3. Valid pending record with attempts only (no family) -> targeted attempt-close 204 -> /login.
  {
    const prep = await fixture.apiRequest("POST", "/api/access/session/login-attempt", {
      headers: { Origin: fixture.origin },
    });
    expect(prep.status).toBe(201);
    const attemptId = prep.headers["eym-login-attempt-id"] as string;
    const rawAttCookie = ((prep.headers["set-cookie"] ?? []) as string[]).find((c) =>
      c.startsWith(`__Host-EymLoginAttempt-${attemptId}=`),
    )!;
    const attCookieVal = rawAttCookie.split(";")[0].split("=")[1];

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      await context.addCookies([
        {
          name: `__Host-EymLoginAttempt-${attemptId}`,
          value: attCookieVal,
          url: fixture.origin,
          httpOnly: true,
          secure: true,
          sameSite: "Strict",
        },
      ]);
      const page = await context.newPage();
      await seedV2JournalRecord(page, fixture.origin, {
        version: 2,
        phase: "logout-pending",
        generation: "gen-valid-attempts-only",
        pendingAttempts: [attemptId],
      });
      fixture.clearRecordedRequests();
      await page.goto(`${fixture.origin}/children`);
      await expect(page.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible({
        timeout: 10_000,
      });
      const attCloseRespPromise = page.waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          new URL(res.url()).pathname === "/api/access/session/login-attempt/close",
      );
      await page.getByRole("button", { name: /Thử lại đăng xuất/i }).click();
      const attCloseResp = await attCloseRespPromise;
      expect(attCloseResp.status()).toBe(204);
      expect(attCloseResp.headers()["eym-login-attempt-id"]).toBe(attemptId);
      await expect(page.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });
      expect(
        fixture
          .getRecordedRequests()
          .some(
            (r) =>
              r.method === "POST" &&
              r.pathname === "/api/access/session/login-attempt/close" &&
              r.attemptIdHeader === attemptId,
          ),
      ).toBe(true);
    } finally {
      await context.close();
    }
  }

  // 4. Valid mixed-target pending close (family + attempt): one matching 204 leaves the other target pending until independently confirmed.
  {
    const famLogin = await fixture.apiRequest("POST", "/api/access/session/login", {
      headers: { Origin: fixture.origin },
      body: { username: fixture.username, password: fixture.password },
    });
    expect(famLogin.status).toBe(200);
    const familyId = famLogin.headers["eym-session-id"] as string;
    const rawFamCookie = ((famLogin.headers["set-cookie"] ?? []) as string[]).find((c) =>
      c.startsWith("__Host-EymRefresh="),
    )!;
    const famCookieVal = rawFamCookie.split(";")[0].split("=")[1];

    const prep = await fixture.apiRequest("POST", "/api/access/session/login-attempt", {
      headers: { Origin: fixture.origin },
    });
    expect(prep.status).toBe(201);
    const attemptId = prep.headers["eym-login-attempt-id"] as string;
    const rawAttCookie = ((prep.headers["set-cookie"] ?? []) as string[]).find((c) =>
      c.startsWith(`__Host-EymLoginAttempt-${attemptId}=`),
    )!;
    const attCookieVal = rawAttCookie.split(";")[0].split("=")[1];

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      await context.addCookies([
        {
          name: "__Host-EymRefresh",
          value: famCookieVal,
          url: fixture.origin,
          httpOnly: true,
          secure: true,
          sameSite: "Strict",
        },
        {
          name: `__Host-EymLoginAttempt-${attemptId}`,
          value: attCookieVal,
          url: fixture.origin,
          httpOnly: true,
          secure: true,
          sameSite: "Strict",
        },
      ]);
      const page = await context.newPage();
      await seedV2JournalRecord(page, fixture.origin, {
        version: 2,
        phase: "logout-pending",
        generation: "gen-valid-mixed-targets",
        family: { id: familyId, expiresAtMs: Date.now() + 3_600_000 },
        pendingAttempts: [attemptId],
      });

      // Block attempt close initially while family logout receives 204.
      fixture.armFault({
        kind: "status_override",
        exactPath: "/api/access/session/login-attempt/close",
        method: "POST",
        status: 503,
        once: true,
      });
      fixture.clearRecordedRequests();
      await page.goto(`${fixture.origin}/children`);
      await expect(page.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible({
        timeout: 10_000,
      });
      const mixedFamRespPromise = page.waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          new URL(res.url()).pathname === "/api/access/session/logout",
      );
      const mixedAtt503Promise = page.waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          new URL(res.url()).pathname === "/api/access/session/login-attempt/close",
      );
      await page.getByRole("button", { name: /Thử lại đăng xuất/i }).click();
      const [mixedFamResp, mixedAtt503] = await Promise.all([
        mixedFamRespPromise,
        mixedAtt503Promise,
      ]);
      expect(mixedFamResp.status()).toBe(204);
      expect(mixedFamResp.headers()["eym-session-id"]).toBe(familyId);
      expect(mixedAtt503.status()).toBe(503);

      // Family settled (204), but attempt target remains pending -> UI stays in logout_pending.
      await expect(page.getByRole("button", { name: /Thử lại đăng xuất/i })).toBeVisible();
      await expect(page.getByLabel("Tên đăng nhập")).toHaveCount(0);
      await expect
        .poll(async () => {
          const rec = (await readV2JournalRecord(page)) as {
            phase?: string;
            family?: unknown;
            pendingAttempts?: string[];
          };
          return {
            phase: rec.phase,
            hasFamily: rec.family !== undefined,
            pendingAttempts: rec.pendingAttempts,
          };
        })
        .toEqual({
          phase: "logout-pending",
          hasFamily: false,
          pendingAttempts: [attemptId],
        });

      // Second retry confirms the remaining attempt target (204) -> settles generation to /login.
      fixture.clearFault();
      const mixedAttRespPromise = page.waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          new URL(res.url()).pathname === "/api/access/session/login-attempt/close",
      );
      await page.getByRole("button", { name: /Thử lại đăng xuất/i }).click();
      const mixedAttResp = await mixedAttRespPromise;
      expect(mixedAttResp.status()).toBe(204);
      expect(mixedAttResp.headers()["eym-login-attempt-id"]).toBe(attemptId);
      await expect(page.getByLabel("Tên đăng nhập")).toBeVisible({ timeout: 10_000 });
      expect(
        fixture
          .getRecordedRequests()
          .some(
            (r) =>
              r.method === "POST" &&
              r.pathname === "/api/access/session/login-attempt/close" &&
              r.attemptIdHeader === attemptId,
          ),
      ).toBe(true);
    } finally {
      fixture.clearFault();
      await context.close();
    }
  }

  // 5. Interrupted opening & renewing recovery: transitions to sign-in-required without protected admission.
  for (const interrupted of [
    {
      name: "opening",
      record: {
        version: 2,
        phase: "opening",
        generation: "gen-interrupted-opening",
      },
      expectPrevFamily: false,
    },
    {
      name: "renewing",
      record: {
        version: 2,
        phase: "renewing",
        generation: "gen-interrupted-renewing",
        family: {
          id: "44444444-4444-4444-8444-444444444444",
          expiresAtMs: Date.now() + 3_600_000,
        },
      },
      expectPrevFamily: true,
    },
  ]) {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      const page = await context.newPage();
      await seedV2JournalRecord(page, fixture.origin, interrupted.record);
      await page.goto(`${fixture.origin}/children`);
      await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
      await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toHaveCount(0);
      const after = (await readV2JournalRecord(page)) as {
        phase?: string;
        generation?: string;
        previousFamily?: { id?: string };
      };
      expect(after.phase).toBe("sign-in-required");
      expect(after.generation).toBe(interrupted.record.generation);
      if (interrupted.expectPrevFamily) {
        expect(after.previousFamily?.id).toBe("44444444-4444-4444-8444-444444444444");
      }
    } finally {
      await context.close();
    }
  }

  // 6. Genuinely absent journal permits legacy fixed-cookie browser restoration.
  {
    const fixedLogin = await fixture.apiRequest("POST", "/api/access/session/login", {
      headers: { Origin: fixture.origin },
      body: { username: fixture.username, password: fixture.password },
    });
    expect(fixedLogin.status).toBe(200);
    const rawCookie = ((fixedLogin.headers["set-cookie"] ?? []) as string[]).find((c) =>
      c.startsWith("__Host-EymRefresh="),
    )!;
    const cookieVal = rawCookie.split(";")[0].split("=")[1];

    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      await context.addCookies([
        {
          name: "__Host-EymRefresh",
          value: cookieVal,
          url: fixture.origin,
          httpOnly: true,
          secure: true,
          sameSite: "Strict",
        },
      ]);
      fixture.clearRecordedRequests();
      const page = await context.newPage();
      // Do NOT open or seed IndexedDB — journal is genuinely absent.
      const legacyRefreshRespPromise = page.waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          new URL(res.url()).pathname === "/api/access/session/refresh",
      );
      await page.goto(`${fixture.origin}/children`);
      const legacyRefreshResp = await legacyRefreshRespPromise;
      expect(legacyRefreshResp.status()).toBe(200);
      await expect(page.getByRole("heading", { name: "Thiếu nhi", exact: true })).toBeVisible({
        timeout: 10_000,
      });
      expect(
        fixture
          .getRecordedRequests()
          .some(
            (r) =>
              r.method === "POST" &&
              r.pathname === "/api/access/session/refresh" &&
              !r.sessionIdHeader,
          ),
      ).toBe(true);
    } finally {
      await context.close();
    }
  }
});
