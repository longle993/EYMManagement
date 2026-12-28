import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AccessServiceError,
  createAccessService,
  type AccessService,
  type AccessTransport,
} from "@/features/access/accessService";
import { createWebAccessSession } from "@/features/access/accessSession";
import {
  createInMemorySessionCoordinator,
  type BrowserSessionCoordinator,
  type OriginSession,
} from "@/features/access/browserSessionCoordinator";

interface RecordedRequest {
  url: string;
  method: string;
  redirect?: RequestRedirect;
  headers: Record<string, string>;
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

function installFetchRecorder(
  handler: (req: RecordedRequest) => Response | Promise<Response>,
) {
  const recorded: RecordedRequest[] = [];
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

  const spy = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const isReq = typeof NativeRequest !== "undefined" && input instanceof NativeRequest;
      const url = isReq
        ? input.url
        : input instanceof URL
          ? input.toString()
          : String(input);
      const method = (init?.method ?? (isReq ? input.method : "GET")).toUpperCase();
      const redirect = init?.redirect ?? (isReq ? input.redirect : undefined);
      const headers = readHeaders(init?.headers ?? (isReq ? input.headers : undefined));
      const entry: RecordedRequest = { url, method, redirect, headers };
      recorded.push(entry);
      return handler(entry);
    });
  return { recorded, spy };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Cutover Web access session observable transport and state contracts (AC-04–AC-09, TC-02–TC-05)", () => {
  it("dispatches sign-in to POST /api/access/session/login with redirect:error (AC-04, TC-02)", async () => {
    const familyId = "11111111-2222-4333-8444-555555555555";
    const expiresAt = "2027-01-03T08:00:00Z";
    const { recorded } = installFetchRecorder((req) => {
      if (req.url.endsWith("/api/access/session/login") || req.url.endsWith("/api/access/login")) {
        return new Response(
          JSON.stringify({
            tokenType: "Bearer",
            accessToken: "session-access-token",
            expiresIn: 900,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
              "Eym-Session-Id": familyId,
              "Eym-Session-Expires-At": expiresAt,
            },
          },
        );
      }
      return new Response(null, { status: 404 });
    });

    const service = createAccessService();
    await service.login({ username: "cutover-user", password: "Password!2026" });

    expect(recorded.length).toBeGreaterThanOrEqual(1);
    const loginReq = recorded[0];
    expect(loginReq.method).toBe("POST");
    expect(loginReq.url).toContain("/api/access/session/login");
    expect(loginReq.redirect).toBe("error");
  });

  it("dispatches targeted POST /api/access/session/logout on signOut without Authorization header or token leak (AC-07, TC-04, TC-05)", async () => {
    const familyId = "22222222-3333-4444-8555-666666666666";
    const attemptId = "aaaaaaaa-3333-4444-8555-666666666666";
    const expiresAt = "2027-01-03T08:00:00Z";
    const { recorded } = installFetchRecorder((req) => {
      if (req.url.endsWith("/api/access/session/login-attempt")) {
        return new Response(null, {
          status: 201,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": attemptId,
          },
        });
      }
      if (req.url.endsWith("/api/access/session/login-attempt/close")) {
        return new Response(null, {
          status: 204,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": attemptId,
          },
        });
      }
      if (req.url.endsWith("/api/access/session/login") || req.url.endsWith("/api/access/login")) {
        return new Response(
          JSON.stringify({
            tokenType: "Bearer",
            accessToken: "secret-bearer-token-value",
            expiresIn: 900,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
              "Eym-Session-Id": familyId,
              "Eym-Session-Expires-At": expiresAt,
            },
          },
        );
      }
      if (req.url.includes("/api/access/me")) {
        return new Response(
          JSON.stringify({
            username: "cutover-user",
            isAdministrator: true,
            permissions: [{ function: "CHILD", action: "VIEW" }],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (req.url.includes("/api/access/session/logout")) {
        return new Response(null, {
          status: 204,
          headers: { "Eym-Session-Id": familyId },
        });
      }
      return new Response(null, { status: 404 });
    });

    const service = createAccessService();
    const session = createWebAccessSession({ service });

    const signedIn = await session.signIn({
      username: "cutover-user",
      password: "Password!2026",
    });
    expect(signedIn.ok).toBe(true);
    expect(JSON.stringify(session.state())).not.toContain("secret-bearer-token-value");

    await Promise.resolve(session.signOut());

    const logoutReq = recorded.find((r) => r.url.includes("/api/access/session/logout"));
    expect(logoutReq, "signOut() must invoke POST /api/access/session/logout on the server.").toBeDefined();
    expect(logoutReq!.method).toBe("POST");
    expect(logoutReq!.headers["authorization"]).toBeUndefined();
    expect(logoutReq!.headers["eym-session-id"]).toBe(familyId);
  });

  it("suppresses late in-flight refreshAccess completion after signOut so stale permissions cannot restore verified state (AC-07, TC-05)", async () => {
    let resolveSecondMe!: (value: unknown) => void;
    const getMe = vi
      .fn()
      .mockResolvedValueOnce({
        username: "cutover-user",
        isAdministrator: false,
        permissions: [{ function: "CHILD", action: "VIEW" }],
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecondMe = resolve;
          }),
      );

    const transport: AccessTransport = {
      login: vi.fn().mockResolvedValue({
        tokenType: "Bearer",
        accessToken: "bearer-1",
        expiresIn: 900,
      }),
      getMe,
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    };

    const session = createWebAccessSession({ service: createAccessService(transport) });
    await session.signIn({ username: "cutover-user", password: "Password!2026" });
    expect(session.state().status).toBe("verified");

    const inFlight = session.refreshAccess();
    await Promise.resolve(session.signOut());

    // Late response arrives after sign-out.
    resolveSecondMe({
      username: "cutover-user",
      isAdministrator: true,
      permissions: [{ function: "CHILD", action: "DELETE" }],
    });
    const result = await inFlight;

    expect(result).toBe(false);
    expect(session.state().status).not.toBe("verified");
    expect(session.hasPermission("CHILD:DELETE")).toBe(false);
  });

  it("preserves active session on permission-only 403 denial while revalidating grants (AC-09 baseline)", async () => {
    const getMe = vi
      .fn()
      .mockResolvedValueOnce({
        username: "limited-user",
        isAdministrator: false,
        permissions: [{ function: "CHILD", action: "VIEW" }],
      })
      .mockResolvedValueOnce({
        username: "limited-user",
        isAdministrator: false,
        permissions: [],
      });

    const service = createAccessService({
      login: vi.fn().mockResolvedValue({
        tokenType: "Bearer",
        accessToken: "bearer-1",
        expiresIn: 900,
      }),
      getMe,
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    });
    const session = createWebAccessSession({ service });
    await session.signIn({ username: "limited-user", password: "Password!2026" });
    expect(session.state().status).toBe("verified");

    await session.handleApiError(new AccessServiceError("forbidden", 403));

    expect(session.state().status).toBe("verified");
    expect(getMe).toHaveBeenCalledTimes(2);
    expect(session.hasPermission("CHILD:VIEW")).toBe(false);
  });

  it("enters safe retryable access_unavailable on 503 during getMe without leaking raw error text and recovers on retryAccess (AC-04, AC-09 baseline)", async () => {
    const getMe = vi
      .fn()
      .mockRejectedValueOnce(new AccessServiceError("unavailable", 503))
      .mockResolvedValueOnce({
        username: "retry-user",
        isAdministrator: false,
        permissions: [{ function: "CHILD", action: "VIEW" }],
      });

    const service = createAccessService({
      login: vi.fn().mockResolvedValue({
        tokenType: "Bearer",
        accessToken: "bearer-retry",
        expiresIn: 900,
      }),
      getMe,
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    });
    const session = createWebAccessSession({ service });
    const signInResult = await session.signIn({
      username: "retry-user",
      password: "Password!2026",
    });
    expect(signInResult.ok).toBe(false);
    expect(session.state().status).toBe("access_unavailable");
    expect(session.hasPermission("CHILD:VIEW")).toBe(false);

    await session.retryAccess();
    expect(session.state().status).toBe("verified");
    expect(session.hasPermission("CHILD:VIEW")).toBe(true);
  });
});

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

interface MockServerFamily {
  active: boolean;
  token: string;
  username: string;
  expiresAtMs: number;
  permissions: readonly { function: string; action: string }[];
}

function createStatefulSessionServer(baseNowMs: number) {
  const families = new Map<string, MockServerFamily>();
  const logoutRequests: { familyId: string | undefined; confirmed: boolean }[] = [];
  const refreshRequests: { familyId: string | undefined }[] = [];
  let tokenCounter = 0;

  function registerFamily(
    familyId: string,
    username: string,
    permissions: readonly { function: string; action: string }[],
  ): { familyId: string; token: string; expiresAtMs: number } {
    const token = `tok-${++tokenCounter}-${familyId.slice(0, 8)}`;
    const expiresAtMs = baseNowMs + 3_600_000;
    families.set(familyId, {
      active: true,
      token,
      username,
      expiresAtMs,
      permissions,
    });
    return { familyId, token, expiresAtMs };
  }

  function findFamilyByToken(token: string): [string, MockServerFamily] | undefined {
    for (const entry of families.entries()) {
      if (entry[1].token === token) return entry;
    }
    return undefined;
  }

  function makeService(options: {
    confirmLogout?: () => boolean;
    onRefreshResolved?: () => void;
    onLogoutStarted?: () => Promise<void> | void;
  } = {}): AccessService {
    return {
      async login(credentials) {
        const familyId = `11110000-0000-4000-8000-${(++tokenCounter).toString(16).padStart(12, "0")}`;
        const reg = registerFamily(familyId, credentials.username, [
          { function: "CHILD", action: "VIEW" },
        ]);
        return {
          tokenType: "Bearer",
          accessToken: reg.token,
          expiresIn: 60,
          family: { id: reg.familyId, expiresAtMs: reg.expiresAtMs },
        };
      },
      async refreshSession(familyId) {
        refreshRequests.push({ familyId });
        const targetId = familyId ?? [...families.keys()][0];
        const fam = targetId ? families.get(targetId) : undefined;
        if (!fam || !fam.active) {
          throw new AccessServiceError("unauthenticated", 401);
        }
        fam.token = `tok-${++tokenCounter}-${targetId.slice(0, 8)}`;
        options.onRefreshResolved?.();
        return {
          tokenType: "Bearer",
          accessToken: fam.token,
          expiresIn: 60,
          family: { id: targetId, expiresAtMs: fam.expiresAtMs },
        };
      },
      async logoutSession(familyId) {
        await options.onLogoutStarted?.();
        const confirmed = options.confirmLogout ? options.confirmLogout() : true;
        logoutRequests.push({ familyId, confirmed });
        if (!confirmed) {
          return { kind: "unconfirmed" };
        }
        if (familyId && families.has(familyId)) {
          families.get(familyId)!.active = false;
        }
        return { kind: "confirmed" };
      },
      async getMe(token) {
        const entry = findFamilyByToken(token);
        if (!entry || !entry[1].active) {
          throw new AccessServiceError("unauthenticated", 401);
        }
        return {
          username: entry[1].username,
          isAdministrator: false,
          permissions: [...entry[1].permissions],
        };
      },
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    };
  }

  return {
    families,
    logoutRequests,
    refreshRequests,
    registerFamily,
    makeService,
  };
}

/**
 * Wraps an in-memory coordinator so that once `armAfterRefresh()` is called,
 * the next publishable `renewing` read (or any direct atomic commit method)
 * pauses the owner, invokes `onOwnerPausedAfterRead()` so a peer can commit
 * targeted logout intent into the durable journal, waits until `logout-pending`
 * is persisted, and then releases the owner.
 */
function createPublicationGapCoordinator(
  onOwnerPausedAfterRead: () => void,
) {
  const base = createInMemorySessionCoordinator();
  let armed = false;
  let injected = false;
  let deferBroadcast = false;
  const pendingListeners = new Set<() => void>();
  const logoutIntentPersisted = createDeferred<void>();

  function flushBroadcasts() {
    deferBroadcast = false;
    const toRun = [...pendingListeners];
    pendingListeners.clear();
    for (const listener of toRun) {
      listener();
    }
  }

  async function triggerPeerLogoutOnce() {
    injected = true;
    deferBroadcast = true;
    onOwnerPausedAfterRead();
    await logoutIntentPersisted.promise;
    // Schedule deferred BroadcastChannel delivery after the owner's publication microtasks,
    // matching real cross-tab IndexedDB commit + async BroadcastChannel ordering.
    setTimeout(flushBroadcasts, 0);
  }

  const proxy = new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === "subscribe") {
        return (listener: () => void) =>
          target.subscribe(() => {
            if (deferBroadcast) {
              pendingListeners.add(listener);
              return;
            }
            listener();
          });
      }
      if (prop === "read") {
        return async (): Promise<OriginSession | null> => {
          const rec = await target.read();
          if (armed && !injected && rec?.phase === "renewing") {
            await triggerPeerLogoutOnce();
          }
          return rec;
        };
      }
      if (prop === "publishLogoutIntent") {
        return async (
          expectedGeneration: string | null,
          fallbackFamily?: { id: string; expiresAtMs: number },
        ) => {
          const result = await target.publishLogoutIntent(
            expectedGeneration,
            fallbackFamily,
          );
          if (result.accepted && result.record?.phase === "logout-pending") {
            logoutIntentPersisted.resolve();
          }
          return result;
        };
      }
      const value = Reflect.get(target, prop, receiver);
      if (
        typeof value === "function" &&
        prop !== "withNetworkLock" &&
        prop !== "close"
      ) {
        return async (...args: unknown[]) => {
          if (armed && !injected) {
            await triggerPeerLogoutOnce();
          }
          return (value as (...a: unknown[]) => unknown).apply(target, args);
        };
      }
      return value;
    },
  }) as BrowserSessionCoordinator;

  return {
    coordinator: proxy,
    base,
    armAfterRefresh() {
      armed = true;
    },
  };
}

describe("CONV-01: Renewal and restore publication atomicity against peer targeted logout (AC-07–AC-08, TC-03–TC-05)", () => {
  it("prevents renewal publication from overwriting peer logout-pending, retains unconfirmed logout across reload, revokes pinned family on confirmation, and preserves independent access", async () => {
    let clockMs = Date.UTC(2026, 11, 27, 10, 0, 0);
    const server = createStatefulSessionServer(clockMs);
    const independent = server.registerFamily(
      "44444444-5555-4666-8777-888888888888",
      "independent-user",
      [{ function: "CHILD", action: "VIEW" }],
    );

    let confirmLogout = false;
    let journalBeforeLogoutConfirm: OriginSession | null = null;
    let peerSignOutPromise: Promise<void> | null = null;
    let triggerPeerSignOut: () => Promise<void> = () => Promise.resolve();

    const { coordinator, base, armAfterRefresh } =
      createPublicationGapCoordinator(() => {
        peerSignOutPromise = triggerPeerSignOut();
      });

    const service = server.makeService({
      confirmLogout: () => confirmLogout,
      onRefreshResolved: () => {
        armAfterRefresh();
      },
      onLogoutStarted: async () => {
        if (!journalBeforeLogoutConfirm) {
          journalBeforeLogoutConfirm = await base.read();
        }
      },
    });

    const ownerSession = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });
    const peerSession = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });
    triggerPeerSignOut = () => peerSession.signOut();

    // Establish an independent browser session on a separate coordinator & family.
    const independentCoordinator = createInMemorySessionCoordinator();
    const independentSession = createWebAccessSession({
      service: server.makeService(),
      coordinator: independentCoordinator,
      now: () => clockMs,
    });
    await independentCoordinator.write({
      version: 1,
      phase: "restorable",
      generation: "indep-gen-1",
      family: {
        id: independent.familyId,
        expiresAtMs: independent.expiresAtMs,
      },
    });
    expect(await independentSession.restore()).toBe(true);

    // Sign in owner to create the pinned family in the shared origin journal.
    const signedIn = await ownerSession.signIn({
      username: "pinned-user",
      password: "Password!2026",
    });
    expect(signedIn.ok).toBe(true);
    const initialRecord = await base.read();
    expect(initialRecord?.phase).toBe("restorable");
    const pinnedFamilyId =
      initialRecord && "family" in initialRecord ? initialRecord.family.id : "";
    expect(pinnedFamilyId).toBeTruthy();

    // Advance clock past access token expiry so owner triggers renewal.
    clockMs += 65_000;
    const renewalResult = await ownerSession.refreshAccess();
    expect(peerSignOutPromise).not.toBeNull();
    await peerSignOutPromise;

    // Owner's renewal must NOT succeed, must NOT overwrite logout-pending, and must NOT re-admit access.
    expect(renewalResult).toBe(false);
    expect(await ownerSession.admit({ kind: "session" })).toBe("unauthenticated");
    await expect(
      ownerSession.withToken(async (tok) => service.getMe(tok)),
    ).rejects.toThrow();

    // Durable journal must have remained logout-pending for the pinned family (unconfirmed first attempt).
    expect(journalBeforeLogoutConfirm?.phase).toBe("logout-pending");
    const durableAfterUnconfirmed = await base.read();
    expect(durableAfterUnconfirmed?.phase).toBe("logout-pending");
    expect(
      durableAfterUnconfirmed && "family" in durableAfterUnconfirmed
        ? durableAfterUnconfirmed.family.id
        : null,
    ).toBe(pinnedFamilyId);

    // Reload across unconfirmed logout must NOT refresh or restore access.
    const refreshesBeforeReload = server.refreshRequests.length;
    const reloadedUnconfirmed = createWebAccessSession({
      service,
      coordinator: base,
      now: () => clockMs,
    });
    expect(await reloadedUnconfirmed.restore()).toBe(false);
    expect(server.refreshRequests.length).toBe(refreshesBeforeReload);
    expect(reloadedUnconfirmed.state().status).toBe("logout_pending");
    expect(await reloadedUnconfirmed.admit({ kind: "session" })).toBe(
      "unauthenticated",
    );

    // Confirm targeted logout on retry: server revokes pinned family, journal closes, reload cannot restore.
    confirmLogout = true;
    await reloadedUnconfirmed.retryLogout();

    expect(
      server.logoutRequests.some(
        (req) => req.familyId === pinnedFamilyId && req.confirmed,
      ),
    ).toBe(true);
    expect(server.families.get(pinnedFamilyId)?.active).toBe(false);
    expect((await base.read())?.phase).toBe("closed");

    const reloadedAfterConfirm = createWebAccessSession({
      service,
      coordinator: base,
      now: () => clockMs,
    });
    expect(await reloadedAfterConfirm.restore()).toBe(false);
    expect(await reloadedAfterConfirm.admit({ kind: "session" })).toBe(
      "unauthenticated",
    );

    // Independent family remains active and its protected request succeeds.
    expect(server.families.get(independent.familyId)?.active).toBe(true);
    expect(
      await independentSession.admit({
        kind: "permission",
        permission: "CHILD:VIEW",
      }),
    ).toBe("allowed");
    const independentMe = await independentSession.withToken((tok) =>
      service.getMe(tok),
    );
    expect(independentMe.username).toBe("independent-user");

    ownerSession.dispose?.();
    peerSession.dispose?.();
    reloadedUnconfirmed.dispose?.();
    reloadedAfterConfirm.dispose?.();
    independentSession.dispose?.();
  });

  it("prevents restore publication from overwriting peer logout-pending, revokes pinned family, blocks reload, and preserves independent access", async () => {
    const clockMs = Date.UTC(2026, 11, 27, 11, 0, 0);
    const server = createStatefulSessionServer(clockMs);
    const pinned = server.registerFamily(
      "55555555-6666-4777-8888-999999999999",
      "restore-user",
      [{ function: "CHILD", action: "VIEW" }],
    );
    const independent = server.registerFamily(
      "66666666-7777-4888-8999-aaaaaaaaaaaa",
      "other-user",
      [{ function: "CHILD", action: "VIEW" }],
    );

    let journalBeforeLogoutConfirm: OriginSession | null = null;
    let peerSignOutPromise: Promise<void> | null = null;
    let triggerPeerSignOut: () => Promise<void> = () => Promise.resolve();

    const { coordinator, base, armAfterRefresh } =
      createPublicationGapCoordinator(() => {
        peerSignOutPromise = triggerPeerSignOut();
      });

    const service = server.makeService({
      confirmLogout: () => true,
      onRefreshResolved: () => {
        armAfterRefresh();
      },
      onLogoutStarted: async () => {
        journalBeforeLogoutConfirm = await base.read();
      },
    });

    await base.write({
      version: 1,
      phase: "restorable",
      generation: "restore-gen-1",
      family: { id: pinned.familyId, expiresAtMs: pinned.expiresAtMs },
    });

    const ownerSession = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });
    const peerSession = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });
    triggerPeerSignOut = () => peerSession.signOut();

    const independentCoordinator = createInMemorySessionCoordinator();
    const independentSession = createWebAccessSession({
      service: server.makeService(),
      coordinator: independentCoordinator,
      now: () => clockMs,
    });
    await independentCoordinator.write({
      version: 1,
      phase: "restorable",
      generation: "indep-gen-2",
      family: {
        id: independent.familyId,
        expiresAtMs: independent.expiresAtMs,
      },
    });
    expect(await independentSession.restore()).toBe(true);

    const restoreResult = await ownerSession.restore();
    expect(peerSignOutPromise).not.toBeNull();
    await peerSignOutPromise;

    expect(restoreResult).toBe(false);
    expect(await ownerSession.admit({ kind: "session" })).toBe("unauthenticated");
    expect(journalBeforeLogoutConfirm?.phase).toBe("logout-pending");
    expect(
      server.logoutRequests.some(
        (req) => req.familyId === pinned.familyId && req.confirmed,
      ),
    ).toBe(true);
    expect(server.families.get(pinned.familyId)?.active).toBe(false);
    expect((await base.read())?.phase).toBe("closed");

    const reloaded = createWebAccessSession({
      service,
      coordinator: base,
      now: () => clockMs,
    });
    expect(await reloaded.restore()).toBe(false);
    expect(await reloaded.admit({ kind: "session" })).toBe("unauthenticated");

    // Independent session survives.
    expect(server.families.get(independent.familyId)?.active).toBe(true);
    const independentMe = await independentSession.withToken((tok) =>
      service.getMe(tok),
    );
    expect(independentMe.username).toBe("other-user");

    ownerSession.dispose?.();
    peerSession.dispose?.();
    reloaded.dispose?.();
    independentSession.dispose?.();
  });
});

describe("CONV-02: Deliberate sign-in during already-dispatched startup restore (AC-04, TC-02–TC-03)", () => {
  it("completes deliberate sign-in once and preserves grants, durable record, and protected access when in-flight startup restore observes cancellation", async () => {
    const clockMs = Date.UTC(2026, 11, 27, 12, 0, 0);
    const deliberateFamilyId = "77777777-8888-4999-8aaa-bbbbbbbbbbbb";
    const deliberateToken = "deliberate-access-token-cancel";
    const refreshDispatched = createDeferred<void>();
    const refreshGate = createDeferred<never>();
    const loginCalls: { username: string; password: string }[] = [];
    const protectedCalls: string[] = [];

    const service: AccessService = {
      async login(credentials, options) {
        if (options?.signal?.aborted) {
          throw new AccessServiceError("cancelled");
        }
        loginCalls.push({ ...credentials });
        return {
          tokenType: "Bearer",
          accessToken: deliberateToken,
          expiresIn: 900,
          family: { id: deliberateFamilyId, expiresAtMs: clockMs + 3_600_000 },
        };
      },
      async refreshSession(_familyId, options) {
        refreshDispatched.resolve();
        options?.signal?.addEventListener(
          "abort",
          () => {
            refreshGate.reject(new AccessServiceError("cancelled"));
          },
          { once: true },
        );
        return refreshGate.promise;
      },
      async logoutSession() {
        return { kind: "confirmed" };
      },
      async getMe(token) {
        protectedCalls.push(token);
        if (token !== deliberateToken) {
          throw new AccessServiceError("unauthenticated", 401);
        }
        return {
          username: "deliberate-user",
          isAdministrator: false,
          permissions: [
            { function: "CHILD", action: "VIEW" },
            { function: "CHILD", action: "UPDATE" },
          ],
        };
      },
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    };

    const coordinator = createInMemorySessionCoordinator();
    const session = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });

    const restorePromise = session.restore();
    await refreshDispatched.promise;

    const signInPromise = session.signIn({
      username: "deliberate-user",
      password: "Password!2026",
    });

    const [restoreResult, signInResult] = await Promise.all([
      restorePromise,
      signInPromise,
    ]);

    expect(restoreResult).toBe(false);
    expect(signInResult).toEqual({ ok: true });
    expect(loginCalls).toEqual([
      { username: "deliberate-user", password: "Password!2026" },
    ]);
    expect(session.state().status).toBe("verified");
    expect(session.state().username).toBe("deliberate-user");
    expect(
      await session.admit({ kind: "permission", permission: "CHILD:UPDATE" }),
    ).toBe("allowed");

    const durable = await coordinator.read();
    expect(durable?.phase).toBe("restorable");
    expect(durable && "family" in durable ? durable.family.id : null).toBe(
      deliberateFamilyId,
    );

    const me = await session.withToken((tok) => service.getMe(tok));
    expect(me.username).toBe("deliberate-user");
    expect(protectedCalls.every((tok) => tok === deliberateToken)).toBe(true);

    session.dispose?.();
  });

  it("completes deliberate sign-in once and preserves grants, durable record, and protected access when in-flight startup restore settles with 401", async () => {
    const clockMs = Date.UTC(2026, 11, 27, 12, 30, 0);
    const deliberateFamilyId = "88888888-9999-4aaa-8bbb-cccccccccccc";
    const deliberateToken = "deliberate-access-token-401";
    const refreshDispatched = createDeferred<void>();
    const refreshGate = createDeferred<never>();
    const loginCalls: { username: string; password: string }[] = [];

    const service: AccessService = {
      async login(credentials, options) {
        if (options?.signal?.aborted) {
          throw new AccessServiceError("cancelled");
        }
        loginCalls.push({ ...credentials });
        return {
          tokenType: "Bearer",
          accessToken: deliberateToken,
          expiresIn: 900,
          family: { id: deliberateFamilyId, expiresAtMs: clockMs + 3_600_000 },
        };
      },
      async refreshSession() {
        refreshDispatched.resolve();
        return refreshGate.promise;
      },
      async logoutSession() {
        return { kind: "confirmed" };
      },
      async getMe(token) {
        if (token !== deliberateToken) {
          throw new AccessServiceError("unauthenticated", 401);
        }
        return {
          username: "deliberate-user",
          isAdministrator: false,
          permissions: [{ function: "CHILD", action: "VIEW" }],
        };
      },
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    };

    const coordinator = createInMemorySessionCoordinator();
    const session = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });

    const restorePromise = session.restore();
    await refreshDispatched.promise;

    const signInPromise = session.signIn({
      username: "deliberate-user",
      password: "Password!2026",
    });

    // Release stale startup restore with 401 after deliberate sign-in has been submitted and queued.
    refreshGate.reject(new AccessServiceError("unauthenticated", 401));

    const [restoreResult, signInResult] = await Promise.all([
      restorePromise,
      signInPromise,
    ]);

    expect(restoreResult).toBe(false);
    expect(signInResult).toEqual({ ok: true });
    expect(loginCalls).toEqual([
      { username: "deliberate-user", password: "Password!2026" },
    ]);
    expect(session.state().status).toBe("verified");
    expect(
      await session.admit({ kind: "permission", permission: "CHILD:VIEW" }),
    ).toBe("allowed");

    const durable = await coordinator.read();
    expect(durable?.phase).toBe("restorable");
    expect(durable && "family" in durable ? durable.family.id : null).toBe(
      deliberateFamilyId,
    );

    const me = await session.withToken((tok) => service.getMe(tok));
    expect(me.username).toBe("deliberate-user");

    session.dispose?.();
  });
});

function createDeferredBroadcastCoordinator() {
  const base = createInMemorySessionCoordinator();
  let deferBroadcast = false;
  const pendingListeners = new Set<() => void>();
  const logoutIntentPersisted = createDeferred<OriginSession>();

  function flushBroadcasts() {
    deferBroadcast = false;
    const toRun = [...pendingListeners];
    pendingListeners.clear();
    for (const listener of toRun) {
      listener();
    }
  }

  const proxy = new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === "subscribe") {
        return (listener: () => void) =>
          target.subscribe(() => {
            if (deferBroadcast) {
              pendingListeners.add(listener);
              return;
            }
            listener();
          });
      }
      if (prop === "publishLogoutIntent") {
        return async (
          expectedGeneration: string | null,
          fallbackFamily?: { id: string; expiresAtMs: number },
        ) => {
          const result = await target.publishLogoutIntent(
            expectedGeneration,
            fallbackFamily,
          );
          if (result.accepted && result.record?.phase === "logout-pending") {
            logoutIntentPersisted.resolve(result.record);
          }
          return result;
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  }) as BrowserSessionCoordinator;

  return {
    coordinator: proxy,
    base,
    logoutIntentPersisted,
    setDeferBroadcast(value: boolean) {
      deferBroadcast = value;
    },
    flushBroadcasts,
  };
}

function createCookieBoundSessionServer(baseNowMs: number) {
  const families = new Map<string, MockServerFamily>();
  const logoutRequests: {
    familyId: string | undefined;
    cookieFamilyId: string | null;
    confirmed: boolean;
  }[] = [];
  const refreshRequests: {
    familyId: string | undefined;
    cookieFamilyId: string | null;
  }[] = [];
  const loginRequests: { username: string; issuedFamilyId: string }[] = [];
  let tokenCounter = 0;

  function registerFamily(
    familyId: string,
    username: string,
    permissions: readonly { function: string; action: string }[],
  ): { familyId: string; token: string; expiresAtMs: number } {
    const token = `tok-${++tokenCounter}-${familyId.slice(0, 8)}`;
    const expiresAtMs = baseNowMs + 3_600_000;
    families.set(familyId, {
      active: true,
      token,
      username,
      expiresAtMs,
      permissions,
    });
    return { familyId, token, expiresAtMs };
  }

  function findFamilyByToken(
    token: string,
  ): [string, MockServerFamily] | undefined {
    for (const entry of families.entries()) {
      if (entry[1].token === token) return entry;
    }
    return undefined;
  }

  function createBrowserContext(options: {
    initialCookieFamilyId?: string | null;
    confirmLogout?: () => boolean;
    onNetworkInFlight?: (kind: "login" | "logout") => Promise<void> | void;
  } = {}) {
    // Family-scoped cookie jar matching __Host-EymRefresh-<familyId>: new logins write their own
    // slot without overwriting an earlier family's cookie slot.
    const scopedCookies = new Set<string>(
      options.initialCookieFamilyId ? [options.initialCookieFamilyId] : [],
    );
    let latestCookieFamilyId: string | null =
      options.initialCookieFamilyId ?? null;

    const service: AccessService = {
      async login(credentials, requestOptions) {
        if (requestOptions?.signal?.aborted) {
          throw new AccessServiceError("cancelled");
        }
        await options.onNetworkInFlight?.("login");
        const familyId = `22220000-0000-4000-8000-${(++tokenCounter).toString(16).padStart(12, "0")}`;
        const reg = registerFamily(familyId, credentials.username, [
          { function: "CHILD", action: "VIEW" },
        ]);
        scopedCookies.add(reg.familyId);
        latestCookieFamilyId = reg.familyId;
        loginRequests.push({
          username: credentials.username,
          issuedFamilyId: reg.familyId,
        });
        return {
          tokenType: "Bearer",
          accessToken: reg.token,
          expiresIn: 60,
          family: { id: reg.familyId, expiresAtMs: reg.expiresAtMs },
        };
      },
      async refreshSession(targetFamilyId, requestOptions) {
        if (requestOptions?.signal?.aborted) {
          throw new AccessServiceError("cancelled");
        }
        const selectedFamilyId = targetFamilyId ?? latestCookieFamilyId;
        const hasCookie = selectedFamilyId
          ? scopedCookies.has(selectedFamilyId)
          : false;
        refreshRequests.push({
          familyId: targetFamilyId,
          cookieFamilyId: hasCookie ? selectedFamilyId : null,
        });
        if (!selectedFamilyId || !hasCookie) {
          throw new AccessServiceError("unauthenticated", 401);
        }
        const fam = families.get(selectedFamilyId);
        if (!fam || !fam.active) {
          throw new AccessServiceError("unauthenticated", 401);
        }
        fam.token = `tok-${++tokenCounter}-${selectedFamilyId.slice(0, 8)}`;
        return {
          tokenType: "Bearer",
          accessToken: fam.token,
          expiresIn: 60,
          family: { id: selectedFamilyId, expiresAtMs: fam.expiresAtMs },
        };
      },
      async logoutSession(targetFamilyId) {
        await options.onNetworkInFlight?.("logout");
        const allowConfirm = options.confirmLogout
          ? options.confirmLogout()
          : true;
        const hasCookie = targetFamilyId
          ? scopedCookies.has(targetFamilyId)
          : false;
        if (!allowConfirm) {
          logoutRequests.push({
            familyId: targetFamilyId,
            cookieFamilyId: hasCookie ? targetFamilyId! : null,
            confirmed: false,
          });
          return { kind: "unconfirmed" };
        }

        const fam = targetFamilyId ? families.get(targetFamilyId) : undefined;
        if (!fam || !fam.active) {
          if (targetFamilyId && hasCookie) {
            scopedCookies.delete(targetFamilyId);
          }
          logoutRequests.push({
            familyId: targetFamilyId,
            cookieFamilyId: hasCookie ? targetFamilyId! : null,
            confirmed: true,
          });
          return { kind: "confirmed" };
        }

        if (!targetFamilyId || !hasCookie) {
          logoutRequests.push({
            familyId: targetFamilyId,
            cookieFamilyId: null,
            confirmed: false,
          });
          return { kind: "unconfirmed" };
        }

        fam.active = false;
        scopedCookies.delete(targetFamilyId);
        if (latestCookieFamilyId === targetFamilyId) {
          latestCookieFamilyId = null;
        }
        logoutRequests.push({
          familyId: targetFamilyId,
          cookieFamilyId: targetFamilyId,
          confirmed: true,
        });
        return { kind: "confirmed" };
      },
      async getMe(token) {
        const entry = findFamilyByToken(token);
        if (!entry || !entry[1].active) {
          throw new AccessServiceError("unauthenticated", 401);
        }
        return {
          username: entry[1].username,
          isAdministrator: false,
          permissions: [...entry[1].permissions],
        };
      },
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    };

    return {
      service,
      getCookieFamilyId: () => latestCookieFamilyId,
      hasScopedCookie: (familyId: string) => scopedCookies.has(familyId),
    };
  }

  return {
    families,
    logoutRequests,
    refreshRequests,
    loginRequests,
    registerFamily,
    createBrowserContext,
  };
}

describe("CONV-05: Overlapping sign-in against peer targeted logout with deferred notification (AC-07–AC-08, TC-03–TC-05)", () => {
  it("preserves durable logout-pending when peer commits logout while sign-in is in flight and notification waits, finishes winning sign-out with old family rejected even under single-cookie replacement semantics, and keeps independent session valid", async () => {
    const clockMs = Date.UTC(2026, 11, 27, 13, 0, 0);
    const server = createCookieBoundSessionServer(clockMs);
    const independent = server.registerFamily(
      "99999999-aaaa-4bbb-8ccc-dddddddddddd",
      "independent-user",
      [{ function: "CHILD", action: "VIEW" }],
    );

    const {
      coordinator,
      base,
      logoutIntentPersisted,
      setDeferBroadcast,
      flushBroadcasts,
    } = createDeferredBroadcastCoordinator();

    let armed = false;
    let triggered = false;
    let confirmLogout = false;
    let peerSignOutPromise: Promise<void> | null = null;
    let triggerPeerSignOut: () => Promise<void> = () => Promise.resolve();

    const sharedOrigin = server.createBrowserContext({
      confirmLogout: () => confirmLogout,
      onNetworkInFlight: async () => {
        if (!armed || triggered) {
          return;
        }
        triggered = true;
        // Hold cross-tab BroadcastChannel delivery while peer commits durable logout-pending.
        setDeferBroadcast(true);
        peerSignOutPromise = triggerPeerSignOut();
        await logoutIntentPersisted.promise;
        // Deliver broadcast asynchronously after the in-flight response's microtask continuation.
        setTimeout(flushBroadcasts, 0);
      },
    });

    const peerSession = createWebAccessSession({
      service: sharedOrigin.service,
      coordinator,
      now: () => clockMs,
    });
    const signInSession = createWebAccessSession({
      service: sharedOrigin.service,
      coordinator,
      now: () => clockMs,
    });
    triggerPeerSignOut = () => peerSession.signOut();

    // Independent session in a separate browser context with its own cookie jar and coordinator.
    const independentContext = server.createBrowserContext({
      initialCookieFamilyId: independent.familyId,
    });
    const independentCoordinator = createInMemorySessionCoordinator();
    const independentSession = createWebAccessSession({
      service: independentContext.service,
      coordinator: independentCoordinator,
      now: () => clockMs,
    });
    await independentCoordinator.write({
      version: 1,
      phase: "restorable",
      generation: "indep-gen-conv05",
      family: {
        id: independent.familyId,
        expiresAtMs: independent.expiresAtMs,
      },
    });
    expect(await independentSession.restore()).toBe(true);

    // Tab 1 establishes the active renewable session family on the shared origin.
    const initialSignIn = await peerSession.signIn({
      username: "old-family-user",
      password: "Password!2026",
    });
    expect(initialSignIn.ok).toBe(true);
    const initialRecord = await base.read();
    expect(initialRecord?.phase).toBe("restorable");
    const oldFamilyId =
      initialRecord && "family" in initialRecord ? initialRecord.family.id : "";
    expect(oldFamilyId).toBeTruthy();
    const oldToken = server.families.get(oldFamilyId)!.token;
    expect(sharedOrigin.getCookieFamilyId()).toBe(oldFamilyId);

    // Tab 2 starts deliberate sign-in while still signed out; peer commits logout while sign-in is in flight.
    armed = true;
    const signInResult = await signInSession.signIn({
      username: "new-family-user",
      password: "Password!2026",
    });
    expect(peerSignOutPromise).not.toBeNull();
    await peerSignOutPromise;
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Winning peer logout must take precedence: overlapping sign-in must not supersede logout-pending or admit access.
    expect(signInResult.ok).toBe(false);
    expect(await signInSession.admit({ kind: "session" })).toBe(
      "unauthenticated",
    );
    await expect(
      signInSession.withToken((tok) => sharedOrigin.service.getMe(tok)),
    ).rejects.toThrow();

    // Durable journal must preserve logout-pending for the old family while confirmation is still pending.
    const durableAfterUnconfirmed = await base.read();
    expect(durableAfterUnconfirmed?.phase).toBe("logout-pending");
    expect(
      durableAfterUnconfirmed && "family" in durableAfterUnconfirmed
        ? durableAfterUnconfirmed.family.id
        : null,
    ).toBe(oldFamilyId);

    // Reload across pending logout must stay closed without dispatching refresh.
    const refreshesBeforeReload = server.refreshRequests.length;
    const reloadedUnconfirmed = createWebAccessSession({
      service: sharedOrigin.service,
      coordinator: base,
      now: () => clockMs,
    });
    expect(await reloadedUnconfirmed.restore()).toBe(false);
    expect(server.refreshRequests.length).toBe(refreshesBeforeReload);
    expect(reloadedUnconfirmed.state().status).toBe("logout_pending");
    expect(await reloadedUnconfirmed.admit({ kind: "session" })).toBe(
      "unauthenticated",
    );

    // Winning sign-out must actually finish on retry with valid prior-close targeting and old family rejected
    // (fails if an attempted login replaced the single browser cookie before the old family was closed).
    confirmLogout = true;
    await reloadedUnconfirmed.retryLogout();

    expect(
      server.logoutRequests.some(
        (req) => req.familyId === oldFamilyId && req.confirmed,
      ),
    ).toBe(true);
    expect(server.families.get(oldFamilyId)?.active).toBe(false);
    expect((await base.read())?.phase).toBe("closed");

    // Server must reject both the old access token and old family refresh.
    await expect(sharedOrigin.service.getMe(oldToken)).rejects.toThrow();
    await expect(
      sharedOrigin.service.refreshSession!(oldFamilyId),
    ).rejects.toThrow();

    // Reload after confirmed logout cannot restore any superseded session.
    const reloadedAfterConfirm = createWebAccessSession({
      service: sharedOrigin.service,
      coordinator: base,
      now: () => clockMs,
    });
    expect(await reloadedAfterConfirm.restore()).toBe(false);
    expect(await reloadedAfterConfirm.admit({ kind: "session" })).toBe(
      "unauthenticated",
    );

    // Independent browser context on another device stays valid and active.
    expect(server.families.get(independent.familyId)?.active).toBe(true);
    expect(
      await independentSession.admit({
        kind: "permission",
        permission: "CHILD:VIEW",
      }),
    ).toBe("allowed");
    const independentMe = await independentSession.withToken((tok) =>
      independentContext.service.getMe(tok),
    );
    expect(independentMe.username).toBe("independent-user");

    peerSession.dispose?.();
    signInSession.dispose?.();
    reloadedUnconfirmed.dispose?.();
    reloadedAfterConfirm.dispose?.();
    independentSession.dispose?.();
  });

  it("preserves deferred-notification CONV-05 close precedence on the prepared attempt path with both prior family and overlapping attempt independently settled", async () => {
    const clockMs = Date.UTC(2026, 11, 27, 13, 30, 0);
    const oldFamilyId = "10101010-aaaa-4bbb-8ccc-101010101010";
    const newFamilyId = "20202020-aaaa-4bbb-8ccc-202020202020";
    const attempt1 = "30303030-aaaa-4bbb-8ccc-303030303030";
    const attempt2 = "40404040-aaaa-4bbb-8ccc-404040404040";
    const expiresAt = "2027-01-03T13:30:00Z";

    const {
      coordinator,
      base,
      logoutIntentPersisted,
      setDeferBroadcast,
      flushBroadcasts,
    } = createDeferredBroadcastCoordinator();

    let loginCount = 0;
    let armed = false;
    let triggered = false;
    let confirmOldFamily = false;
    let confirmAttempt = false;
    let peerSignOutPromise: Promise<void> | null = null;
    let triggerPeerSignOut: () => Promise<void> = () => Promise.resolve();
    const confirmedClosures: string[] = [];

    const { recorded } = installFetchRecorder(async (req) => {
      if (req.url.endsWith("/api/access/session/login-attempt")) {
        const id = loginCount === 0 ? attempt1 : attempt2;
        return new Response(null, {
          status: 201,
          headers: { "Cache-Control": "no-store", "Eym-Login-Attempt-Id": id },
        });
      }
      if (req.url.endsWith("/api/access/session/login")) {
        loginCount += 1;
        if (loginCount === 1) {
          if (req.headers["eym-login-attempt-id"] !== attempt1) {
            return new Response(
              JSON.stringify({ status: 400, code: "validation_failed" }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
        } else {
          // Overlapping replacement login MUST carry both exact prepared attempt ID and pinned prior family ID.
          if (
            req.headers["eym-login-attempt-id"] !== attempt2 ||
            req.headers["eym-session-id"] !== oldFamilyId
          ) {
            return new Response(
              JSON.stringify({ status: 400, code: "validation_failed" }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          if (armed && !triggered) {
            triggered = true;
            setDeferBroadcast(true);
            peerSignOutPromise = triggerPeerSignOut();
            await logoutIntentPersisted.promise;
            setTimeout(flushBroadcasts, 0);
          }
        }
        const famId = loginCount === 1 ? oldFamilyId : newFamilyId;
        return new Response(
          JSON.stringify({
            tokenType: "Bearer",
            accessToken: `prepared-tok-${loginCount}`,
            expiresIn: 60,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
              "Eym-Session-Id": famId,
              "Eym-Session-Expires-At": expiresAt,
            },
          },
        );
      }
      if (req.url.endsWith("/api/access/me")) {
        return new Response(
          JSON.stringify({
            username: "prepared-user",
            isAdministrator: false,
            permissions: [{ function: "CHILD", action: "VIEW" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (req.url.endsWith("/api/access/session/logout")) {
        if (!confirmOldFamily) {
          return new Response(
            JSON.stringify({ status: 409, code: "logout_unconfirmed" }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          );
        }
        const id = req.headers["eym-session-id"] ?? "";
        confirmedClosures.push(`family:${id}`);
        return new Response(null, {
          status: 204,
          headers: { "Eym-Session-Id": id },
        });
      }
      if (req.url.endsWith("/api/access/session/login-attempt/close")) {
        const id = req.headers["eym-login-attempt-id"] ?? "";
        if (!confirmAttempt || id !== attempt2) {
          return new Response(
            JSON.stringify({ status: 409, code: "logout_unconfirmed" }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          );
        }
        confirmedClosures.push(`attempt:${id}`);
        return new Response(null, {
          status: 204,
          headers: { "Eym-Login-Attempt-Id": id },
        });
      }
      return new Response(null, { status: 404 });
    });

    const service = createAccessService();
    const peerSession = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });
    const signInSession = createWebAccessSession({
      service,
      coordinator,
      now: () => clockMs,
    });
    triggerPeerSignOut = () => peerSession.signOut();

    expect(
      (await peerSession.signIn({ username: "old-user", password: "Password!2026" }))
        .ok,
    ).toBe(true);

    armed = true;
    const signInResult = await signInSession.signIn({
      username: "new-user",
      password: "Password!2026",
    });
    expect(peerSignOutPromise).not.toBeNull();
    await peerSignOutPromise;
    await new Promise((r) => setTimeout(r, 0));

    expect(signInResult.ok).toBe(false);
    expect(await signInSession.admit({ kind: "session" })).toBe("unauthenticated");
    expect((await base.read())?.phase).toBe("logout-pending");

    // Confirming ONLY old family must keep logout_pending until overlapping attempt also confirms.
    confirmOldFamily = true;
    const reloaded = createWebAccessSession({
      service,
      coordinator: base,
      now: () => clockMs,
    });
    await reloaded.retryLogout();
    expect(confirmedClosures).toContain(`family:${oldFamilyId}`);
    expect(reloaded.state().status).toBe("logout_pending");

    // Confirming overlapping attempt settles both targets cleanly.
    confirmAttempt = true;
    await reloaded.retryLogout();
    expect(confirmedClosures).toContain(`attempt:${attempt2}`);
    expect(reloaded.state().status).toBe("signed_out");
    const overlappingLoginReq = recorded
      .filter((r) => r.url.endsWith("/api/access/session/login"))
      .at(1);
    expect(overlappingLoginReq?.headers["eym-login-attempt-id"]).toBe(attempt2);
    expect(overlappingLoginReq?.headers["eym-session-id"]).toBe(oldFamilyId);
    expect(
      recorded.some(
        (r) =>
          r.url.endsWith("/api/access/session/login-attempt/close") &&
          r.headers["eym-login-attempt-id"] === attempt2,
      ),
    ).toBe(true);

    peerSession.dispose?.();
    signInSession.dispose?.();
    reloaded.dispose?.();
  });
});
