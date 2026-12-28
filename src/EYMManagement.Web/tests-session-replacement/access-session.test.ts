import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AccessServiceError,
  createAccessService,
} from "@/features/access/accessService";
import { createWebAccessSession } from "@/features/access/accessSession";
import { createInMemorySessionCoordinator } from "@/features/access/browserSessionCoordinator";

interface RecordedFetch {
  url: string;
  pathname: string;
  method: string;
  redirect?: RequestRedirect;
  headers: Record<string, string>;
  bodyText: string;
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function readHeaders(headers: HeadersInit | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headers) return result;
  const h = new Headers(headers);
  h.forEach((value, key) => {
    result[key.toLowerCase()] = value;
  });
  return result;
}

function installFetchHarness(
  handler: (req: RecordedFetch) => Response | Promise<Response>,
) {
  const recorded: RecordedFetch[] = [];
  const NativeRequest = globalThis.Request;

  class OriginRelativeRequest extends NativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      const resolved =
        typeof input === "string" && input.startsWith("/")
          ? `https://localhost${input}`
          : input;
      super(resolved, init);
    }
  }
  vi.stubGlobal("Request", OriginRelativeRequest);

  vi.spyOn(globalThis, "fetch").mockImplementation(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const isReq =
        typeof NativeRequest !== "undefined" && input instanceof NativeRequest;
      const rawUrl = isReq
        ? input.url
        : input instanceof URL
          ? input.toString()
          : String(input);
      const parsedUrl = new URL(rawUrl, "https://localhost");
      const method = (
        init?.method ?? (isReq ? input.method : "GET")
      ).toUpperCase();
      const redirect = init?.redirect ?? (isReq ? input.redirect : undefined);
      const headers = readHeaders(
        init?.headers ?? (isReq ? input.headers : undefined),
      );
      let bodyText = "";
      if (typeof init?.body === "string") {
        bodyText = init.body;
      } else if (isReq) {
        try {
          bodyText = await input.clone().text();
        } catch {
          bodyText = "";
        }
      }
      const entry: RecordedFetch = {
        url: parsedUrl.toString(),
        pathname: parsedUrl.pathname,
        method,
        redirect,
        headers,
        bodyText,
      };
      recorded.push(entry);
      return handler(entry);
    },
  );

  return { recorded };
}

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Safe browser session replacement unit contracts (AC-01–AC-09, TC-01–TC-04)", () => {
  it("CONV-06 / AC-01: allows fresh sign-in when journal retains stale previousFamily and refresh cookie is missing", async () => {
    const staleFamilyId = "11111111-1111-4111-8111-111111111111";
    const attemptId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const freshFamilyId = "22222222-2222-4222-8222-222222222222";
    const expiresAt = "2027-01-03T10:00:00Z";
    const nowMs = Date.UTC(2026, 11, 27, 10, 0, 0);

    const { recorded } = installFetchHarness((req) => {
      if (req.pathname === "/api/access/session/logout") {
        // Simulates missing refresh cookie while stale family is still active on server.
        return jsonResponse(
          { status: 409, code: "logout_unconfirmed", title: "Conflict" },
          409,
        );
      }
      if (req.pathname === "/api/access/session/login-attempt") {
        return new Response(null, {
          status: 201,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": attemptId,
          },
        });
      }
      if (req.pathname === "/api/access/session/login") {
        return jsonResponse(
          {
            tokenType: "Bearer",
            accessToken: "fresh-bearer-token",
            expiresIn: 900,
          },
          200,
          {
            "Eym-Session-Id": freshFamilyId,
            "Eym-Session-Expires-At": expiresAt,
          },
        );
      }
      if (req.pathname === "/api/access/me") {
        return jsonResponse({
          username: "recovered-user",
          isAdministrator: true,
          permissions: [{ function: "CHILD", action: "VIEW" }],
        });
      }
      return new Response(null, { status: 404 });
    });

    const coordinator = createInMemorySessionCoordinator();
    await coordinator.write({
      version: 1,
      phase: "sign-in-required",
      generation: "stale-gen-1",
      previousFamily: {
        id: staleFamilyId,
        expiresAtMs: nowMs + 3_600_000,
      },
    });

    const session = createWebAccessSession({
      service: createAccessService(),
      coordinator,
      now: () => nowMs,
    });

    const result = await session.signIn({
      username: "recovered-user",
      password: "ValidPassword!2026",
    });

    expect(result.ok).toBe(true);
    expect(session.state().status).toBe("verified");
    expect(session.hasPermission("CHILD:VIEW")).toBe(true);
    expect(
      recorded.some((r) => r.pathname === "/api/access/session/logout"),
      "Missing cookie with no pending sign-out must NOT call targeted logout before credential verification.",
    ).toBe(false);
    const loginReq = recorded.find(
      (r) => r.pathname === "/api/access/session/login",
    );
    expect(loginReq).toBeDefined();
    expect(loginReq!.headers["eym-login-attempt-id"]).toBe(attemptId);
    expect(loginReq!.headers["eym-session-id"]).toBe(staleFamilyId);
  });

  it("CONV-07 / AC-02: rejected credentials in Tab B do not call logout or disrupt active peer Tab A", async () => {
    const activeFamilyId = "33333333-3333-4333-8333-333333333333";
    const attemptId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const expiresAt = "2027-01-03T10:00:00Z";
    const nowMs = Date.UTC(2026, 11, 27, 10, 0, 0);
    let activeFamilyRevoked = false;

    const { recorded } = installFetchHarness((req) => {
      if (req.pathname === "/api/access/session/login-attempt") {
        return new Response(null, {
          status: 201,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": attemptId,
          },
        });
      }
      if (req.pathname === "/api/access/session/login") {
        const payload = JSON.parse(req.bodyText || "{}") as {
          password?: string;
        };
        if (payload.password === "WrongPassword!999") {
          return jsonResponse(
            { status: 401, code: "invalid_credentials" },
            401,
            { "Eym-Login-Attempt-Closed": attemptId },
          );
        }
        return jsonResponse(
          {
            tokenType: "Bearer",
            accessToken: "active-tab-a-token",
            expiresIn: 900,
          },
          200,
          {
            "Eym-Session-Id": activeFamilyId,
            "Eym-Session-Expires-At": expiresAt,
          },
        );
      }
      if (req.pathname === "/api/access/session/logout") {
        activeFamilyRevoked = true;
        return new Response(null, {
          status: 204,
          headers: { "Eym-Session-Id": activeFamilyId },
        });
      }
      if (req.pathname === "/api/access/session/refresh") {
        if (activeFamilyRevoked) {
          return jsonResponse({ status: 401, code: "unauthenticated" }, 401);
        }
        return jsonResponse(
          {
            tokenType: "Bearer",
            accessToken: "renewed-tab-a-token",
            expiresIn: 900,
          },
          200,
          {
            "Eym-Session-Id": activeFamilyId,
            "Eym-Session-Expires-At": expiresAt,
          },
        );
      }
      if (req.pathname === "/api/access/me") {
        if (activeFamilyRevoked) {
          return jsonResponse({ status: 401, code: "unauthenticated" }, 401);
        }
        return jsonResponse({
          username: "active-user",
          isAdministrator: false,
          permissions: [{ function: "CHILD", action: "VIEW" }],
        });
      }
      return new Response(null, { status: 404 });
    });

    const coordinator = createInMemorySessionCoordinator();
    const service = createAccessService();
    const tabA = createWebAccessSession({
      service,
      coordinator,
      now: () => nowMs,
    });
    const tabB = createWebAccessSession({
      service,
      coordinator,
      now: () => nowMs,
    });

    // Tab A establishes active session.
    expect(
      (
        await tabA.signIn({
          username: "active-user",
          password: "GoodPassword!2026",
        })
      ).ok,
    ).toBe(true);
    expect(tabA.state().status).toBe("verified");

    // Tab B submits rejected credentials.
    const rejected = await tabB.signIn({
      username: "active-user",
      password: "WrongPassword!999",
    });
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.kind).toBe("invalid_credentials");
    }

    // Active peer Tab A must NOT be revoked or signed out.
    expect(activeFamilyRevoked).toBe(false);
    expect(
      recorded.some((r) => r.pathname === "/api/access/session/logout"),
    ).toBe(false);
    expect(tabA.state().status).toBe("verified");
    expect(await tabA.admit({ kind: "session" })).toBe("allowed");
    expect(await tabA.refreshAccess()).toBe(true);

    // Reloaded tab can still restore Tab A's active family.
    const reloaded = createWebAccessSession({
      service,
      coordinator,
      now: () => nowMs,
    });
    expect(await reloaded.restore()).toBe(true);
    expect(reloaded.state().status).toBe("verified");

    tabA.dispose?.();
    tabB.dispose?.();
    reloaded.dispose?.();
  });

  it.each([
    {
      label: "missing receipt on 401 rejection",
      status: 401,
      receiptHeader: undefined as string | undefined,
    },
    {
      label: "mismatched receipt on 401 rejection",
      status: 401,
      receiptHeader: "99999999-9999-4999-8999-999999999999",
    },
    {
      label: "malformed receipt on 401 rejection",
      status: 401,
      receiptHeader: "not-a-uuid",
    },
    {
      label: "confirmed pre-commit rollback (503) without receipt",
      status: 503,
      receiptHeader: undefined as string | undefined,
    },
  ])(
    "AC-02, AC-05, TC-03: $label preserves peer access absent sign-out and requires independent attempt close when peer signs out",
    async ({ status, receiptHeader }) => {
      const activeFamilyId = "44444444-4444-4444-8444-444444444444";
      const firstAttemptId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
      const secondAttemptId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
      const expiresAt = "2027-01-03T10:00:00Z";
      const nowMs = Date.UTC(2026, 11, 27, 10, 0, 0);
      let attemptCounter = 0;
      let allowAttemptClose = false;
      const closedTargets: string[] = [];

      installFetchHarness((req) => {
        if (req.pathname === "/api/access/session/login-attempt") {
          const id = ++attemptCounter === 1 ? firstAttemptId : secondAttemptId;
          return new Response(null, {
            status: 201,
            headers: { "Cache-Control": "no-store", "Eym-Login-Attempt-Id": id },
          });
        }
        if (req.pathname === "/api/access/session/login") {
          const payload = JSON.parse(req.bodyText || "{}") as {
            password?: string;
          };
          if (payload.password === "GoodPassword!2026") {
            return jsonResponse(
              {
                tokenType: "Bearer",
                accessToken: "peer-token",
                expiresIn: 900,
              },
              200,
              {
                "Eym-Session-Id": activeFamilyId,
                "Eym-Session-Expires-At": expiresAt,
              },
            );
          }
          const headers: Record<string, string> = {};
          if (receiptHeader !== undefined) {
            headers["Eym-Login-Attempt-Closed"] = receiptHeader;
          }
          return jsonResponse(
            {
              status,
              code: status === 401 ? "invalid_credentials" : "service_unavailable",
            },
            status,
            headers,
          );
        }
        if (req.pathname === "/api/access/session/logout") {
          closedTargets.push(`family:${req.headers["eym-session-id"]}`);
          return new Response(null, {
            status: 204,
            headers: { "Eym-Session-Id": activeFamilyId },
          });
        }
        if (req.pathname === "/api/access/session/login-attempt/close") {
          const id = req.headers["eym-login-attempt-id"];
          if (!allowAttemptClose) {
            return jsonResponse(
              { status: 409, code: "logout_unconfirmed" },
              409,
            );
          }
          closedTargets.push(`attempt:${id}`);
          return new Response(null, {
            status: 204,
            headers: { "Eym-Login-Attempt-Id": id },
          });
        }
        if (req.pathname === "/api/access/me") {
          return jsonResponse({
            username: "peer-user",
            isAdministrator: false,
            permissions: [{ function: "CHILD", action: "VIEW" }],
          });
        }
        return new Response(null, { status: 404 });
      });

      const coordinator = createInMemorySessionCoordinator();
      const service = createAccessService();
      const tabA = createWebAccessSession({
        service,
        coordinator,
        now: () => nowMs,
      });
      const tabB = createWebAccessSession({
        service,
        coordinator,
        now: () => nowMs,
      });

      expect(
        (
          await tabA.signIn({
            username: "peer-user",
            password: "GoodPassword!2026",
          })
        ).ok,
      ).toBe(true);

      const failed = await tabB.signIn({
        username: "peer-user",
        password: "FailingPassword!999",
      });
      expect(failed.ok).toBe(false);

      // Absent sign-out, peer Tab A remains eligible.
      expect(tabA.state().status).toBe("verified");
      expect(await tabA.admit({ kind: "session" })).toBe("allowed");

      // Now peer Tab A initiates sign-out. Family close succeeds (204), but unresolved attempt close returns 409.
      // Receipt for prior family must NOT settle the unresolved attempt.
      await tabA.signOut();
      expect(closedTargets).toContain(`family:${activeFamilyId}`);
      expect(tabA.state().status).toBe("logout_pending");

      // Once attempt close confirms, retryLogout completes sign-out.
      allowAttemptClose = true;
      await tabA.retryLogout();
      expect(closedTargets).toContain(`attempt:${secondAttemptId}`);
      expect(tabA.state().status).toBe("signed_out");

      tabA.dispose?.();
      tabB.dispose?.();
    },
  );

  it("AC-04, AC-05, TC-03: peer close recorded during prepare withholds credential dispatch", async () => {
    const activeFamilyId = "55555555-5555-4555-8555-555555555555";
    const attemptId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    const expiresAt = "2027-01-03T10:00:00Z";
    const nowMs = Date.UTC(2026, 11, 27, 10, 0, 0);
    const prepareReached = createDeferred<void>();
    const releasePrepare = createDeferred<void>();
    let prepareCount = 0;

    const { recorded } = installFetchHarness(async (req) => {
      if (req.pathname === "/api/access/session/login-attempt") {
        prepareCount += 1;
        if (prepareCount === 2) {
          prepareReached.resolve();
          await releasePrepare.promise;
        }
        return new Response(null, {
          status: 201,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": attemptId,
          },
        });
      }
      if (req.pathname === "/api/access/session/login") {
        return jsonResponse(
          { tokenType: "Bearer", accessToken: "tok-1", expiresIn: 900 },
          200,
          {
            "Eym-Session-Id": activeFamilyId,
            "Eym-Session-Expires-At": expiresAt,
          },
        );
      }
      if (req.pathname === "/api/access/session/logout") {
        return new Response(null, {
          status: 204,
          headers: { "Eym-Session-Id": activeFamilyId },
        });
      }
      if (req.pathname === "/api/access/session/login-attempt/close") {
        return new Response(null, {
          status: 204,
          headers: { "Eym-Login-Attempt-Id": attemptId },
        });
      }
      if (req.pathname === "/api/access/me") {
        return jsonResponse({
          username: "user-a",
          isAdministrator: false,
          permissions: [{ function: "CHILD", action: "VIEW" }],
        });
      }
      return new Response(null, { status: 404 });
    });

    const coordinator = createInMemorySessionCoordinator();
    const service = createAccessService();
    const tabA = createWebAccessSession({
      service,
      coordinator,
      now: () => nowMs,
    });
    const tabB = createWebAccessSession({
      service,
      coordinator,
      now: () => nowMs,
    });

    expect(
      (await tabA.signIn({ username: "user-a", password: "Password!2026" })).ok,
    ).toBe(true);
    const loginsBefore = recorded.filter(
      (r) => r.pathname === "/api/access/session/login",
    ).length;

    // Tab B starts sign-in; while preparing, Tab A records explicit sign-out.
    const tabBSignIn = tabB.signIn({
      username: "user-b",
      password: "SecretPassword!2026",
    });
    const reached = await Promise.race([
      prepareReached.promise.then(() => true),
      tabBSignIn.then(() => false),
    ]);
    expect(
      reached,
      "Prepared sign-in must call POST /api/access/session/login-attempt before dispatching credentials.",
    ).toBe(true);
    const tabASignOut = tabA.signOut();
    await Promise.resolve();
    releasePrepare.resolve();

    const signInOutcome = await tabBSignIn;
    await tabASignOut;

    expect(signInOutcome.ok).toBe(false);
    const loginsAfter = recorded.filter(
      (r) => r.pathname === "/api/access/session/login",
    ).length;
    expect(
      loginsAfter,
      "Credentials must not be dispatched after peer close wins before dispatch.",
    ).toBe(loginsBefore);
    expect(tabB.state().status).not.toBe("verified");
    expect(tabA.state().status).not.toBe("verified");

    tabA.dispose?.();
    tabB.dispose?.();
  });

  it("AC-04, AC-05, TC-03: peer sign-out recorded durably during provisional /me blocks admission, keeps pending when attempt confirms before prior family, blocks rejected sign-in while pending, and settles only after both receipts", async () => {
    const oldFamilyId = "66666666-6666-4666-8666-666666666666";
    const newFamilyId = "77777777-7777-4777-8777-777777777777";
    const attempt1 = "11111111-aaaa-4aaa-8aaa-111111111111";
    const attempt2 = "22222222-bbbb-4bbb-8bbb-222222222222";
    const expiresAt = "2027-01-03T10:00:00Z";
    const nowMs = Date.UTC(2026, 11, 27, 10, 0, 0);
    const secondMeReached = createDeferred<void>();
    const releaseSecondMe = createDeferred<void>();
    const durableLogoutPersisted = createDeferred<void>();
    let loginCount = 0;
    let meCount = 0;
    let allowPriorFamilyConfirm = false;
    const confirmedClosures: string[] = [];

    const { recorded } = installFetchHarness(async (req) => {
      if (req.pathname === "/api/access/session/login-attempt") {
        const id = loginCount === 0 ? attempt1 : attempt2;
        return new Response(null, {
          status: 201,
          headers: { "Cache-Control": "no-store", "Eym-Login-Attempt-Id": id },
        });
      }
      if (req.pathname === "/api/access/session/login") {
        loginCount += 1;
        const famId = loginCount === 1 ? oldFamilyId : newFamilyId;
        return jsonResponse(
          { tokenType: "Bearer", accessToken: `tok-${loginCount}`, expiresIn: 900 },
          200,
          { "Eym-Session-Id": famId, "Eym-Session-Expires-At": expiresAt },
        );
      }
      if (req.pathname === "/api/access/me") {
        meCount += 1;
        if (meCount === 2) {
          secondMeReached.resolve();
          await releaseSecondMe.promise;
        }
        return jsonResponse({
          username: meCount === 1 ? "user-a" : "user-b",
          isAdministrator: false,
          permissions: [{ function: "CHILD", action: "VIEW" }],
        });
      }
      if (req.pathname === "/api/access/session/logout") {
        if (!allowPriorFamilyConfirm) {
          return jsonResponse({ status: 409, code: "logout_unconfirmed" }, 409);
        }
        confirmedClosures.push(`family:${req.headers["eym-session-id"]}`);
        return new Response(null, {
          status: 204,
          headers: { "Eym-Session-Id": req.headers["eym-session-id"] },
        });
      }
      if (req.pathname === "/api/access/session/login-attempt/close") {
        confirmedClosures.push(`attempt:${req.headers["eym-login-attempt-id"]}`);
        return new Response(null, {
          status: 204,
          headers: { "Eym-Login-Attempt-Id": req.headers["eym-login-attempt-id"] },
        });
      }
      return new Response(null, { status: 404 });
    });

    // Durable-write barrier coordinator: guarantees durable logout-pending is committed BEFORE /me releases.
    const baseCoordinator = createInMemorySessionCoordinator();
    let deferBroadcast = false;
    const deferredListeners = new Set<() => void>();
    const coordinator = new Proxy(baseCoordinator, {
      get(target, prop, receiver) {
        if (prop === "subscribe") {
          return (listener: () => void) =>
            target.subscribe(() => {
              if (deferBroadcast) {
                deferredListeners.add(listener);
                return;
              }
              listener();
            });
        }
        if (prop === "publishLogoutIntent") {
          return async (...args: Parameters<typeof target.publishLogoutIntent>) => {
            const res = await target.publishLogoutIntent(...args);
            if (res.accepted && res.record?.phase === "logout-pending") {
              durableLogoutPersisted.resolve();
            }
            return res;
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    const service = createAccessService();
    const tabA = createWebAccessSession({
      service,
      coordinator,
      now: () => nowMs,
    });
    const tabB = createWebAccessSession({
      service,
      coordinator,
      now: () => nowMs,
    });

    expect(
      (await tabA.signIn({ username: "user-a", password: "Password!2026" })).ok,
    ).toBe(true);

    // Tab B signs in as user-b; while /me is still provisional, Tab A commits durable logout-pending.
    const tabBSignIn = tabB.signIn({
      username: "user-b",
      password: "Password!2026",
    });
    const reachedProvisionalMe = await Promise.race([
      secondMeReached.promise.then(() => "reached" as const),
      tabBSignIn.then(() => "settled_without_me" as const),
      new Promise<"deadline_expired">((r) => setTimeout(() => r("deadline_expired"), 1_500)),
    ]);
    expect(
      reachedProvisionalMe,
      "Provisional /me milestone was not reached (signIn aborted or stalled before verifying permissions).",
    ).toBe("reached");

    deferBroadcast = true;
    const tabASignOut = tabA.signOut();
    const persistedLogout = await Promise.race([
      durableLogoutPersisted.promise.then(() => "persisted" as const),
      tabASignOut.then(() => "settled_without_persist" as const),
      new Promise<"deadline_expired">((r) => setTimeout(() => r("deadline_expired"), 1_500)),
    ]);
    expect(
      persistedLogout,
      "Durable logout-pending milestone was not persisted before releasing provisional /me.",
    ).toBe("persisted");
    releaseSecondMe.resolve();
    deferBroadcast = false;
    for (const l of deferredListeners) l();
    deferredListeners.clear();

    const outcomeB = await tabBSignIn;
    await tabASignOut;

    // Provisional replacement must be blocked; attempt close confirmed, but prior-family close returned 409,
    // so logout MUST remain pending until prior family is also confirmed.
    expect(outcomeB.ok).toBe(false);
    expect(tabB.state().status).not.toBe("verified");
    expect(await tabB.admit({ kind: "session" })).toBe("unauthenticated");
    expect(confirmedClosures).toContain(`attempt:${attempt2}`);
    expect(confirmedClosures).not.toContain(`family:${oldFamilyId}`);
    expect(tabA.state().status).toBe("logout_pending");

    // Reloaded tab stays closed without dispatching refresh, and attempting credentials while pending withholds login.
    const refreshesBefore = recorded.filter(
      (r) => r.pathname === "/api/access/session/refresh",
    ).length;
    const loginsBeforePendingAttempt = recorded.filter(
      (r) => r.pathname === "/api/access/session/login",
    ).length;
    const reloaded = createWebAccessSession({
      service,
      coordinator: baseCoordinator,
      now: () => nowMs,
    });
    expect(await reloaded.restore()).toBe(false);
    expect(reloaded.state().status).toBe("logout_pending");
    expect(
      recorded.filter((r) => r.pathname === "/api/access/session/refresh").length,
    ).toBe(refreshesBefore);

    const blockedSignIn = await reloaded.signIn({
      username: "user-b",
      password: "WrongPassword!999",
    });
    expect(blockedSignIn.ok).toBe(false);
    expect(
      recorded.filter((r) => r.pathname === "/api/access/session/login").length,
    ).toBe(loginsBeforePendingAttempt);
    expect(reloaded.state().status).toBe("logout_pending");

    // Deliberate retry now confirms prior family; both targets verified terminal and sign-out completes.
    allowPriorFamilyConfirm = true;
    await reloaded.retryLogout();
    expect(confirmedClosures).toContain(`family:${oldFamilyId}`);
    expect(reloaded.state().status).toBe("signed_out");

    tabA.dispose?.();
    tabB.dispose?.();
    reloaded.dispose?.();
  });

  it("AC-09 baseline: permission-only 403 preserves verified session and revalidates grants", async () => {
    const familyId = "88888888-8888-4888-8888-888888888888";
    const expiresAt = "2027-01-03T10:00:00Z";
    const nowMs = Date.UTC(2026, 11, 27, 10, 0, 0);
    let meCalls = 0;

    installFetchHarness((req) => {
      if (req.pathname === "/api/access/session/login-attempt") {
        return new Response(null, {
          status: 201,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": "ffffffff-ffff-4fff-8fff-ffffffffffff",
          },
        });
      }
      if (req.pathname === "/api/access/session/login") {
        return jsonResponse(
          { tokenType: "Bearer", accessToken: "perm-tok", expiresIn: 900 },
          200,
          { "Eym-Session-Id": familyId, "Eym-Session-Expires-At": expiresAt },
        );
      }
      if (req.pathname === "/api/access/me") {
        meCalls += 1;
        return jsonResponse({
          username: "perm-user",
          isAdministrator: false,
          permissions:
            meCalls === 1 ? [{ function: "CHILD", action: "VIEW" }] : [],
        });
      }
      return new Response(null, { status: 404 });
    });

    const coordinator = createInMemorySessionCoordinator();
    const session = createWebAccessSession({
      service: createAccessService(),
      coordinator,
      now: () => nowMs,
    });
    expect(
      (await session.signIn({ username: "perm-user", password: "Password!2026" }))
        .ok,
    ).toBe(true);
    expect(session.hasPermission("CHILD:VIEW")).toBe(true);

    await session.handleApiError(new AccessServiceError("forbidden", 403));
    expect(session.state().status).toBe("verified");
    expect(session.hasPermission("CHILD:VIEW")).toBe(false);

    session.dispose?.();
  });
});
