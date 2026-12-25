import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type {
  AccessErrorKind,
  AccessMe,
  AccessRequirement,
} from "./accessTypes";
import { toPermissionKey } from "./permissions";

export type SessionStatus =
  "signed_out" | "signing_in" | "verifying" | "verified" | "access_unavailable";

export interface PublicSessionState {
  readonly status: SessionStatus;
  readonly generation: number;
  readonly accessRevision: number;
  readonly username: string | null;
  readonly isAdministrator: boolean;
  readonly permissions: ReadonlySet<string>;
  readonly unresolvedRoleIds: ReadonlySet<string>;
  readonly errorMessage: string | null;
  readonly hasPermission?: (key: string) => boolean;
}

export type SignInResult =
  { ok: true } | { ok: false; kind: AccessErrorKind; message: string };

export type AdmissionResult =
  "allowed" | "unauthenticated" | "forbidden" | "unavailable";

export interface WebAccessSession {
  state(): PublicSessionState;
  subscribe(listener: () => void): () => void;
  signIn(credentials: {
    username: string;
    password: string;
  }): Promise<SignInResult>;
  admit(
    requirement: AccessRequirement,
    signal?: AbortSignal,
  ): Promise<AdmissionResult>;
  retryAccess(): Promise<void>;
  refreshAccess(signal?: AbortSignal): Promise<boolean>;
  handleApiError(error: unknown): Promise<void>;
  markRoleWriteUnresolved(roleId: string): void;
  isRoleLocked(roleId: string): boolean;
  signOut(): void;
  hasPermission(key: string): boolean;
  withToken<T>(
    fn: (token: string, signal: AbortSignal) => Promise<T>,
  ): Promise<T>;
}

export interface CreateWebAccessSessionOptions {
  service?: AccessService;
  now?: () => number;
  initialVerified?: AccessMe;
}

export function createWebAccessSession(
  options: CreateWebAccessSessionOptions = {},
): WebAccessSession {
  const service = options.service ?? defaultAccessService;
  const now = options.now ?? (() => Date.now());

  let token: string | null = options.initialVerified
    ? "test-session-token"
    : null;
  let deadlineMs: number | null = options.initialVerified
    ? Number.POSITIVE_INFINITY
    : null;
  const isInjectedTestSession = Boolean(options.initialVerified);
  let generation = options.initialVerified ? 1 : 0;
  let attemptId = 0;
  let accessRevision = options.initialVerified ? 1 : 0;
  let status: SessionStatus = options.initialVerified
    ? "verified"
    : "signed_out";
  let username: string | null = options.initialVerified?.username ?? null;
  let isAdministrator = options.initialVerified?.isAdministrator ?? false;
  let permissions: ReadonlySet<string> = new Set(
    (options.initialVerified?.permissions ?? []).map(toPermissionKey),
  );
  let unresolvedRoleIds: ReadonlySet<string> = new Set();
  let errorMessage: string | null = null;

  let sessionAbort = new AbortController();
  let inFlightRefresh: Promise<boolean> | null = null;
  let expiryTimer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  function buildSnapshot(): PublicSessionState {
    const permSet = permissions;
    return {
      status,
      generation,
      accessRevision,
      username,
      isAdministrator,
      permissions: permSet,
      unresolvedRoleIds,
      errorMessage,
      hasPermission: (key: string) => permSet.has(key),
    };
  }

  let snapshot: PublicSessionState = buildSnapshot();

  function emit() {
    snapshot = buildSnapshot();
    for (const listener of listeners) {
      listener();
    }
  }

  function clearExpiryTimer() {
    if (expiryTimer !== null) {
      clearTimeout(expiryTimer);
      expiryTimer = null;
    }
  }

  function scheduleExpiryTimer() {
    clearExpiryTimer();
    if (deadlineMs === null || !Number.isFinite(deadlineMs)) {
      return;
    }
    const remaining = Math.max(0, deadlineMs - now());
    if (remaining === 0) {
      signOut();
      return;
    }
    expiryTimer = setTimeout(
      () => {
        if (isExpired()) {
          signOut();
        }
      },
      Math.min(remaining, 2_147_483_647),
    );
  }

  function isExpired(): boolean {
    if (token === null || deadlineMs === null) {
      return true;
    }
    return now() >= deadlineMs;
  }

  function applyVerified(me: AccessMe) {
    status = "verified";
    username = me.username;
    isAdministrator = me.isAdministrator;
    permissions = new Set(me.permissions.map(toPermissionKey));
    accessRevision += 1;
    errorMessage = null;
    emit();
  }

  function signOut() {
    generation += 1;
    attemptId += 1;
    clearExpiryTimer();
    sessionAbort.abort();
    sessionAbort = new AbortController();
    inFlightRefresh = null;
    token = null;
    deadlineMs = null;
    status = "signed_out";
    username = null;
    isAdministrator = false;
    permissions = new Set();
    unresolvedRoleIds = new Set();
    errorMessage = null;
    emit();
  }

  async function fetchMeForGeneration(
    expectedGeneration: number,
    activeToken: string,
    signal?: AbortSignal,
  ): Promise<boolean> {
    const combinedSignal = signal
      ? AbortSignal.any([sessionAbort.signal, signal])
      : sessionAbort.signal;

    try {
      const me = await service.getMe(activeToken, { signal: combinedSignal });
      if (generation !== expectedGeneration || isExpired()) {
        return false;
      }
      applyVerified(me);
      return true;
    } catch (error) {
      if (generation !== expectedGeneration) {
        return false;
      }
      if (error instanceof AccessServiceError && error.kind === "cancelled") {
        return false;
      }
      if (
        error instanceof AccessServiceError &&
        error.kind === "unauthenticated"
      ) {
        signOut();
        return false;
      }
      status = "access_unavailable";
      errorMessage =
        error instanceof AccessServiceError
          ? error.message
          : "Không thể xác minh quyền truy cập. Vui lòng thử lại.";
      emit();
      return false;
    }
  }

  async function refreshAccess(signal?: AbortSignal): Promise<boolean> {
    if (isExpired() || token === null) {
      if (status !== "signed_out") {
        signOut();
      }
      return false;
    }

    if (inFlightRefresh) {
      return inFlightRefresh;
    }

    const expectedGeneration = generation;
    const activeToken = token;
    const run = fetchMeForGeneration(
      expectedGeneration,
      activeToken,
      signal,
    ).finally(() => {
      if (inFlightRefresh === run) {
        inFlightRefresh = null;
      }
    });
    inFlightRefresh = run;
    return run;
  }

  function evaluateRequirement(
    requirement: AccessRequirement,
  ): AdmissionResult {
    if (status === "access_unavailable") {
      return "unavailable";
    }
    if (status !== "verified") {
      return "unauthenticated";
    }
    if (requirement.kind === "session") {
      return "allowed";
    }
    if (requirement.kind === "administrator") {
      return isAdministrator ? "allowed" : "forbidden";
    }
    return permissions.has(requirement.permission) ? "allowed" : "forbidden";
  }

  return {
    state() {
      return snapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async signIn(credentials) {
      if (status === "signing_in" || status === "verifying") {
        return {
          ok: false,
          kind: "cancelled",
          message: "Đang xử lý đăng nhập.",
        };
      }

      attemptId += 1;
      const expectedGeneration = generation;
      const expectedAttempt = attemptId;
      sessionAbort.abort();
      sessionAbort = new AbortController();
      inFlightRefresh = null;
      unresolvedRoleIds = new Set();
      errorMessage = null;
      status = "signing_in";
      emit();

      const startedAt = now();
      try {
        const loginResult = await service.login(credentials, {
          signal: sessionAbort.signal,
        });
        if (
          generation !== expectedGeneration ||
          attemptId !== expectedAttempt
        ) {
          return {
            ok: false,
            kind: "cancelled",
            message: "Phiên đăng nhập đã kết thúc.",
          };
        }

        const marginMs = Math.min(
          5_000,
          Math.floor(loginResult.expiresIn * 1000 * 0.05),
        );
        token = loginResult.accessToken;
        deadlineMs = startedAt + loginResult.expiresIn * 1000 - marginMs;
        status = "verifying";
        scheduleExpiryTimer();
        emit();

        const verified = await fetchMeForGeneration(
          expectedGeneration,
          loginResult.accessToken,
        );
        if (
          generation !== expectedGeneration ||
          attemptId !== expectedAttempt
        ) {
          return {
            ok: false,
            kind: "cancelled",
            message: "Phiên đăng nhập đã kết thúc.",
          };
        }
        if (verified) {
          return { ok: true };
        }
        return {
          ok: false,
          kind: "unavailable",
          message:
            errorMessage ??
            "Không thể xác minh quyền truy cập. Vui lòng thử lại.",
        };
      } catch (error) {
        if (
          generation !== expectedGeneration ||
          attemptId !== expectedAttempt
        ) {
          return {
            ok: false,
            kind: "cancelled",
            message: "Phiên đăng nhập đã kết thúc.",
          };
        }
        const accessError =
          error instanceof AccessServiceError
            ? error
            : new AccessServiceError("unavailable");
        token = null;
        deadlineMs = null;
        clearExpiryTimer();
        status = "signed_out";
        errorMessage = accessError.message;
        emit();
        return {
          ok: false,
          kind: accessError.kind,
          message: accessError.message,
        };
      }
    },
    async admit(requirement, signal) {
      if (isExpired() || token === null) {
        if (status !== "signed_out") {
          signOut();
        }
        return "unauthenticated";
      }
      if (status === "access_unavailable") {
        return "unavailable";
      }
      if (isInjectedTestSession && !options.service) {
        return evaluateRequirement(requirement);
      }
      const ok = await refreshAccess(signal);
      if (!ok) {
        if ((status as SessionStatus) === "access_unavailable") {
          return "unavailable";
        }
        return "unauthenticated";
      }
      return evaluateRequirement(requirement);
    },
    async retryAccess() {
      if (isExpired() || token === null) {
        signOut();
        return;
      }
      status = "verifying";
      errorMessage = null;
      emit();
      await refreshAccess();
    },
    refreshAccess,
    async handleApiError(error) {
      if (!(error instanceof AccessServiceError)) {
        return;
      }
      if (error.kind === "unauthenticated") {
        signOut();
        return;
      }
      if (error.kind === "forbidden") {
        await refreshAccess();
      }
    },
    markRoleWriteUnresolved(roleId) {
      if (unresolvedRoleIds.has(roleId)) {
        return;
      }
      unresolvedRoleIds = new Set([...unresolvedRoleIds, roleId]);
      emit();
    },
    isRoleLocked(roleId) {
      return unresolvedRoleIds.has(roleId);
    },
    signOut,
    hasPermission(key) {
      return permissions.has(key);
    },
    async withToken(fn) {
      if (isExpired() || token === null) {
        signOut();
        throw new AccessServiceError("unauthenticated", 401);
      }
      const expectedGeneration = generation;
      const activeToken = token;
      try {
        const result = await fn(activeToken, sessionAbort.signal);
        if (generation !== expectedGeneration || isExpired()) {
          throw new AccessServiceError("cancelled");
        }
        return result;
      } catch (error) {
        if (generation !== expectedGeneration) {
          throw new AccessServiceError("cancelled");
        }
        if (
          error instanceof AccessServiceError &&
          (error.kind === "unauthenticated" || error.kind === "forbidden")
        ) {
          await this.handleApiError(error);
        }
        throw error;
      }
    },
  };
}
