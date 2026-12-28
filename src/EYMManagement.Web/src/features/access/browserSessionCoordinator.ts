import type { FamilyRef } from "./accessTypes";

const PROTOCOL_VERSION = 2 as const;
const DB_NAME = "eym-origin-session-v1";
const STORE_NAME = "session";
const RECORD_KEY = "current";
const LOCK_NAME = "eym-origin-session-network-lock";
const CHANNEL_NAME = "eym-origin-session-channel-v1";

const CANONICAL_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type OriginSession =
  | {
      readonly version: 1 | 2;
      readonly phase: "opening";
      readonly generation: string;
      readonly pendingAttempts?: readonly string[];
    }
  | {
      readonly version: 1 | 2;
      readonly phase: "restorable" | "renewing";
      readonly generation: string;
      readonly family: FamilyRef;
      readonly pendingAttempts?: readonly string[];
    }
  | {
      readonly version: 1 | 2;
      readonly phase: "logout-pending";
      readonly generation: string;
      readonly family?: FamilyRef;
      readonly pendingAttempts?: readonly string[];
    }
  | {
      readonly version: 1 | 2;
      readonly phase: "sign-in-required";
      readonly generation: string;
      readonly previousFamily?: FamilyRef;
      readonly pendingAttempts?: readonly string[];
    }
  | {
      readonly version: 1 | 2;
      readonly phase: "closed";
      readonly generation: string;
      readonly pendingAttempts?: readonly string[];
    };

export type LogoutTarget =
  | { readonly kind: "family"; readonly familyId: string }
  | { readonly kind: "attempt"; readonly attemptId: string };

export interface BrowserSessionCoordinator {
  readonly isAvailable: boolean;
  read(): Promise<OriginSession | null>;
  write(record: OriginSession): Promise<void>;
  /**
   * Atomically attaches a prepared login attempt ID to the current generation
   * without changing its phase or disrupting an active peer session.
   */
  attachPendingAttempt(
    expectedGeneration: string | null,
    expectedPhases: readonly OriginSession["phase"][],
    attemptId: string,
  ): Promise<{
    readonly committed: boolean;
    readonly record: OriginSession | null;
  }>;
  /**
   * Serializes final credential dispatch against peer close writes in a short
   * read-write transaction on the IndexedDB store. Synchronously invokes
   * `dispatchSync()` inside the transaction callback only if the durable record
   * still matches `expectedGeneration`, `expectedPhases`, and contains
   * `attemptId` (and is not `logout-pending`).
   */
  verifyAndDispatchAttempt<T>(
    expectedGeneration: string,
    expectedPhases: readonly OriginSession["phase"][],
    attemptId: string,
    dispatchSync: () => Promise<T>,
  ): Promise<
    | { readonly dispatched: true; readonly promise: Promise<T> }
    | { readonly dispatched: false; readonly record: OriginSession | null }
  >;
  /**
   * Conditionally removes a single verified-terminal attempt ID from the
   * current generation without altering its phase or other targets.
   */
  removePendingAttempt(
    attemptId: string,
    expectedGeneration: string,
  ): Promise<{
    readonly committed: boolean;
    readonly record: OriginSession | null;
  }>;
  /**
   * Atomically publishes a replacement generation only if the durable record
   * still matches `expectedPriorGeneration` (not `logout-pending`) and still
   * tracks `attemptId`.
   */
  publishReplacement(
    expectedPriorGeneration: string,
    attemptId: string,
    newGeneration: string,
    newFamily: FamilyRef,
  ): Promise<{
    readonly committed: boolean;
    readonly record: OriginSession | null;
  }>;
  /**
   * Atomically transitions the durable record to `logout-pending` outside the
   * network lock, capturing both the prior family and all pending attempts.
   */
  publishLogoutIntent(
    expectedGeneration: string | null,
    fallbackFamily?: FamilyRef,
  ): Promise<{
    readonly accepted: boolean;
    readonly record: OriginSession | null;
  }>;
  /**
   * Atomically settles one independently verified logout target (either the
   * prior family or one pending attempt). Transitions to `closed` only after
   * all remaining targets have been settled.
   */
  settleLogoutTarget(
    expectedGeneration: string,
    target: LogoutTarget,
  ): Promise<{
    readonly committed: boolean;
    readonly record: OriginSession | null;
  }>;
  transition(
    expectedGeneration: string | null,
    expectedPhases: readonly OriginSession["phase"][],
    next: OriginSession,
  ): Promise<{
    readonly committed: boolean;
    readonly record: OriginSession | null;
  }>;
  withNetworkLock<T>(fn: () => Promise<T>): Promise<T>;
  subscribe(listener: () => void): () => void;
  close(): void;
}

interface BroadcastNotification {
  readonly type: "state-changed";
  readonly generation: string;
  readonly phase: OriginSession["phase"];
}

export function createGenerationId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `gen-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

const CANONICAL_LOWERCASE_GUID_D_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ZERO_GUID = "00000000-0000-0000-0000-000000000000";

function isCanonicalNonZeroGuidD(value: unknown): value is string {
  return (
    typeof value === "string" &&
    CANONICAL_LOWERCASE_GUID_D_REGEX.test(value) &&
    value !== ZERO_GUID
  );
}

function isValidFamilyRef(value: unknown): value is FamilyRef {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    isCanonicalNonZeroGuidD(candidate.id) &&
    typeof candidate.expiresAtMs === "number" &&
    Number.isFinite(candidate.expiresAtMs) &&
    candidate.expiresAtMs > 0
  );
}

function parsePendingAttempts(
  value: unknown,
): { readonly ok: true; readonly value: string[] | undefined } | { readonly ok: false } {
  if (value === undefined) return { ok: true, value: undefined };
  if (!Array.isArray(value)) return { ok: false };
  const unique: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !CANONICAL_UUID_REGEX.test(item.trim())) {
      return { ok: false };
    }
    const normalized = item.trim().toLowerCase();
    if (!unique.includes(normalized)) {
      unique.push(normalized);
    }
  }
  return { ok: true, value: unique.length > 0 ? unique : undefined };
}

function withPendingAttempts<T extends OriginSession>(
  record: T,
  attempts: readonly string[] | undefined,
): T {
  const parsed = parsePendingAttempts(attempts);
  const unique = parsed.ok ? parsed.value : undefined;
  if (!unique || unique.length === 0) {
    const clone = { ...record };
    delete (clone as { pendingAttempts?: readonly string[] }).pendingAttempts;
    return clone;
  }
  return { ...record, pendingAttempts: unique };
}

function normalizeOriginSession(value: unknown): OriginSession | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.version !== 1 && candidate.version !== PROTOCOL_VERSION) {
    return null;
  }
  if (
    typeof candidate.generation !== "string" ||
    candidate.generation.length === 0
  ) {
    return null;
  }
  const generation = candidate.generation;
  const parsedAttempts = parsePendingAttempts(candidate.pendingAttempts);
  if (!parsedAttempts.ok) {
    return null;
  }
  const pendingAttempts = parsedAttempts.value;
  const baseVersion = PROTOCOL_VERSION;

  switch (candidate.phase) {
    case "opening":
      return withPendingAttempts(
        { version: baseVersion, phase: "opening", generation },
        pendingAttempts,
      );
    case "closed":
      return withPendingAttempts(
        { version: baseVersion, phase: "closed", generation },
        pendingAttempts,
      );
    case "restorable":
    case "renewing":
      if (!isValidFamilyRef(candidate.family)) return null;
      return withPendingAttempts(
        {
          version: baseVersion,
          phase: candidate.phase,
          generation,
          family: {
            id: candidate.family.id,
            expiresAtMs: candidate.family.expiresAtMs,
          },
        },
        pendingAttempts,
      );
    case "logout-pending": {
      let family: FamilyRef | undefined;
      if (candidate.family !== undefined) {
        if (!isValidFamilyRef(candidate.family)) {
          return null;
        }
        family = {
          id: candidate.family.id,
          expiresAtMs: candidate.family.expiresAtMs,
        };
      }
      if (!family && (!pendingAttempts || pendingAttempts.length === 0)) {
        return null;
      }
      return withPendingAttempts(
        {
          version: baseVersion,
          phase: "logout-pending",
          generation,
          ...(family ? { family } : {}),
        },
        pendingAttempts,
      );
    }
    case "sign-in-required": {
      let previousFamily: FamilyRef | undefined;
      if (candidate.previousFamily !== undefined) {
        if (!isValidFamilyRef(candidate.previousFamily)) {
          return null;
        }
        previousFamily = {
          id: candidate.previousFamily.id,
          expiresAtMs: candidate.previousFamily.expiresAtMs,
        };
      }
      return withPendingAttempts(
        {
          version: baseVersion,
          phase: "sign-in-required",
          generation,
          ...(previousFamily ? { previousFamily } : {}),
        },
        pendingAttempts,
      );
    }
    default:
      return null;
  }
}

function computeAttachAttempt(
  current: OriginSession | null,
  expectedGeneration: string | null,
  expectedPhases: readonly OriginSession["phase"][],
  attemptId: string,
): { committed: boolean; next: OriginSession | null } {
  const normalizedAttempt = attemptId.toLowerCase();
  if (current === null) {
    if (expectedGeneration !== null) {
      return { committed: false, next: null };
    }
    return {
      committed: true,
      next: {
        version: PROTOCOL_VERSION,
        phase: "closed",
        generation: createGenerationId(),
        pendingAttempts: [normalizedAttempt],
      },
    };
  }
  if (
    current.phase === "logout-pending" ||
    expectedGeneration === null ||
    current.generation !== expectedGeneration ||
    !expectedPhases.includes(current.phase)
  ) {
    return { committed: false, next: current };
  }
  const existing = current.pendingAttempts ?? [];
  const nextAttempts = existing.includes(normalizedAttempt)
    ? existing
    : [...existing, normalizedAttempt];
  return {
    committed: true,
    next: withPendingAttempts(
      { ...current, version: PROTOCOL_VERSION },
      nextAttempts,
    ),
  };
}

function computeRemoveAttempt(
  current: OriginSession | null,
  attemptId: string,
  expectedGeneration: string,
): { committed: boolean; next: OriginSession | null } {
  if (!current || current.generation !== expectedGeneration) {
    return { committed: false, next: current };
  }
  const normalizedAttempt = attemptId.toLowerCase();
  const existing = current.pendingAttempts ?? [];
  if (!existing.includes(normalizedAttempt)) {
    return { committed: false, next: current };
  }
  const remaining = existing.filter((id) => id !== normalizedAttempt);
  if (current.phase === "logout-pending" && !current.family && remaining.length === 0) {
    return {
      committed: true,
      next: {
        version: PROTOCOL_VERSION,
        phase: "closed",
        generation: current.generation,
      },
    };
  }
  return {
    committed: true,
    next: withPendingAttempts(
      { ...current, version: PROTOCOL_VERSION },
      remaining,
    ),
  };
}

function computePublishReplacement(
  current: OriginSession | null,
  expectedPriorGeneration: string,
  attemptId: string,
  newGeneration: string,
  newFamily: FamilyRef,
): { committed: boolean; next: OriginSession | null } {
  const normalizedAttempt = attemptId.toLowerCase();
  if (
    !current ||
    current.generation !== expectedPriorGeneration ||
    current.phase === "logout-pending" ||
    !(current.pendingAttempts ?? []).includes(normalizedAttempt)
  ) {
    return { committed: false, next: current };
  }
  return {
    committed: true,
    next: {
      version: PROTOCOL_VERSION,
      phase: "restorable",
      generation: newGeneration,
      family: newFamily,
    },
  };
}

function computeLogoutTransition(
  current: OriginSession | null,
  expectedGeneration: string | null,
  fallbackFamily?: FamilyRef,
): { accepted: boolean; next: OriginSession | null } {
  if (!current) {
    if (!fallbackFamily) {
      return { accepted: false, next: null };
    }
    const gen = expectedGeneration ?? createGenerationId();
    return {
      accepted: true,
      next: {
        version: PROTOCOL_VERSION,
        phase: "logout-pending",
        generation: gen,
        family: fallbackFamily,
      },
    };
  }

  if (
    expectedGeneration !== null &&
    current.generation !== expectedGeneration
  ) {
    // A newer generation has already started; old tab cannot close it.
    return { accepted: false, next: current };
  }

  const attempts = current.pendingAttempts ?? [];

  if (current.phase === "logout-pending") {
    return { accepted: true, next: current };
  }

  if (current.phase === "closed") {
    if (attempts.length > 0) {
      return {
        accepted: true,
        next: {
          version: PROTOCOL_VERSION,
          phase: "logout-pending",
          generation: current.generation,
          ...(fallbackFamily ? { family: fallbackFamily } : {}),
          pendingAttempts: attempts,
        },
      };
    }
    return { accepted: false, next: current };
  }

  if (current.phase === "restorable" || current.phase === "renewing") {
    return {
      accepted: true,
      next: withPendingAttempts(
        {
          version: PROTOCOL_VERSION,
          phase: "logout-pending",
          generation: current.generation,
          family: current.family,
        },
        attempts,
      ),
    };
  }

  if (current.phase === "sign-in-required") {
    const family = current.previousFamily ?? fallbackFamily;
    if (!family && attempts.length === 0) {
      return {
        accepted: true,
        next: {
          version: PROTOCOL_VERSION,
          phase: "closed",
          generation: current.generation,
        },
      };
    }
    return {
      accepted: true,
      next: withPendingAttempts(
        {
          version: PROTOCOL_VERSION,
          phase: "logout-pending",
          generation: current.generation,
          ...(family ? { family } : {}),
        },
        attempts,
      ),
    };
  }

  // phase === "opening"
  if (fallbackFamily || attempts.length > 0) {
    return {
      accepted: true,
      next: withPendingAttempts(
        {
          version: PROTOCOL_VERSION,
          phase: "logout-pending",
          generation: current.generation,
          ...(fallbackFamily ? { family: fallbackFamily } : {}),
        },
        attempts,
      ),
    };
  }
  return {
    accepted: true,
    next: {
      version: PROTOCOL_VERSION,
      phase: "closed",
      generation: current.generation,
    },
  };
}

function computeSettleLogoutTarget(
  current: OriginSession | null,
  expectedGeneration: string,
  target: LogoutTarget,
): { committed: boolean; next: OriginSession | null } {
  if (
    !current ||
    current.phase !== "logout-pending" ||
    current.generation !== expectedGeneration
  ) {
    return { committed: false, next: current };
  }

  let nextFamily = current.family;
  let nextAttempts = [...(current.pendingAttempts ?? [])];

  if (target.kind === "family") {
    if (nextFamily?.id.toLowerCase() === target.familyId.toLowerCase()) {
      nextFamily = undefined;
    }
  } else {
    const id = target.attemptId.toLowerCase();
    nextAttempts = nextAttempts.filter((a) => a !== id);
  }

  if (!nextFamily && nextAttempts.length === 0) {
    return {
      committed: true,
      next: {
        version: PROTOCOL_VERSION,
        phase: "closed",
        generation: current.generation,
      },
    };
  }

  return {
    committed: true,
    next: withPendingAttempts(
      {
        version: PROTOCOL_VERSION,
        phase: "logout-pending",
        generation: current.generation,
        ...(nextFamily ? { family: nextFamily } : {}),
      },
      nextAttempts,
    ),
  };
}

function matchesTransitionExpectation(
  current: OriginSession | null,
  expectedGeneration: string | null,
  expectedPhases: readonly OriginSession["phase"][],
): boolean {
  if (expectedGeneration === null) {
    return current === null;
  }
  return (
    current !== null &&
    current.generation === expectedGeneration &&
    expectedPhases.includes(current.phase)
  );
}

export function createInMemorySessionCoordinator(): BrowserSessionCoordinator {
  let current: OriginSession | null = null;
  let lockChain: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  function notify() {
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    isAvailable: true,
    read() {
      return Promise.resolve(current);
    },
    write(record) {
      current = normalizeOriginSession(record);
      notify();
      return Promise.resolve();
    },
    attachPendingAttempt(expectedGeneration, expectedPhases, attemptId) {
      const { committed, next } = computeAttachAttempt(
        current,
        expectedGeneration,
        expectedPhases,
        attemptId,
      );
      if (committed && next) {
        current = next;
        notify();
      }
      return Promise.resolve({ committed, record: current });
    },
    verifyAndDispatchAttempt(
      expectedGeneration,
      expectedPhases,
      attemptId,
      dispatchSync,
    ) {
      const normalizedAttempt = attemptId.toLowerCase();
      if (
        !current ||
        current.generation !== expectedGeneration ||
        current.phase === "logout-pending" ||
        !expectedPhases.includes(current.phase) ||
        !(current.pendingAttempts ?? []).includes(normalizedAttempt)
      ) {
        return Promise.resolve({ dispatched: false as const, record: current });
      }
      const promise = dispatchSync();
      return Promise.resolve({ dispatched: true as const, promise });
    },
    removePendingAttempt(attemptId, expectedGeneration) {
      const { committed, next } = computeRemoveAttempt(
        current,
        attemptId,
        expectedGeneration,
      );
      if (committed && next) {
        current = next;
        notify();
      }
      return Promise.resolve({ committed, record: current });
    },
    publishReplacement(
      expectedPriorGeneration,
      attemptId,
      newGeneration,
      newFamily,
    ) {
      const { committed, next } = computePublishReplacement(
        current,
        expectedPriorGeneration,
        attemptId,
        newGeneration,
        newFamily,
      );
      if (committed && next) {
        current = next;
        notify();
      }
      return Promise.resolve({ committed, record: current });
    },
    publishLogoutIntent(expectedGeneration, fallbackFamily) {
      const { accepted, next } = computeLogoutTransition(
        current,
        expectedGeneration,
        fallbackFamily,
      );
      if (accepted && next) {
        current = next;
        notify();
      }
      return Promise.resolve({ accepted, record: current });
    },
    settleLogoutTarget(expectedGeneration, target) {
      const { committed, next } = computeSettleLogoutTarget(
        current,
        expectedGeneration,
        target,
      );
      if (committed && next) {
        current = next;
        notify();
      }
      return Promise.resolve({ committed, record: current });
    },
    transition(expectedGeneration, expectedPhases, next) {
      if (
        !matchesTransitionExpectation(
          current,
          expectedGeneration,
          expectedPhases,
        )
      ) {
        return Promise.resolve({ committed: false, record: current });
      }
      const preservedAttempts =
        next.generation === current?.generation &&
        next.phase !== "closed" &&
        !next.pendingAttempts
          ? current?.pendingAttempts
          : next.pendingAttempts;
      current = normalizeOriginSession(
        withPendingAttempts(
          { ...next, version: PROTOCOL_VERSION },
          preservedAttempts,
        ),
      );
      notify();
      return Promise.resolve({ committed: true, record: current });
    },
    async withNetworkLock<T>(fn: () => Promise<T>): Promise<T> {
      let release!: () => void;
      const prev = lockChain;
      lockChain = new Promise<void>((resolve) => {
        release = resolve;
      });
      await prev;
      try {
        return await fn();
      } finally {
        release();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    close() {
      listeners.clear();
    },
  };
}

export function createUnavailableSessionCoordinator(): BrowserSessionCoordinator {
  const err = () =>
    Promise.reject(new Error("Browser session coordination is unavailable."));
  return {
    isAvailable: false,
    read: err,
    write: err,
    attachPendingAttempt: err,
    verifyAndDispatchAttempt: err,
    removePendingAttempt: err,
    publishReplacement: err,
    publishLogoutIntent: err,
    settleLogoutTarget: err,
    transition: err,
    withNetworkLock: err,
    subscribe() {
      return () => {};
    },
    close() {},
  };
}

function hasBrowserCoordinationApis(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.locks !== "undefined" &&
    typeof navigator.locks.request === "function" &&
    typeof globalThis.indexedDB !== "undefined" &&
    typeof globalThis.indexedDB.open === "function"
  );
}

function openSessionDbV2(onVersionChange: () => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const req = globalThis.indexedDB.open(DB_NAME, PROTOCOL_VERSION);

    req.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(
        new Error(
          "Các tab cũ đang chặn nâng cấp phiên. Vui lòng đóng hoặc tải lại các tab khác rồi thử lại.",
        ),
      );
    };

    req.onupgradeneeded = () => {
      const db = req.result;
      const tx = req.transaction;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
        return;
      }
      if (!tx) return;
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(RECORD_KEY);
      getReq.onsuccess = () => {
        const raw = getReq.result;
        if (raw === undefined || raw === null) {
          return;
        }
        const migrated = normalizeOriginSession(raw);
        if (!migrated) {
          tx.abort();
          return;
        }
        store.put(migrated, RECORD_KEY);
      };
    };

    req.onsuccess = () => {
      const db = req.result;
      if (settled) {
        db.close();
        return;
      }
      settled = true;
      db.onversionchange = () => {
        db.close();
        onVersionChange();
      };
      resolve(db);
    };

    req.onerror = () => {
      if (settled) return;
      settled = true;
      reject(req.error ?? new Error("Failed to open session IndexedDB v2."));
    };
  });
}

export function createBrowserSessionCoordinator(): BrowserSessionCoordinator {
  if (!hasBrowserCoordinationApis()) {
    return createUnavailableSessionCoordinator();
  }

  let cachedDb: IDBDatabase | null = null;
  let directOpenPromise: Promise<IDBDatabase> | null = null;
  let insideNetworkLock = false;
  let channel: BroadcastChannel | null = null;
  const listeners = new Set<() => void>();

  function notifyListeners() {
    for (const listener of listeners) {
      listener();
    }
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = () => {
        notifyListeners();
      };
    } catch {
      channel = null;
    }
  }

  function openDbUnlocked(): Promise<IDBDatabase> {
    if (cachedDb) {
      return Promise.resolve(cachedDb);
    }
    if (!directOpenPromise) {
      directOpenPromise = openSessionDbV2(() => {
        cachedDb = null;
        directOpenPromise = null;
        notifyListeners();
      })
        .then((opened) => {
          cachedDb = opened;
          return opened;
        })
        .catch((err) => {
          directOpenPromise = null;
          throw err;
        });
    }
    return directOpenPromise;
  }

  function getDb(): Promise<IDBDatabase> {
    if (cachedDb) {
      return Promise.resolve(cachedDb);
    }
    if (insideNetworkLock) {
      return openDbUnlocked();
    }
    return navigator.locks.request(LOCK_NAME, { mode: "exclusive" }, () =>
      openDbUnlocked(),
    ) as unknown as Promise<IDBDatabase>;
  }

  function broadcast(record: OriginSession) {
    if (!channel) return;
    const message: BroadcastNotification = {
      type: "state-changed",
      generation: record.generation,
      phase: record.phase,
    };
    try {
      channel.postMessage(message);
    } catch {
      // Ignore closed channel errors during teardown.
    }
  }

  function readAndValidateRaw(raw: unknown): OriginSession | null {
    if (raw === undefined || raw === null) return null;
    const parsed = normalizeOriginSession(raw);
    if (!parsed) {
      throw new Error("Unreadable origin session journal record.");
    }
    return parsed;
  }

  async function runReadWrite<T>(
    mutator: (current: OriginSession | null) => {
      readonly write?: OriginSession;
      readonly result: T;
    },
  ): Promise<T> {
    const db = await getDb();
    let written: OriginSession | undefined;
    const outcome = await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(RECORD_KEY);
      let result!: T;

      getReq.onsuccess = () => {
        try {
          const current = readAndValidateRaw(getReq.result);
          const next = mutator(current);
          result = next.result;
          if (next.write) {
            written = next.write;
            store.put(next.write, RECORD_KEY);
          }
        } catch (err) {
          tx.abort();
          reject(err);
        }
      };
      getReq.onerror = () =>
        reject(getReq.error ?? new Error("Failed to read session record."));
      tx.oncomplete = () => resolve(result);
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to commit session transaction."));
      tx.onabort = () =>
        reject(tx.error ?? new Error("Session transaction aborted."));
    });

    if (written) {
      broadcast(written);
    }
    return outcome;
  }

  return {
    isAvailable: true,
    async read(): Promise<OriginSession | null> {
      const db = await getDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(RECORD_KEY);
        req.onsuccess = () => {
          try {
            resolve(readAndValidateRaw(req.result));
          } catch (err) {
            reject(err);
          }
        };
        req.onerror = () =>
          reject(req.error ?? new Error("Failed to read session record."));
      });
    },
    async write(record: OriginSession): Promise<void> {
      const normalized = normalizeOriginSession(record);
      if (!normalized) {
        throw new Error("Cannot write invalid session record.");
      }
      await runReadWrite(() => ({ write: normalized, result: undefined }));
    },
    attachPendingAttempt(expectedGeneration, expectedPhases, attemptId) {
      return runReadWrite<{
        readonly committed: boolean;
        readonly record: OriginSession | null;
      }>((current) => {
        const { committed, next } = computeAttachAttempt(
          current,
          expectedGeneration,
          expectedPhases,
          attemptId,
        );
        return committed && next
          ? { write: next, result: { committed: true, record: next } }
          : { result: { committed: false, record: current } };
      });
    },
    async verifyAndDispatchAttempt<T>(
      expectedGeneration: string,
      expectedPhases: readonly OriginSession["phase"][],
      attemptId: string,
      dispatchSync: () => Promise<T>,
    ): Promise<
      | { readonly dispatched: true; readonly promise: Promise<T> }
      | { readonly dispatched: false; readonly record: OriginSession | null }
    > {
      const db = await getDb();
      const normalizedAttempt = attemptId.toLowerCase();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(RECORD_KEY);
        let outcome:
          | { readonly dispatched: true; readonly promise: Promise<T> }
          | { readonly dispatched: false; readonly record: OriginSession | null } = {
          dispatched: false,
          record: null,
        };

        getReq.onsuccess = () => {
          try {
            const current = readAndValidateRaw(getReq.result);
            if (
              !current ||
              current.generation !== expectedGeneration ||
              current.phase === "logout-pending" ||
              !expectedPhases.includes(current.phase) ||
              !(current.pendingAttempts ?? []).includes(normalizedAttempt)
            ) {
              outcome = { dispatched: false, record: current };
              return;
            }
            // Synchronous dispatch while holding the readwrite store lock against peer close writes.
            const promise = dispatchSync();
            outcome = { dispatched: true, promise };
          } catch (err) {
            tx.abort();
            reject(err);
          }
        };
        getReq.onerror = () =>
          reject(getReq.error ?? new Error("Failed to verify attempt before dispatch."));
        tx.oncomplete = () => resolve(outcome);
        tx.onerror = () =>
          reject(tx.error ?? new Error("Failed to verify attempt dispatch transaction."));
        tx.onabort = () =>
          reject(tx.error ?? new Error("Attempt dispatch verification aborted."));
      });
    },
    removePendingAttempt(attemptId, expectedGeneration) {
      return runReadWrite<{
        readonly committed: boolean;
        readonly record: OriginSession | null;
      }>((current) => {
        const { committed, next } = computeRemoveAttempt(
          current,
          attemptId,
          expectedGeneration,
        );
        return committed && next
          ? { write: next, result: { committed: true, record: next } }
          : { result: { committed: false, record: current } };
      });
    },
    publishReplacement(
      expectedPriorGeneration,
      attemptId,
      newGeneration,
      newFamily,
    ) {
      return runReadWrite<{
        readonly committed: boolean;
        readonly record: OriginSession | null;
      }>((current) => {
        const { committed, next } = computePublishReplacement(
          current,
          expectedPriorGeneration,
          attemptId,
          newGeneration,
          newFamily,
        );
        return committed && next
          ? { write: next, result: { committed: true, record: next } }
          : { result: { committed: false, record: current } };
      });
    },
    publishLogoutIntent(expectedGeneration, fallbackFamily) {
      return runReadWrite<{
        readonly accepted: boolean;
        readonly record: OriginSession | null;
      }>((current) => {
        const { accepted, next } = computeLogoutTransition(
          current,
          expectedGeneration,
          fallbackFamily,
        );
        return accepted && next
          ? { write: next, result: { accepted: true, record: next } }
          : { result: { accepted, record: current } };
      });
    },
    settleLogoutTarget(expectedGeneration, target) {
      return runReadWrite<{
        readonly committed: boolean;
        readonly record: OriginSession | null;
      }>((current) => {
        const { committed, next } = computeSettleLogoutTarget(
          current,
          expectedGeneration,
          target,
        );
        return committed && next
          ? { write: next, result: { committed: true, record: next } }
          : { result: { committed: false, record: current } };
      });
    },
    transition(expectedGeneration, expectedPhases, next) {
      return runReadWrite<{
        readonly committed: boolean;
        readonly record: OriginSession | null;
      }>((current) => {
        if (
          !matchesTransitionExpectation(
            current,
            expectedGeneration,
            expectedPhases,
          )
        ) {
          return { result: { committed: false, record: current } };
        }
        const preservedAttempts =
          next.generation === current?.generation &&
          next.phase !== "closed" &&
          !next.pendingAttempts
            ? current?.pendingAttempts
            : next.pendingAttempts;
        const normalized = normalizeOriginSession(
          withPendingAttempts(
            { ...next, version: PROTOCOL_VERSION },
            preservedAttempts,
          ),
        );
        if (!normalized) {
          throw new Error("Invalid session transition payload.");
        }
        return {
          write: normalized,
          result: { committed: true, record: normalized },
        };
      });
    },
    async withNetworkLock<T>(fn: () => Promise<T>): Promise<T> {
      return navigator.locks.request(LOCK_NAME, { mode: "exclusive" }, async () => {
        insideNetworkLock = true;
        try {
          return await fn();
        } finally {
          insideNetworkLock = false;
        }
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    close() {
      listeners.clear();
      if (channel) {
        channel.close();
        channel = null;
      }
      if (cachedDb) {
        cachedDb.close();
        cachedDb = null;
      }
      if (directOpenPromise) {
        void directOpenPromise.then((db) => db.close()).catch(() => {});
        directOpenPromise = null;
      }
    },
  };
}

export function createDefaultSessionCoordinator(): BrowserSessionCoordinator {
  if (import.meta.env.MODE === "test") {
    return createInMemorySessionCoordinator();
  }
  return createBrowserSessionCoordinator();
}
