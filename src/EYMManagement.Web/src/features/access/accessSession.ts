import { HttpError } from "@/services/http";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type {
  AccessErrorKind,
  AccessLoginResult,
  AccessMe,
  FamilyRef,
} from "./accessTypes";
import {
  createDefaultSessionCoordinator,
  createGenerationId,
  type BrowserSessionCoordinator,
  type OriginSession,
} from "./browserSessionCoordinator";
import {
  meetsAccessRequirement,
  toPermissionKey,
  type AccessRequirement,
} from "./permissions";

export type SessionStatus =
  | "signed_out"
  | "signing_in"
  | "verifying"
  | "verified"
  | "access_unavailable"
  | "logout_pending"
  | "coordination_unavailable";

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
  | { ok: true }
  | { ok: false; kind: AccessErrorKind; message: string };

export type AdmissionResult =
  | "allowed"
  | "unauthenticated"
  | "forbidden"
  | "unavailable";

export interface WebAccessSession {
  state(): PublicSessionState;
  subscribe(listener: () => void): () => void;
  restore(): Promise<boolean>;
  syncFromCoordinator(): Promise<void>;
  signIn(credentials: {
    username: string;
    password: string;
  }): Promise<SignInResult>;
  admit(
    requirement: AccessRequirement,
    signal?: AbortSignal,
  ): Promise<AdmissionResult>;
  retryAccess(): Promise<void>;
  retryLogout(): Promise<void>;
  refreshAccess(signal?: AbortSignal): Promise<boolean>;
  reverifyAfterAccessWrite?(expectedGeneration: number): Promise<boolean>;
  handleApiError(error: unknown): Promise<void>;
  markRoleWriteUnresolved(roleId: string): void;
  isRoleLocked(roleId: string): boolean;
  signOut(expectedGeneration?: number): Promise<void>;
  hasPermission(key: string): boolean;
  withToken<T>(
    fn: (token: string, signal: AbortSignal) => Promise<T>,
  ): Promise<T>;
  dispose?(): void;
}

export interface CreateWebAccessSessionOptions {
  service?: AccessService;
  now?: () => number;
  initialVerified?: AccessMe;
  coordinator?: BrowserSessionCoordinator;
  autoRestore?: boolean;
}

const LOGOUT_PENDING_MESSAGE =
  "Chưa thể xác nhận kết thúc phiên trên máy chủ. Vui lòng thử lại để hoàn tất đăng xuất.";
const COORDINATION_UNAVAILABLE_MESSAGE =
  "Trình duyệt không hỗ trợ cơ chế khóa phiên an toàn (Web Locks / IndexedDB). Vui lòng kiểm tra cài đặt trình duyệt hoặc thử lại.";

function formatCoordinationError(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return COORDINATION_UNAVAILABLE_MESSAGE;
}

export function createWebAccessSession(
  options: CreateWebAccessSessionOptions = {},
): WebAccessSession {
  const service = options.service ?? defaultAccessService;
  const now = options.now ?? (() => Date.now());
  const coordinator =
    options.coordinator ?? createDefaultSessionCoordinator();

  let token: string | null = options.initialVerified
    ? "test-session-token"
    : null;
  let deadlineMs: number | null = options.initialVerified
    ? Number.POSITIVE_INFINITY
    : null;
  let activeFamily: FamilyRef | null = null;
  let originGeneration: string | null = null;
  interface ProvisionalReplacement {
    readonly accessToken: string;
    readonly expiresIn: number;
    readonly family: FamilyRef;
    readonly attachedGen: string;
    readonly preparedAttemptId: string;
    readonly startedAt: number;
    readonly accessDeadlineMs: number;
  }
  let provisionalReplacement: ProvisionalReplacement | null = null;
  const isInjectedTestSession = Boolean(options.initialVerified);
  let generation = options.initialVerified ? 1 : 0;
  let attemptId = 0;
  let accessRevision = options.initialVerified ? 1 : 0;
  let status: SessionStatus = options.initialVerified
    ? "verified"
    : options.autoRestore
      ? "verifying"
      : "signed_out";
  let username: string | null = options.initialVerified?.username ?? null;
  let isAdministrator = options.initialVerified?.isAdministrator ?? false;
  let permissions: ReadonlySet<string> = new Set(
    (options.initialVerified?.permissions ?? []).map(toPermissionKey),
  );
  let unresolvedRoleIds: ReadonlySet<string> = new Set();
  let errorMessage: string | null = null;

  let sessionAbort = new AbortController();
  let signInAbort = new AbortController();
  let inFlightRefresh: Promise<boolean> | null = null;
  let accessReadFence = new AbortController();
  let inFlightRenewal: Promise<boolean> | null = null;
  let inFlightRestore: Promise<boolean> | null = null;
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

  function isFamilyExpired(family: FamilyRef | null): boolean {
    if (!family) return false;
    return now() >= family.expiresAtMs;
  }

  function isExpired(): boolean {
    if (token === null || deadlineMs === null) {
      return true;
    }
    if (isFamilyExpired(activeFamily)) {
      return true;
    }
    return now() >= deadlineMs;
  }

  function clearLocalState(
    nextStatus: "signed_out" | "logout_pending" | "coordination_unavailable",
    nextErrorMessage: string | null = null,
  ) {
    generation += 1;
    attemptId += 1;
    clearExpiryTimer();
    sessionAbort.abort();
    sessionAbort = new AbortController();
    accessReadFence.abort();
    accessReadFence = new AbortController();
    inFlightRefresh = null;
    inFlightRenewal = null;
    token = null;
    deadlineMs = null;
    activeFamily = null;
    originGeneration = null;
    provisionalReplacement = null;
    status = nextStatus;
    username = null;
    isAdministrator = false;
    permissions = new Set();
    unresolvedRoleIds = new Set();
    errorMessage = nextErrorMessage;
    emit();
  }

  function computeDeadlines(
    startedAt: number,
    expiresInSeconds: number,
    family: FamilyRef | null,
  ): { accessDeadlineMs: number; renewDelayMs: number | null } {
    const ttlMs = expiresInSeconds * 1000;
    const marginMs = Math.min(5_000, Math.floor(ttlMs * 0.05));
    const rawDeadline = startedAt + ttlMs - marginMs;
    const accessDeadlineMs = family
      ? Math.min(rawDeadline, family.expiresAtMs)
      : rawDeadline;

    if (!family || !service.refreshSession) {
      return { accessDeadlineMs, renewDelayMs: null };
    }

    const remainingToAccess = Math.max(0, accessDeadlineMs - now());
    const remainingToFamily = Math.max(0, family.expiresAtMs - now());
    if (remainingToFamily <= 0) {
      return { accessDeadlineMs, renewDelayMs: 0 };
    }

    const leadMs =
      ttlMs <= 10_000
        ? Math.floor(ttlMs * 0.5)
        : Math.min(60_000, Math.floor(ttlMs * 0.2));
    const renewDelayMs = Math.max(
      250,
      Math.min(remainingToAccess - leadMs, remainingToFamily),
    );
    return { accessDeadlineMs, renewDelayMs };
  }

  function scheduleTimers(startedAt: number, expiresInSeconds: number) {
    clearExpiryTimer();
    if (deadlineMs === null || !Number.isFinite(deadlineMs)) {
      return;
    }
    const { renewDelayMs } = computeDeadlines(
      startedAt,
      expiresInSeconds,
      activeFamily,
    );

    if (renewDelayMs !== null && activeFamily && service.refreshSession) {
      if (renewDelayMs <= 0) {
        void renewSession();
        return;
      }
      expiryTimer = setTimeout(
        () => {
          void renewSession();
        },
        Math.min(renewDelayMs, 2_147_483_647),
      );
      return;
    }

    const remaining = Math.max(0, deadlineMs - now());
    if (remaining === 0) {
      clearLocalState("signed_out");
      return;
    }
    expiryTimer = setTimeout(
      () => {
        if (isExpired()) {
          clearLocalState("signed_out");
        }
      },
      Math.min(remaining, 2_147_483_647),
    );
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

  async function applyDurableRecordLocally(
    record: OriginSession | null,
  ): Promise<void> {
    if (!record) return;
    if (record.phase === "logout-pending") {
      if (status !== "logout_pending" || token !== null || provisionalReplacement !== null) {
        clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
      }
      return;
    }
    if (provisionalReplacement !== null) {
      const stillTracked =
        record.generation === provisionalReplacement.attachedGen &&
        (record.pendingAttempts ?? []).includes(
          provisionalReplacement.preparedAttemptId,
        );
      if (!stillTracked) {
        clearLocalState("signed_out");
      }
      return;
    }
    if (record.phase === "closed") {
      if (status === "signing_in" && token === null) {
        return;
      }
      if (status !== "signed_out" || token !== null) {
        clearLocalState("signed_out");
      }
      return;
    }
    if (record.phase === "sign-in-required") {
      if (
        originGeneration === record.generation ||
        status === "verified" ||
        status === "verifying"
      ) {
        clearLocalState("signed_out");
      }
      return;
    }
    if (record.phase === "restorable") {
      if (
        originGeneration !== null &&
        originGeneration !== record.generation &&
        token !== null
      ) {
        // A newer generation started in another tab; discard our old local access.
        clearLocalState("signed_out");
      }
    }
  }

  async function syncFromCoordinator(): Promise<void> {
    if (!coordinator.isAvailable) {
      if (status !== "coordination_unavailable") {
        clearLocalState(
          "coordination_unavailable",
          COORDINATION_UNAVAILABLE_MESSAGE,
        );
      }
      return;
    }
    try {
      const record = await coordinator.read();
      await applyDurableRecordLocally(record);
    } catch (error) {
      if (status !== "coordination_unavailable") {
        clearLocalState(
          "coordination_unavailable",
          formatCoordinationError(error),
        );
      }
    }
  }

  const unsubscribeCoordinator = coordinator.subscribe(() => {
    void syncFromCoordinator();
  });

  if (!options.initialVerified && !options.autoRestore && coordinator.isAvailable) {
    void syncFromCoordinator();
  }

  async function verifyGenerationUnblocked(
    expectedOriginGen: string | null,
  ): Promise<boolean> {
    if (!expectedOriginGen || !coordinator.isAvailable) {
      return true;
    }
    const expectedGeneration = generation;
    try {
      const record = await coordinator.read();
      if (generation !== expectedGeneration) return false;
      if (!record) return false;
      if (record.phase === "logout-pending") {
        clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
        return false;
      }
      if (record.phase === "closed" || record.phase === "sign-in-required") {
        clearLocalState("signed_out");
        return false;
      }
      if (record.generation !== expectedOriginGen) {
        clearLocalState("signed_out");
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  async function fetchMeForGeneration(
    expectedGeneration: number,
    expectedOriginGen: string | null,
    activeToken: string,
    signal?: AbortSignal,
  ): Promise<boolean> {
    const signals = [sessionAbort.signal, accessReadFence.signal];
    if (signal) signals.push(signal);
    const combinedSignal = AbortSignal.any(signals);

    try {
      const me = await service.getMe(activeToken, { signal: combinedSignal });
      if (generation !== expectedGeneration || combinedSignal.aborted || isExpired()) {
        return false;
      }
      const unblocked = await verifyGenerationUnblocked(expectedOriginGen);
      if (!unblocked || generation !== expectedGeneration || combinedSignal.aborted || isExpired()) {
        return false;
      }
      applyVerified(me);
      return true;
    } catch (error) {
      if (generation !== expectedGeneration || combinedSignal.aborted) {
        return false;
      }
      if (error instanceof AccessServiceError && error.kind === "cancelled") {
        return false;
      }
      if (
        error instanceof AccessServiceError &&
        error.kind === "unauthenticated"
      ) {
        if (activeFamily && service.refreshSession) {
          const renewed = await renewSession();
          if (renewed && token !== null && generation === expectedGeneration && !combinedSignal.aborted) {
            return fetchMeForGeneration(
              generation,
              originGeneration,
              token,
              signal,
            );
          }
          return false;
        }
        clearLocalState("signed_out");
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

  async function renewSession(): Promise<boolean> {
    if (!service.refreshSession) {
      clearLocalState("signed_out");
      return false;
    }
    if (!coordinator.isAvailable) {
      clearLocalState(
        "coordination_unavailable",
        COORDINATION_UNAVAILABLE_MESSAGE,
      );
      return false;
    }
    if (inFlightRenewal) {
      return inFlightRenewal;
    }

    const expectedGeneration = generation;
    const expectedOriginGen = originGeneration;
    const renewalSignal = sessionAbort.signal;
    const run = (async (): Promise<boolean> => {
      try {
        return await coordinator.withNetworkLock(async () => {
          const record = await coordinator.read();
          if (generation !== expectedGeneration) {
            return false;
          }
          if (!record) {
            clearLocalState("signed_out");
            return false;
          }
          if (record.phase === "logout-pending") {
            clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
            return false;
          }
          if (record.phase === "closed" || record.phase === "sign-in-required") {
            clearLocalState("signed_out");
            return false;
          }
          if (
            expectedOriginGen !== null &&
            record.generation !== expectedOriginGen
          ) {
            clearLocalState("signed_out");
            return false;
          }
          if (record.phase === "opening" || record.phase === "renewing") {
            const tx = await coordinator.transition(
              record.generation,
              [record.phase],
              {
                version: 1,
                phase: "sign-in-required",
                generation: record.generation,
                ...(record.phase === "renewing"
                  ? { previousFamily: record.family }
                  : {}),
              },
            );
            if (generation !== expectedGeneration) {
              return false;
            }
            if (!tx.committed && tx.record?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              return false;
            }
            clearLocalState("signed_out");
            return false;
          }
          // phase === "restorable"
          if (isFamilyExpired(record.family)) {
            const tx = await coordinator.transition(
              record.generation,
              ["restorable"],
              {
                version: 1,
                phase: "closed",
                generation: record.generation,
              },
            );
            if (generation !== expectedGeneration) {
              return false;
            }
            if (!tx.committed && tx.record?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              return false;
            }
            clearLocalState("signed_out");
            return false;
          }

          const startTx = await coordinator.transition(
            record.generation,
            ["restorable"],
            {
              version: 1,
              phase: "renewing",
              generation: record.generation,
              family: record.family,
            },
          );
          if (generation !== expectedGeneration) {
            return false;
          }
          if (!startTx.committed) {
            if (startTx.record?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
            } else {
              clearLocalState("signed_out");
            }
            return false;
          }

          const startedAt = now();
          try {
            const grant = await service.refreshSession!(record.family.id, {
              signal: renewalSignal,
            });
            if (generation !== expectedGeneration) {
              await coordinator
                .transition(record.generation, ["renewing"], {
                  version: 1,
                  phase: "sign-in-required",
                  generation: record.generation,
                  previousFamily: record.family,
                })
                .catch(() => null);
              return false;
            }

            const nextFamily = grant.family ?? record.family;
            if (isFamilyExpired(nextFamily)) {
              const closeTx = await coordinator.transition(
                record.generation,
                ["renewing"],
                {
                  version: 1,
                  phase: "closed",
                  generation: record.generation,
                },
              );
              if (generation !== expectedGeneration) {
                return false;
              }
              if (!closeTx.committed && closeTx.record?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                return false;
              }
              clearLocalState("signed_out");
              return false;
            }

            const publishTx = await coordinator.transition(
              record.generation,
              ["renewing"],
              {
                version: 1,
                phase: "restorable",
                generation: record.generation,
                family: nextFamily,
              },
            );
            if (generation !== expectedGeneration) {
              return false;
            }
            if (!publishTx.committed) {
              if (publishTx.record?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              } else {
                clearLocalState("signed_out");
              }
              return false;
            }

            activeFamily = nextFamily;
            originGeneration = record.generation;
            token = grant.accessToken;
            deadlineMs = computeDeadlines(
              startedAt,
              grant.expiresIn,
              nextFamily,
            ).accessDeadlineMs;
            scheduleTimers(startedAt, grant.expiresIn);
            return true;
          } catch (error) {
            const nextFailureRecord: OriginSession =
              error instanceof AccessServiceError &&
              (error.kind === "unauthenticated" || error.kind === "forbidden")
                ? {
                    version: 1,
                    phase: "closed",
                    generation: record.generation,
                  }
                : {
                    version: 1,
                    phase: "sign-in-required",
                    generation: record.generation,
                    previousFamily: record.family,
                  };
            const failTx = await coordinator
              .transition(record.generation, ["renewing"], nextFailureRecord)
              .catch(() => null);
            if (generation !== expectedGeneration) {
              return false;
            }
            if (failTx && !failTx.committed && failTx.record?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              return false;
            }
            if (
              error instanceof AccessServiceError &&
              error.kind === "cancelled"
            ) {
              return false;
            }
            clearLocalState("signed_out");
            return false;
          }
        });
      } catch (error) {
        if (generation !== expectedGeneration) {
          return false;
        }
        clearLocalState(
          "coordination_unavailable",
          formatCoordinationError(error),
        );
        return false;
      }
    })().finally(() => {
      if (inFlightRenewal === run) {
        inFlightRenewal = null;
      }
    });

    inFlightRenewal = run;
    return run;
  }

  async function restore(): Promise<boolean> {
    if (status === "logout_pending" || status === "signing_in") {
      return false;
    }
    if (!coordinator.isAvailable) {
      clearLocalState(
        "coordination_unavailable",
        COORDINATION_UNAVAILABLE_MESSAGE,
      );
      return false;
    }
    if (!service.refreshSession) {
      if (status !== "verified") {
        clearLocalState("signed_out");
      }
      return status === "verified";
    }
    if (inFlightRestore) {
      return inFlightRestore;
    }

    const expectedGeneration = generation;
    const restoreSignal = sessionAbort.signal;
    const run = (async (): Promise<boolean> => {
      let restoredToken: string | null = null;
      let restoredOriginGen: string | null = null;

      try {
        await coordinator.withNetworkLock(async () => {
          const record = await coordinator.read();
          if (generation !== expectedGeneration) {
            return;
          }
          if (record?.phase === "logout-pending") {
            clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
            return;
          }
          if (record?.phase === "closed") {
            clearLocalState("signed_out");
            return;
          }
          if (record?.phase === "sign-in-required") {
            clearLocalState("signed_out");
            return;
          }
          if (record?.phase === "opening" || record?.phase === "renewing") {
            // Previous owner exited while holding the lock.
            const tx = await coordinator.transition(
              record.generation,
              [record.phase],
              {
                version: 1,
                phase: "sign-in-required",
                generation: record.generation,
                ...(record.phase === "renewing"
                  ? { previousFamily: record.family }
                  : {}),
              },
            );
            if (generation !== expectedGeneration) {
              return;
            }
            if (!tx.committed && tx.record?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              return;
            }
            clearLocalState("signed_out");
            return;
          }

          if (record === null) {
            // Missing record permits one serialized restore attempt.
            const gen = createGenerationId();
            const openTx = await coordinator.transition(null, [], {
              version: 1,
              phase: "opening",
              generation: gen,
            });
            if (generation !== expectedGeneration) {
              if (openTx.committed) {
                await coordinator
                  .transition(gen, ["opening"], {
                    version: 1,
                    phase: "closed",
                    generation: gen,
                  })
                  .catch(() => null);
              }
              return;
            }
            if (!openTx.committed) {
              if (openTx.record?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              } else {
                clearLocalState("signed_out");
              }
              return;
            }
            const startedAt = now();
            try {
              const grant = await service.refreshSession!(undefined, {
                signal: restoreSignal,
              });
              if (generation !== expectedGeneration) {
                await coordinator
                  .transition(gen, ["opening"], {
                    version: 1,
                    phase: "sign-in-required",
                    generation: gen,
                  })
                  .catch(() => null);
                return;
              }
              if (!grant.family || isFamilyExpired(grant.family)) {
                const closeTx = await coordinator.transition(
                  gen,
                  ["opening"],
                  {
                    version: 1,
                    phase: "closed",
                    generation: gen,
                  },
                );
                if (generation !== expectedGeneration) {
                  return;
                }
                if (
                  !closeTx.committed &&
                  closeTx.record?.phase === "logout-pending"
                ) {
                  clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                  return;
                }
                clearLocalState("signed_out");
                return;
              }
              const publishTx = await coordinator.transition(gen, ["opening"], {
                version: 1,
                phase: "restorable",
                generation: gen,
                family: grant.family,
              });
              if (generation !== expectedGeneration) {
                return;
              }
              if (!publishTx.committed) {
                if (publishTx.record?.phase === "logout-pending") {
                  clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                } else {
                  clearLocalState("signed_out");
                }
                return;
              }
              activeFamily = grant.family;
              originGeneration = gen;
              token = grant.accessToken;
              deadlineMs = computeDeadlines(
                startedAt,
                grant.expiresIn,
                grant.family,
              ).accessDeadlineMs;
              scheduleTimers(startedAt, grant.expiresIn);
              restoredToken = grant.accessToken;
              restoredOriginGen = gen;
              return;
            } catch (error) {
              const nextFailureRecord: OriginSession =
                error instanceof AccessServiceError &&
                (error.kind === "unauthenticated" || error.kind === "forbidden")
                  ? {
                      version: 1,
                      phase: "closed",
                      generation: gen,
                    }
                  : {
                      version: 1,
                      phase: "sign-in-required",
                      generation: gen,
                    };
              const failTx = await coordinator
                .transition(gen, ["opening"], nextFailureRecord)
                .catch(() => null);
              if (generation !== expectedGeneration) {
                return;
              }
              if (
                failTx &&
                !failTx.committed &&
                failTx.record?.phase === "logout-pending"
              ) {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                return;
              }
              clearLocalState("signed_out");
              return;
            }
          }

          // record.phase === "restorable"
          if (isFamilyExpired(record.family)) {
            const closeTx = await coordinator.transition(
              record.generation,
              ["restorable"],
              {
                version: 1,
                phase: "closed",
                generation: record.generation,
              },
            );
            if (generation !== expectedGeneration) {
              return;
            }
            if (
              !closeTx.committed &&
              closeTx.record?.phase === "logout-pending"
            ) {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              return;
            }
            clearLocalState("signed_out");
            return;
          }

          const startTx = await coordinator.transition(
            record.generation,
            ["restorable"],
            {
              version: 1,
              phase: "renewing",
              generation: record.generation,
              family: record.family,
            },
          );
          if (generation !== expectedGeneration) {
            return;
          }
          if (!startTx.committed) {
            if (startTx.record?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
            } else {
              clearLocalState("signed_out");
            }
            return;
          }
          const startedAt = now();
          try {
            const grant = await service.refreshSession!(record.family.id, {
              signal: restoreSignal,
            });
            if (generation !== expectedGeneration) {
              await coordinator
                .transition(record.generation, ["renewing"], {
                  version: 1,
                  phase: "sign-in-required",
                  generation: record.generation,
                  previousFamily: record.family,
                })
                .catch(() => null);
              return;
            }
            const nextFamily = grant.family ?? record.family;
            if (isFamilyExpired(nextFamily)) {
              const closeTx = await coordinator.transition(
                record.generation,
                ["renewing"],
                {
                  version: 1,
                  phase: "closed",
                  generation: record.generation,
                },
              );
              if (generation !== expectedGeneration) {
                return;
              }
              if (
                !closeTx.committed &&
                closeTx.record?.phase === "logout-pending"
              ) {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                return;
              }
              clearLocalState("signed_out");
              return;
            }
            const publishTx = await coordinator.transition(
              record.generation,
              ["renewing"],
              {
                version: 1,
                phase: "restorable",
                generation: record.generation,
                family: nextFamily,
              },
            );
            if (generation !== expectedGeneration) {
              return;
            }
            if (!publishTx.committed) {
              if (publishTx.record?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              } else {
                clearLocalState("signed_out");
              }
              return;
            }
            activeFamily = nextFamily;
            originGeneration = record.generation;
            token = grant.accessToken;
            deadlineMs = computeDeadlines(
              startedAt,
              grant.expiresIn,
              nextFamily,
            ).accessDeadlineMs;
            scheduleTimers(startedAt, grant.expiresIn);
            restoredToken = grant.accessToken;
            restoredOriginGen = record.generation;
          } catch (error) {
            const nextFailureRecord: OriginSession =
              error instanceof AccessServiceError &&
              (error.kind === "unauthenticated" || error.kind === "forbidden")
                ? {
                    version: 1,
                    phase: "closed",
                    generation: record.generation,
                  }
                : {
                    version: 1,
                    phase: "sign-in-required",
                    generation: record.generation,
                    previousFamily: record.family,
                  };
            const failTx = await coordinator
              .transition(record.generation, ["renewing"], nextFailureRecord)
              .catch(() => null);
            if (generation !== expectedGeneration) {
              return;
            }
            if (
              failTx &&
              !failTx.committed &&
              failTx.record?.phase === "logout-pending"
            ) {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              return;
            }
            clearLocalState("signed_out");
          }
        });
      } catch (error) {
        if (generation !== expectedGeneration) {
          return false;
        }
        clearLocalState(
          "coordination_unavailable",
          formatCoordinationError(error),
        );
        return false;
      }

      if (!restoredToken || generation !== expectedGeneration) {
        return false;
      }

      status = "verifying";
      emit();
      return fetchMeForGeneration(
        expectedGeneration,
        restoredOriginGen,
        restoredToken,
      );
    })().finally(() => {
      if (inFlightRestore === run) {
        inFlightRestore = null;
      }
    });

    inFlightRestore = run;
    return run;
  }

  async function executeTargetedLogout(expectedOriginGen?: string): Promise<void> {
    if (!service.logoutSession || !coordinator.isAvailable) {
      return;
    }
    try {
      await coordinator.withNetworkLock(async () => {
        const record = await coordinator.read();
        if (expectedOriginGen && record?.generation !== expectedOriginGen) return;
        if (!record || record.phase === "closed") {
          if (status === "logout_pending") {
            clearLocalState("signed_out");
          }
          return;
        }
        if (record.phase !== "logout-pending") {
          return;
        }

        const targetGeneration = record.generation;

        // 1. Independently verify and settle the pinned prior family if still pending.
        if (record.family) {
          try {
            const result = await service.logoutSession!(record.family.id);
            if (result.kind === "confirmed") {
              await coordinator.settleLogoutTarget(targetGeneration, {
                kind: "family",
                familyId: record.family.id,
              });
            }
          } catch {
            // Keep family pending for retry; still attempt any remaining targets below.
          }
        }

        // 2. Independently verify and settle every unresolved prepared attempt.
        const pendingAttempts = record.pendingAttempts ?? [];
        if (pendingAttempts.length > 0 && service.closeLoginAttempt) {
          for (const pendingAttemptId of pendingAttempts) {
            try {
              const attemptResult =
                await service.closeLoginAttempt(pendingAttemptId);
              if (attemptResult.kind === "confirmed") {
                await coordinator.settleLogoutTarget(targetGeneration, {
                  kind: "attempt",
                  attemptId: pendingAttemptId,
                });
              }
            } catch {
              // Keep attempt pending for retry.
            }
          }
        }

        const after = await coordinator.read();
        if (expectedOriginGen && after?.generation !== expectedOriginGen) return;
        if (!after || after.phase === "closed") {
          clearLocalState("signed_out");
        } else if (after.phase === "logout-pending") {
          status = "logout_pending";
          errorMessage = LOGOUT_PENDING_MESSAGE;
          emit();
        }
      });
    } catch (error) {
      clearLocalState(
        "coordination_unavailable",
        formatCoordinationError(error),
      );
    }
  }

  async function signOut(expectedGeneration?: number): Promise<void> {
    if (expectedGeneration !== undefined && generation !== expectedGeneration) return;
    const closingFamily = activeFamily;
    const closingOriginGen = originGeneration;
    const closingProvisional = provisionalReplacement;

    if (
      closingProvisional &&
      service.logoutSession &&
      coordinator.isAvailable
    ) {
      // Pin sign-out to the provisional attempt's captured generation so both
      // the unpublished attempt and any covered prior family settle independently.
      clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
      try {
        const intent = await coordinator.publishLogoutIntent(
          closingProvisional.attachedGen,
        );
        if (!intent.accepted) {
          await applyDurableRecordLocally(intent.record);
          if (intent.record?.phase !== "logout-pending") {
            clearLocalState("signed_out");
          }
          return;
        }
        if (intent.record?.phase === "closed") {
          clearLocalState("signed_out");
          return;
        }
        await executeTargetedLogout();
      } catch {
        status = "logout_pending";
        errorMessage = LOGOUT_PENDING_MESSAGE;
        emit();
      }
      return;
    }

    if (closingFamily && service.logoutSession && coordinator.isAvailable) {
      // Immediately hide protected content and cancel in-flight protected work.
      clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
      const closingGeneration = generation;
      try {
        // Persist and broadcast close intent BEFORE waiting for the network lock.
        const intent = await coordinator.publishLogoutIntent(
          closingOriginGen,
          closingFamily,
        );
        if (expectedGeneration !== undefined && generation !== closingGeneration) return;
        if (!intent.accepted) {
          await applyDurableRecordLocally(intent.record);
          if (intent.record?.phase !== "logout-pending") {
            clearLocalState("signed_out");
          }
          return;
        }
        if (intent.record?.phase === "closed") {
          clearLocalState("signed_out");
          return;
        }
        await executeTargetedLogout(
          expectedGeneration === undefined ? undefined : closingOriginGen ?? undefined,
        );
      } catch {
        if (expectedGeneration !== undefined && generation !== closingGeneration) return;
        status = "logout_pending";
        errorMessage = LOGOUT_PENDING_MESSAGE;
        emit();
      }
      return;
    }

    clearLocalState("signed_out");
    if (expectedGeneration !== undefined) return;

    if (service.logoutSession && coordinator.isAvailable) {
      try {
        const existing = await coordinator.read();
        if (
          existing &&
          (existing.phase === "logout-pending" ||
            existing.phase === "renewing" ||
            existing.phase === "restorable" ||
            (existing.phase === "sign-in-required" &&
              (existing.previousFamily ||
                (existing.pendingAttempts?.length ?? 0) > 0)) ||
            (existing.pendingAttempts?.length ?? 0) > 0)
        ) {
          const intent = await coordinator.publishLogoutIntent(
            existing.generation,
          );
          if (intent.accepted && intent.record?.phase === "logout-pending") {
            clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
            await executeTargetedLogout();
          }
        }
      } catch {
        // Keep signed_out if coordinator could not be read.
      }
    }
  }

  async function retryLogout(): Promise<void> {
    if (!coordinator.isAvailable) {
      clearLocalState(
        "coordination_unavailable",
        COORDINATION_UNAVAILABLE_MESSAGE,
      );
      return;
    }
    errorMessage = null;
    emit();
    await executeTargetedLogout();
  }

  async function refreshAccess(signal?: AbortSignal): Promise<boolean> {
    if (status === "logout_pending") {
      return false;
    }
    if (isExpired() || token === null) {
      if (activeFamily && service.refreshSession) {
        const renewed = await renewSession();
        if (!renewed || token === null) {
          return false;
        }
      } else {
        if (status !== "signed_out") {
          clearLocalState("signed_out");
        }
        return false;
      }
    }

    if (inFlightRefresh) {
      return inFlightRefresh;
    }

    const expectedGeneration = generation;
    const expectedOriginGen = originGeneration;
    const activeToken = token;
    const run = fetchMeForGeneration(
      expectedGeneration,
      expectedOriginGen,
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
    if (
      status === "access_unavailable" ||
      status === "coordination_unavailable"
    ) {
      return "unavailable";
    }
    if (status !== "verified") {
      return "unauthenticated";
    }
    return meetsAccessRequirement(requirement, isAdministrator, permissions)
      ? "allowed"
      : "forbidden";
  }

  async function verifyAndPublishProvisional(
    expectedGeneration: number,
    expectedAttempt: number,
    provisional: ProvisionalReplacement,
    signal: AbortSignal,
  ): Promise<
    | { readonly kind: "verified" }
    | { readonly kind: "unavailable"; readonly message: string }
    | { readonly kind: "logout_pending" }
    | { readonly kind: "cancelled" }
    | { readonly kind: "definitive_failure"; readonly error: unknown }
  > {
    if (
      now() >= provisional.accessDeadlineMs ||
      isFamilyExpired(provisional.family)
    ) {
      clearLocalState("signed_out");
      return { kind: "cancelled" };
    }

    const preCheck = await coordinator.read().catch(() => null);
    if (generation !== expectedGeneration || attemptId !== expectedAttempt) {
      return { kind: "cancelled" };
    }
    if (preCheck?.phase === "logout-pending") {
      clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
      return { kind: "logout_pending" };
    }
    if (
      !preCheck ||
      preCheck.generation !== provisional.attachedGen ||
      !(preCheck.pendingAttempts ?? []).includes(provisional.preparedAttemptId)
    ) {
      clearLocalState("signed_out");
      return { kind: "cancelled" };
    }

    let me: AccessMe;
    try {
      me = await service.getMe(provisional.accessToken, { signal });
    } catch (meError) {
      if (generation !== expectedGeneration || attemptId !== expectedAttempt) {
        return { kind: "cancelled" };
      }
      const afterMeErr = await coordinator.read().catch(() => null);
      if (afterMeErr?.phase === "logout-pending") {
        clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
        return { kind: "logout_pending" };
      }
      if (
        !afterMeErr ||
        afterMeErr.generation !== provisional.attachedGen ||
        !(afterMeErr.pendingAttempts ?? []).includes(
          provisional.preparedAttemptId,
        )
      ) {
        clearLocalState("signed_out");
        return { kind: "cancelled" };
      }
      if (
        meError instanceof AccessServiceError &&
        (meError.kind === "cancelled" ||
          meError.kind === "unauthenticated" ||
          meError.kind === "forbidden")
      ) {
        clearLocalState("signed_out");
        return { kind: "definitive_failure", error: meError };
      }
      if (
        now() >= provisional.accessDeadlineMs ||
        isFamilyExpired(provisional.family)
      ) {
        clearLocalState("signed_out");
        return { kind: "cancelled" };
      }
      // Recoverable permission lookup failure on a confirmed, unpublished grant:
      // keep grant strictly tab-local and offer Retry / Sign out without publishing.
      provisionalReplacement = provisional;
      status = "access_unavailable";
      errorMessage =
        meError instanceof AccessServiceError
          ? meError.message
          : "Không thể xác minh quyền truy cập. Vui lòng thử lại.";
      emit();
      return { kind: "unavailable", message: errorMessage };
    }

    if (generation !== expectedGeneration || attemptId !== expectedAttempt) {
      return { kind: "cancelled" };
    }
    if (
      now() >= provisional.accessDeadlineMs ||
      isFamilyExpired(provisional.family)
    ) {
      clearLocalState("signed_out");
      return { kind: "cancelled" };
    }

    const newOriginGen = createGenerationId();
    const publishTx = await coordinator.publishReplacement(
      provisional.attachedGen,
      provisional.preparedAttemptId,
      newOriginGen,
      provisional.family,
    );
    if (generation !== expectedGeneration || attemptId !== expectedAttempt) {
      return { kind: "cancelled" };
    }
    if (!publishTx.committed) {
      provisionalReplacement = null;
      if (publishTx.record?.phase === "logout-pending") {
        clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
        return { kind: "logout_pending" };
      }
      clearLocalState("signed_out");
      return { kind: "cancelled" };
    }

    provisionalReplacement = null;
    activeFamily = provisional.family;
    originGeneration = newOriginGen;
    token = provisional.accessToken;
    deadlineMs = provisional.accessDeadlineMs;
    scheduleTimers(provisional.startedAt, provisional.expiresIn);
    applyVerified(me);
    return { kind: "verified" };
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
    restore,
    syncFromCoordinator,
    async signIn(credentials) {
      if (
        status === "signing_in" ||
        (status === "verifying" && !inFlightRestore)
      ) {
        return {
          ok: false,
          kind: "cancelled",
          message: "Đang xử lý đăng nhập.",
        };
      }
      if (!coordinator.isAvailable) {
        clearLocalState(
          "coordination_unavailable",
          COORDINATION_UNAVAILABLE_MESSAGE,
        );
        return {
          ok: false,
          kind: "unavailable",
          message: COORDINATION_UNAVAILABLE_MESSAGE,
        };
      }
      if (status === "logout_pending") {
        return {
          ok: false,
          kind: "logout_unconfirmed",
          message: LOGOUT_PENDING_MESSAGE,
        };
      }

      generation += 1;
      attemptId += 1;
      const expectedGeneration = generation;
      const expectedAttempt = attemptId;
      clearExpiryTimer();
      sessionAbort.abort();
      sessionAbort = new AbortController();
      signInAbort.abort();
      signInAbort = new AbortController();
      const loginSignal = signInAbort.signal;
      inFlightRefresh = null;
      inFlightRenewal = null;
      inFlightRestore = null;
      token = null;
      deadlineMs = null;
      activeFamily = null;
      originGeneration = null;
      provisionalReplacement = null;
      unresolvedRoleIds = new Set();
      errorMessage = null;
      status = "signing_in";
      emit();

      const useSessionCoordination = Boolean(
        service.refreshSession || service.logoutSession,
      );
      const usePreparedReplacement = Boolean(
        useSessionCoordination &&
          service.prepareLoginAttempt &&
          service.closeLoginAttempt,
      );
      try {
        if (usePreparedReplacement) {
          // Acquire the exclusive network lock only through prepare, journal attach, and
          // synchronous dispatch verification; await the HTTP response outside the lock so
          // a peer sign-out can immediately execute close requests while login is in flight.
          const dispatchedAttempt = await coordinator.withNetworkLock(
            async (): Promise<{
              loginPromise: Promise<AccessLoginResult>;
              attachedGen: string;
              preparedAttemptId: string;
              startedAt: number;
            }> => {
              const journalBaseline = await coordinator.read();
              if (
                generation !== expectedGeneration ||
                attemptId !== expectedAttempt
              ) {
                throw new AccessServiceError("cancelled");
              }
              if (journalBaseline?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                throw new AccessServiceError(
                  "logout_unconfirmed",
                  409,
                  LOGOUT_PENDING_MESSAGE,
                );
              }

              const priorFamily: FamilyRef | null =
                journalBaseline?.phase === "restorable" ||
                journalBaseline?.phase === "renewing"
                  ? journalBaseline.family
                  : journalBaseline?.phase === "sign-in-required" &&
                      journalBaseline.previousFamily
                    ? journalBaseline.previousFamily
                    : null;

              const { attemptId: preparedAttemptId } =
                await service.prepareLoginAttempt!({ signal: loginSignal });
              if (
                generation !== expectedGeneration ||
                attemptId !== expectedAttempt
              ) {
                throw new AccessServiceError("cancelled");
              }

              const attachTx = await coordinator.attachPendingAttempt(
                journalBaseline ? journalBaseline.generation : null,
                journalBaseline ? [journalBaseline.phase] : [],
                preparedAttemptId,
              );
              if (
                generation !== expectedGeneration ||
                attemptId !== expectedAttempt
              ) {
                throw new AccessServiceError("cancelled");
              }
              if (!attachTx.committed || !attachTx.record) {
                if (attachTx.record?.phase === "logout-pending") {
                  clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                  throw new AccessServiceError(
                    "logout_unconfirmed",
                    409,
                    LOGOUT_PENDING_MESSAGE,
                  );
                }
                throw new AccessServiceError("cancelled");
              }

              const attachedGen = attachTx.record.generation;
              const attachedPhase = attachTx.record.phase;
              const loginStartedAt = now();

              const dispatchResult = await coordinator.verifyAndDispatchAttempt(
                attachedGen,
                [attachedPhase],
                preparedAttemptId,
                () =>
                  service.login(credentials, {
                    signal: loginSignal,
                    attemptId: preparedAttemptId,
                    priorSessionId: priorFamily?.id,
                  }),
              );
              if (!dispatchResult.dispatched) {
                if (dispatchResult.record?.phase === "logout-pending") {
                  clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                  throw new AccessServiceError(
                    "logout_unconfirmed",
                    409,
                    LOGOUT_PENDING_MESSAGE,
                  );
                }
                throw new AccessServiceError("cancelled");
              }

              return {
                loginPromise: dispatchResult.promise,
                attachedGen,
                preparedAttemptId,
                startedAt: loginStartedAt,
              };
            },
          );

          let result: AccessLoginResult;
          try {
            result = await dispatchedAttempt.loginPromise;
          } catch (loginError) {
            if (
              loginError instanceof AccessServiceError &&
              loginError.attemptClosedId === dispatchedAttempt.preparedAttemptId
            ) {
              await coordinator
                .removePendingAttempt(
                  dispatchedAttempt.preparedAttemptId,
                  dispatchedAttempt.attachedGen,
                )
                .catch(() => null);
            }
            const afterErr = await coordinator.read().catch(() => null);
            if (afterErr?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              throw new AccessServiceError(
                "logout_unconfirmed",
                409,
                LOGOUT_PENDING_MESSAGE,
              );
            }
            throw loginError;
          }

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

          if (!result.family || isFamilyExpired(result.family)) {
            throw new AccessServiceError("unauthenticated", 401);
          }

          const provisional: ProvisionalReplacement = {
            accessToken: result.accessToken,
            expiresIn: result.expiresIn,
            family: result.family,
            attachedGen: dispatchedAttempt.attachedGen,
            preparedAttemptId: dispatchedAttempt.preparedAttemptId,
            startedAt: dispatchedAttempt.startedAt,
            accessDeadlineMs: computeDeadlines(
              dispatchedAttempt.startedAt,
              result.expiresIn,
              result.family,
            ).accessDeadlineMs,
          };

          const provisionalOutcome = await verifyAndPublishProvisional(
            expectedGeneration,
            expectedAttempt,
            provisional,
            loginSignal,
          );
          if (provisionalOutcome.kind === "verified") {
            return { ok: true };
          }
          if (provisionalOutcome.kind === "unavailable") {
            return {
              ok: false,
              kind: "unavailable",
              message: provisionalOutcome.message,
            };
          }
          if (provisionalOutcome.kind === "logout_pending") {
            return {
              ok: false,
              kind: "logout_unconfirmed",
              message: LOGOUT_PENDING_MESSAGE,
            };
          }
          if (provisionalOutcome.kind === "definitive_failure") {
            throw provisionalOutcome.error;
          }
          return {
            ok: false,
            kind: "cancelled",
            message: "Phiên đăng nhập đã kết thúc.",
          };
        }

        const executeLogin = async (): Promise<{
          result: AccessLoginResult;
          newOriginGen: string | null;
          startedAt: number;
        }> => {
          if (!useSessionCoordination) {
            const loginStartedAt = now();
            const result = await service.login(credentials, {
              signal: loginSignal,
            });
            if (
              generation !== expectedGeneration ||
              attemptId !== expectedAttempt
            ) {
              throw new AccessServiceError("cancelled");
            }
            return {
              result,
              newOriginGen: null,
              startedAt: loginStartedAt,
            };
          }

          let journalBaseline = await coordinator.read();
          if (
            generation !== expectedGeneration ||
            attemptId !== expectedAttempt
          ) {
            throw new AccessServiceError("cancelled");
          }
          if (journalBaseline?.phase === "logout-pending") {
            clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
            throw new AccessServiceError(
              "logout_unconfirmed",
              409,
              LOGOUT_PENDING_MESSAGE,
            );
          }

          const priorFamily: FamilyRef | null =
            journalBaseline?.phase === "restorable" ||
            journalBaseline?.phase === "renewing"
              ? journalBaseline.family
              : journalBaseline?.phase === "sign-in-required" &&
                  journalBaseline.previousFamily
                ? journalBaseline.previousFamily
                : null;

          if (priorFamily && journalBaseline && service.logoutSession) {
            let logoutResult;
            try {
              logoutResult = await service.logoutSession(priorFamily.id, {
                signal: loginSignal,
              });
            } catch (logoutError) {
              const afterErr = await coordinator.read().catch(() => null);
              if (afterErr?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                throw new AccessServiceError(
                  "logout_unconfirmed",
                  409,
                  LOGOUT_PENDING_MESSAGE,
                );
              }
              throw logoutError;
            }

            if (logoutResult.kind !== "confirmed") {
              const afterUnconfirmed = await coordinator
                .read()
                .catch(() => null);
              if (afterUnconfirmed?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              }
              throw new AccessServiceError(
                "logout_unconfirmed",
                409,
                LOGOUT_PENDING_MESSAGE,
              );
            }

            const closeTx = await coordinator.transition(
              journalBaseline.generation,
              [journalBaseline.phase],
              {
                version: 1,
                phase: "closed",
                generation: journalBaseline.generation,
              },
            );
            if (!closeTx.committed) {
              if (
                closeTx.record?.phase === "logout-pending" &&
                closeTx.record.generation === journalBaseline.generation &&
                closeTx.record.family?.id === priorFamily.id
              ) {
                const confirmPeerTx = await coordinator.transition(
                  journalBaseline.generation,
                  ["logout-pending"],
                  {
                    version: 1,
                    phase: "closed",
                    generation: journalBaseline.generation,
                  },
                );
                if (
                  !confirmPeerTx.committed &&
                  confirmPeerTx.record?.phase === "logout-pending"
                ) {
                  clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                  throw new AccessServiceError(
                    "logout_unconfirmed",
                    409,
                    LOGOUT_PENDING_MESSAGE,
                  );
                }
                clearLocalState("signed_out");
                throw new AccessServiceError("cancelled");
              }
              if (closeTx.record?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                throw new AccessServiceError(
                  "logout_unconfirmed",
                  409,
                  LOGOUT_PENDING_MESSAGE,
                );
              }
              throw new AccessServiceError("cancelled");
            }
            if (
              generation !== expectedGeneration ||
              attemptId !== expectedAttempt
            ) {
              throw new AccessServiceError("cancelled");
            }
            journalBaseline = closeTx.record;
          }

          const newOriginGen = createGenerationId();
          const openTx = await coordinator.transition(
            journalBaseline ? journalBaseline.generation : null,
            journalBaseline ? [journalBaseline.phase] : [],
            {
              version: 1,
              phase: "opening",
              generation: newOriginGen,
            },
          );
          if (
            generation !== expectedGeneration ||
            attemptId !== expectedAttempt
          ) {
            if (openTx.committed) {
              await coordinator
                .transition(newOriginGen, ["opening"], {
                  version: 1,
                  phase: "closed",
                  generation: newOriginGen,
                })
                .catch(() => null);
            }
            throw new AccessServiceError("cancelled");
          }
          if (!openTx.committed) {
            if (openTx.record?.phase === "logout-pending") {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              throw new AccessServiceError(
                "logout_unconfirmed",
                409,
                LOGOUT_PENDING_MESSAGE,
              );
            }
            throw new AccessServiceError("cancelled");
          }

          const loginStartedAt = now();
          let result: AccessLoginResult;
          try {
            result = await service.login(credentials, {
              signal: loginSignal,
            });
          } catch (loginError) {
            const isDefinitiveNoSession =
              loginError instanceof AccessServiceError &&
              (loginError.kind === "invalid_credentials" ||
                loginError.kind === "validation" ||
                loginError.kind === "forbidden");
            const nextAfterLoginError: OriginSession = isDefinitiveNoSession
              ? {
                  version: 1,
                  phase: "closed",
                  generation: newOriginGen,
                }
              : {
                  version: 1,
                  phase: "sign-in-required",
                  generation: newOriginGen,
                };
            const failTx = await coordinator
              .transition(newOriginGen, ["opening"], nextAfterLoginError)
              .catch(() => null);
            if (
              failTx &&
              !failTx.committed &&
              failTx.record?.phase === "logout-pending"
            ) {
              clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
              throw new AccessServiceError(
                "logout_unconfirmed",
                409,
                LOGOUT_PENDING_MESSAGE,
              );
            }
            throw loginError;
          }

          if (
            generation !== expectedGeneration ||
            attemptId !== expectedAttempt
          ) {
            await coordinator
              .transition(newOriginGen, ["opening"], {
                version: 1,
                phase: "sign-in-required",
                generation: newOriginGen,
                ...(result.family ? { previousFamily: result.family } : {}),
              })
              .catch(() => null);
            throw new AccessServiceError("cancelled");
          }

          if (result.family) {
            if (isFamilyExpired(result.family)) {
              const closeTx = await coordinator.transition(
                newOriginGen,
                ["opening"],
                {
                  version: 1,
                  phase: "closed",
                  generation: newOriginGen,
                },
              );
              if (
                !closeTx.committed &&
                closeTx.record?.phase === "logout-pending"
              ) {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                throw new AccessServiceError(
                  "logout_unconfirmed",
                  409,
                  LOGOUT_PENDING_MESSAGE,
                );
              }
              throw new AccessServiceError("unauthenticated", 401);
            }

            const publishTx = await coordinator.transition(
              newOriginGen,
              ["opening"],
              {
                version: 1,
                phase: "restorable",
                generation: newOriginGen,
                family: result.family,
              },
            );
            if (
              generation !== expectedGeneration ||
              attemptId !== expectedAttempt
            ) {
              throw new AccessServiceError("cancelled");
            }
            if (!publishTx.committed) {
              if (publishTx.record?.phase === "logout-pending") {
                clearLocalState("logout_pending", LOGOUT_PENDING_MESSAGE);
                throw new AccessServiceError(
                  "logout_unconfirmed",
                  409,
                  LOGOUT_PENDING_MESSAGE,
                );
              }
              throw new AccessServiceError("cancelled");
            }
            return { result, newOriginGen, startedAt: loginStartedAt };
          }

          await coordinator
            .transition(newOriginGen, ["opening"], {
              version: 1,
              phase: "closed",
              generation: newOriginGen,
            })
            .catch(() => null);
          return {
            result,
            newOriginGen: null,
            startedAt: loginStartedAt,
          };
        };

        const {
          result: loginResult,
          newOriginGen,
          startedAt,
        } = useSessionCoordination
          ? await coordinator.withNetworkLock(executeLogin)
          : await executeLogin();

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

        activeFamily = loginResult.family ?? null;
        originGeneration = newOriginGen;
        token = loginResult.accessToken;
        deadlineMs = computeDeadlines(
          startedAt,
          loginResult.expiresIn,
          activeFamily,
        ).accessDeadlineMs;
        status = "verifying";
        scheduleTimers(startedAt, loginResult.expiresIn);
        emit();

        const verified = await fetchMeForGeneration(
          expectedGeneration,
          newOriginGen,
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
        if (accessError.kind === "logout_unconfirmed") {
          if ((status as SessionStatus) !== "logout_pending") {
            token = null;
            deadlineMs = null;
            activeFamily = null;
            originGeneration = null;
            clearExpiryTimer();
            status = "signed_out";
            errorMessage = accessError.message;
            emit();
          }
          return {
            ok: false,
            kind: "logout_unconfirmed",
            message: LOGOUT_PENDING_MESSAGE,
          };
        }
        token = null;
        deadlineMs = null;
        activeFamily = null;
        originGeneration = null;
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
      if (status === "coordination_unavailable") {
        return "unavailable";
      }
      if (status === "logout_pending") {
        return "unauthenticated";
      }
      if (originGeneration && coordinator.isAvailable) {
        const unblocked = await verifyGenerationUnblocked(originGeneration);
        if (!unblocked) {
          return "unauthenticated";
        }
      }
      if (isExpired() || token === null) {
        if (activeFamily && service.refreshSession) {
          const renewed = await renewSession();
          if (!renewed || token === null) {
            return "unauthenticated";
          }
        } else {
          if (status !== "signed_out") {
            clearLocalState("signed_out");
          }
          return "unauthenticated";
        }
      }
      if (status === "access_unavailable") {
        return "unavailable";
      }
      if (isInjectedTestSession && !options.service) {
        return evaluateRequirement(requirement);
      }
      const ok = await refreshAccess(signal);
      if (!ok) {
        if (
          (status as SessionStatus) === "access_unavailable" ||
          (status as SessionStatus) === "coordination_unavailable"
        ) {
          return "unavailable";
        }
        return "unauthenticated";
      }
      return evaluateRequirement(requirement);
    },
    async retryAccess() {
      if (status === "coordination_unavailable") {
        if (coordinator.isAvailable) {
          await restore();
        }
        return;
      }
      if (status === "access_unavailable" && provisionalReplacement !== null) {
        const currentProvisional = provisionalReplacement;
        const expectedGeneration = generation;
        const expectedAttempt = attemptId;
        status = "verifying";
        errorMessage = null;
        emit();
        await verifyAndPublishProvisional(
          expectedGeneration,
          expectedAttempt,
          currentProvisional,
          sessionAbort.signal,
        );
        return;
      }
      if (isExpired() || token === null) {
        if (activeFamily && service.refreshSession) {
          const renewed = await renewSession();
          if (!renewed) return;
        } else {
          clearLocalState("signed_out");
          return;
        }
      }
      status = "verifying";
      errorMessage = null;
      emit();
      await refreshAccess();
    },
    retryLogout,
    refreshAccess,
    reverifyAfterAccessWrite(expectedGeneration) {
      if (generation !== expectedGeneration || token === null) {
        return Promise.resolve(false);
      }
      accessReadFence.abort();
      accessReadFence = new AbortController();
      inFlightRefresh = null;
      status = "verifying";
      isAdministrator = false;
      permissions = new Set();
      accessRevision += 1;
      emit();
      return refreshAccess();
    },
    async handleApiError(error) {
      const isUnauthorized =
        (error instanceof AccessServiceError &&
          error.kind === "unauthenticated") ||
        (error instanceof HttpError &&
          (error.kind === "unauthorized" || error.status === 401));
      const isForbidden =
        (error instanceof AccessServiceError && error.kind === "forbidden") ||
        (error instanceof HttpError &&
          (error.kind === "forbidden" || error.status === 403));

      if (isUnauthorized) {
        if (activeFamily && service.refreshSession) {
          await renewSession();
          return;
        }
        clearLocalState("signed_out");
        return;
      }
      if (isForbidden) {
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
      if (status === "logout_pending") {
        throw new AccessServiceError("unauthenticated", 401);
      }
      if (isExpired() || token === null) {
        if (activeFamily && service.refreshSession) {
          const renewed = await renewSession();
          if (!renewed || token === null) {
            throw new AccessServiceError("unauthenticated", 401);
          }
        } else {
          clearLocalState("signed_out");
          throw new AccessServiceError("unauthenticated", 401);
        }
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
        const isAuthError =
          (error instanceof AccessServiceError &&
            (error.kind === "unauthenticated" || error.kind === "forbidden")) ||
          (error instanceof HttpError &&
            (error.kind === "unauthorized" ||
              error.status === 401 ||
              error.kind === "forbidden" ||
              error.status === 403));
        if (isAuthError) {
          await this.handleApiError(error);
        }
        throw error;
      }
    },
    dispose() {
      clearExpiryTimer();
      sessionAbort.abort();
      signInAbort.abort();
      unsubscribeCoordinator();
      coordinator.close();
    },
  };
}
