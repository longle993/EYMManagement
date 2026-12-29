import { useSyncExternalStore } from "react";
import { getAccountCatechistLinkState } from "./accessSchema";
import type { WebAccessSession } from "./accessSession";
import type { AccessUserSummary } from "./accessTypes";

export type AccountLinkOperationKind = "link" | "unlink";

export interface UncertainAccountLinkOp {
  readonly kind: AccountLinkOperationKind;
  readonly userId: string;
  readonly username: string;
  readonly catechistId: string;
}

export type ReconcileOutcome =
  | { readonly status: "stale_generation" }
  | {
      readonly status: "unverified";
      readonly reason: "reload_failed" | "missing_row" | "unverified_state";
    }
  | { readonly status: "verified_applied" }
  | { readonly status: "verified_changed"; readonly actualCatechistId: string }
  | { readonly status: "verified_retryable" };

export type MutationVerificationOutcome =
  | { readonly status: "stale_generation" }
  | {
      readonly status: "pending";
      readonly reason: "reload_failed" | "missing_row" | "unverified_state";
    }
  | { readonly status: "verified_applied" }
  | {
      readonly status: "verified_differing";
      readonly actualStatus: "linked" | "unlinked";
      readonly actualCatechistId: string | null;
    };

export interface AccountLinkGuardSnapshot {
  readonly generation: number;
  readonly uncertainOps: readonly UncertainAccountLinkOp[];
  readonly pendingVerificationUserIds: ReadonlySet<string>;
}

interface SessionGuardStore {
  generation: number;
  uncertainOps: Map<string, UncertainAccountLinkOp>;
  pendingVerificationUserIds: Set<string>;
  snapshot: AccountLinkGuardSnapshot;
  listeners: Set<() => void>;
}

const stores = new WeakMap<WebAccessSession, SessionGuardStore>();

function opKey(
  kind: AccountLinkOperationKind,
  userId: string,
  catechistId: string,
): string {
  return `${kind}:${userId}:${catechistId.trim().toLowerCase()}`;
}

function buildSnapshot(store: SessionGuardStore): AccountLinkGuardSnapshot {
  return {
    generation: store.generation,
    uncertainOps: Array.from(store.uncertainOps.values()),
    pendingVerificationUserIds: new Set(store.pendingVerificationUserIds),
  };
}

function notify(store: SessionGuardStore) {
  store.snapshot = buildSnapshot(store);
  for (const listener of store.listeners) {
    listener();
  }
}

function syncStoreToLiveGeneration(
  session: WebAccessSession,
): SessionGuardStore {
  const liveGeneration = session.state().generation;
  const store = stores.get(session);
  if (!store) {
    const created: SessionGuardStore = {
      generation: liveGeneration,
      uncertainOps: new Map(),
      pendingVerificationUserIds: new Set(),
      snapshot: {
        generation: liveGeneration,
        uncertainOps: [],
        pendingVerificationUserIds: new Set(),
      },
      listeners: new Set(),
    };
    stores.set(session, created);
    session.subscribe(() => {
      const nextGeneration = session.state().generation;
      if (created.generation !== nextGeneration) {
        created.generation = nextGeneration;
        created.uncertainOps.clear();
        created.pendingVerificationUserIds.clear();
        notify(created);
      }
    });
    return created;
  }

  if (store.generation !== liveGeneration) {
    store.generation = liveGeneration;
    store.uncertainOps.clear();
    store.pendingVerificationUserIds.clear();
    store.snapshot = buildSnapshot(store);
  }
  return store;
}

function isLiveGeneration(
  session: WebAccessSession,
  expectedGeneration: number,
): boolean {
  return session.state().generation === expectedGeneration;
}

function isLiveAdminGeneration(
  session: WebAccessSession,
  expectedGeneration: number,
): boolean {
  const live = session.state();
  return live.generation === expectedGeneration && live.isAdministrator;
}

export function useAccountLinkGuard(
  session: WebAccessSession,
  generation?: number,
): AccountLinkGuardSnapshot {
  void generation;
  const store = syncStoreToLiveGeneration(session);
  return useSyncExternalStore(
    (listener) => {
      store.listeners.add(listener);
      return () => {
        store.listeners.delete(listener);
      };
    },
    () => syncStoreToLiveGeneration(session).snapshot,
    () => syncStoreToLiveGeneration(session).snapshot,
  );
}

export function clearAccountLinkGuard(
  session: WebAccessSession,
  expectedGeneration: number,
) {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return;
  }
  const store = syncStoreToLiveGeneration(session);
  if (
    store.uncertainOps.size === 0 &&
    store.pendingVerificationUserIds.size === 0
  ) {
    return;
  }
  store.uncertainOps.clear();
  store.pendingVerificationUserIds.clear();
  notify(store);
}

export function hasUncertainAccountLinkOp(
  session: WebAccessSession,
  expectedGeneration: number,
  kind: AccountLinkOperationKind,
  userId: string,
  catechistId: string,
): boolean {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return false;
  }
  const store = syncStoreToLiveGeneration(session);
  return store.uncertainOps.has(opKey(kind, userId, catechistId));
}

export function hasPendingVerificationUser(
  session: WebAccessSession,
  expectedGeneration: number,
  userId: string,
): boolean {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return false;
  }
  const store = syncStoreToLiveGeneration(session);
  return store.pendingVerificationUserIds.has(userId);
}

export function hasAnyPendingVerification(
  session: WebAccessSession,
  expectedGeneration: number,
): boolean {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return false;
  }
  const store = syncStoreToLiveGeneration(session);
  return store.pendingVerificationUserIds.size > 0;
}

export function recordUncertainAccountLinkOp(
  session: WebAccessSession,
  expectedGeneration: number,
  op: UncertainAccountLinkOp,
) {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return;
  }
  const store = syncStoreToLiveGeneration(session);
  const normalizedOp: UncertainAccountLinkOp = {
    ...op,
    catechistId: op.catechistId.trim().toLowerCase(),
  };
  store.uncertainOps.set(
    opKey(normalizedOp.kind, normalizedOp.userId, normalizedOp.catechistId),
    normalizedOp,
  );
  notify(store);
}

export function clearUncertainAccountLinkOp(
  session: WebAccessSession,
  expectedGeneration: number,
  kind: AccountLinkOperationKind,
  userId: string,
  catechistId: string,
) {
  if (!isLiveAdminGeneration(session, expectedGeneration)) {
    return;
  }
  const store = syncStoreToLiveGeneration(session);
  if (store.uncertainOps.delete(opKey(kind, userId, catechistId))) {
    notify(store);
  }
}

export function recordPendingVerificationUser(
  session: WebAccessSession,
  expectedGeneration: number,
  userId: string,
) {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return;
  }
  const store = syncStoreToLiveGeneration(session);
  if (!store.pendingVerificationUserIds.has(userId)) {
    store.pendingVerificationUserIds.add(userId);
    notify(store);
  }
}

export function verifyCompletedMutationWithUsers(
  session: WebAccessSession,
  expectedGeneration: number,
  kind: AccountLinkOperationKind,
  userId: string,
  submittedCatechistId: string,
  reloadedUsers: readonly AccessUserSummary[] | null,
): MutationVerificationOutcome {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return { status: "stale_generation" };
  }

  if (!reloadedUsers || !session.state().isAdministrator) {
    recordPendingVerificationUser(session, expectedGeneration, userId);
    return { status: "pending", reason: "reload_failed" };
  }

  const updated = reloadedUsers.find((item) => item.id === userId);
  if (!updated) {
    recordPendingVerificationUser(session, expectedGeneration, userId);
    return { status: "pending", reason: "missing_row" };
  }

  const linkState = getAccountCatechistLinkState(updated);
  if (linkState.status === "unverified") {
    recordPendingVerificationUser(session, expectedGeneration, userId);
    return { status: "pending", reason: "unverified_state" };
  }

  const store = syncStoreToLiveGeneration(session);
  if (store.pendingVerificationUserIds.delete(userId)) {
    notify(store);
  }

  const normalizedId = submittedCatechistId.trim().toLowerCase();
  if (kind === "link") {
    if (
      linkState.status === "linked" &&
      linkState.catechistId === normalizedId
    ) {
      return { status: "verified_applied" };
    }
    return {
      status: "verified_differing",
      actualStatus: linkState.status,
      actualCatechistId: linkState.catechistId,
    };
  }

  if (linkState.status === "unlinked") {
    return { status: "verified_applied" };
  }
  return {
    status: "verified_differing",
    actualStatus: "linked",
    actualCatechistId: linkState.catechistId,
  };
}

export function reconcileUncertainOpWithUsers(
  session: WebAccessSession,
  expectedGeneration: number,
  op: UncertainAccountLinkOp,
  reloadedUsers: readonly AccessUserSummary[] | null,
): ReconcileOutcome {
  if (!isLiveGeneration(session, expectedGeneration)) {
    return { status: "stale_generation" };
  }

  if (!reloadedUsers || !session.state().isAdministrator) {
    return { status: "unverified", reason: "reload_failed" };
  }

  const updated = reloadedUsers.find((item) => item.id === op.userId);
  if (!updated) {
    return { status: "unverified", reason: "missing_row" };
  }

  const linkState = getAccountCatechistLinkState(updated);
  if (linkState.status === "unverified") {
    return { status: "unverified", reason: "unverified_state" };
  }

  const store = syncStoreToLiveGeneration(session);
  const normalizedId = op.catechistId.trim().toLowerCase();
  const key = opKey(op.kind, op.userId, normalizedId);
  const removedOp = store.uncertainOps.delete(key);
  const removedPending = store.pendingVerificationUserIds.delete(op.userId);
  if (removedOp || removedPending) {
    notify(store);
  }

  if (op.kind === "link") {
    if (
      linkState.status === "linked" &&
      linkState.catechistId === normalizedId
    ) {
      return { status: "verified_applied" };
    }
    if (linkState.status === "linked") {
      return {
        status: "verified_changed",
        actualCatechistId: linkState.catechistId,
      };
    }
    return { status: "verified_retryable" };
  }

  if (linkState.status === "unlinked") {
    return { status: "verified_applied" };
  }
  if (linkState.catechistId !== normalizedId) {
    return {
      status: "verified_changed",
      actualCatechistId: linkState.catechistId,
    };
  }
  return { status: "verified_retryable" };
}

export function reconcileGuardWithUsers(
  session: WebAccessSession,
  expectedGeneration: number,
  reloadedUsers: readonly AccessUserSummary[],
) {
  if (!isLiveAdminGeneration(session, expectedGeneration)) {
    return;
  }
  const store = syncStoreToLiveGeneration(session);
  const byId = new Map<string, AccessUserSummary>();
  for (const user of reloadedUsers) {
    byId.set(user.id, user);
  }

  let changed = false;

  for (const [key, op] of Array.from(store.uncertainOps.entries())) {
    const updated = byId.get(op.userId);
    if (!updated) continue;
    const linkState = getAccountCatechistLinkState(updated);
    if (linkState.status === "unverified") continue;
    store.uncertainOps.delete(key);
    changed = true;
  }

  for (const userId of Array.from(store.pendingVerificationUserIds)) {
    const updated = byId.get(userId);
    if (!updated) continue;
    const linkState = getAccountCatechistLinkState(updated);
    if (linkState.status === "unverified") continue;
    store.pendingVerificationUserIds.delete(userId);
    changed = true;
  }

  if (changed) {
    notify(store);
  }
}
