import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Link2, Plus, Search, Unlink2, UserMinus, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createCatechistLookupApi,
  type CatechistLookupApi,
  type CatechistLookupOption,
} from "@/features/catechists";
import { AccountCatechistDialog } from "./AccountCatechistDialog";
import { AccountCreateDialog } from "./AccountCreateDialog";
import { useAccessSession, useAccessState } from "./AccessProvider";
import {
  clearUncertainAccountLinkOp,
  hasAnyPendingVerification,
  hasPendingVerificationUser,
  hasUncertainAccountLinkOp,
  reconcileGuardWithUsers,
  reconcileUncertainOpWithUsers,
  recordPendingVerificationUser,
  recordUncertainAccountLinkOp,
  useAccountLinkGuard,
  verifyCompletedMutationWithUsers,
  type UncertainAccountLinkOp,
} from "./accountLinkGuard";
import { AssignRoleDialog } from "./AssignRoleDialog";
import { ResetPasswordDialog } from "./ResetPasswordDialog";
import { getAccountCatechistLinkState, sameAccessName } from "./accessSchema";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type { AccessRoleSummary, AccessUserSummary } from "./accessTypes";
import { hasCatechistViewPermission } from "./permissions";

const PAGE_SIZE = 25;

interface UnlinkTarget {
  readonly userId: string;
  readonly username: string;
  readonly catechistId: string;
}

type AccountAction = {
  account: AccessUserSummary;
  generation: number;
  trigger: HTMLButtonElement;
} & (
  | { kind: "reset" | "retire" }
  | { kind: "remove-role"; role: AccessRoleSummary }
);

interface UsersQueryResult {
  readonly items: readonly AccessUserSummary[];
  readonly totalCount: number;
  readonly fetchSeq: number;
  readonly generation: number;
  readonly accessRevision: number;
  readonly q: string;
  readonly page: number;
}

function combineSignals(a: AbortSignal, b?: AbortSignal): AbortSignal {
  if (!b) return a;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([a, b]);
  }
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (a.aborted || b.aborted) {
    controller.abort();
    return controller.signal;
  }
  a.addEventListener("abort", abort, { once: true });
  b.addEventListener("abort", abort, { once: true });
  return controller.signal;
}

export function AccountsWorkspace({
  service = defaultAccessService,
  catechistLookup,
}: {
  service?: AccessService;
  catechistLookup?: CatechistLookupApi;
}) {
  const session = useAccessSession();
  const state = useAccessState();
  const queryClient = useQueryClient();
  const guard = useAccountLinkGuard(session, state.generation);

  const resolvedCatechistLookup = useMemo(
    () => catechistLookup ?? createCatechistLookupApi(session),
    [catechistLookup, session],
  );
  const canViewCatechists = hasCatechistViewPermission(state.permissions);
  const canManageAccounts = state.isAdministrator;

  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [knownTotalCount, setKnownTotalCount] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [accountAction, setAccountAction] = useState<AccountAction | null>(null);
  const [actionError, setActionError] = useState<string>();
  const [actionUnconfirmed, setActionUnconfirmed] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const pendingAction = useRef<AccountAction | null>(null);
  const [assignTarget, setAssignTarget] = useState<AccessUserSummary | null>(
    null,
  );
  const [linkTarget, setLinkTarget] = useState<AccessUserSummary | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<UnlinkTarget | null>(null);
  const [unlinkPending, setUnlinkPending] = useState(false);
  const [unlinkReconciling, setUnlinkReconciling] = useState(false);
  const [unlinkInvalidated, setUnlinkInvalidated] = useState(false);
  const [unlinkError, setUnlinkError] = useState<string | null>(null);
  const [pendingVerificationMessage, setPendingVerificationMessage] = useState<
    string | null
  >(null);

  const pagingContainerRef = useRef<HTMLDivElement>(null);
  const lastPagingTriggerRef = useRef<"prev" | "next" | null>(null);
  const unlinkRequestIdRef = useRef(0);
  const unlinkReconcileRequestIdRef = useRef(0);
  const usersFetchSeqRef = useRef(0);
  const lastReconciledFetchSeqRef = useRef(0);
  const trimmedSearch = searchText.trim();
  const currentQueryParamsRef = useRef({ q: trimmedSearch, page });

  useEffect(() => {
    currentQueryParamsRef.current = { q: trimmedSearch, page };
  }, [trimmedSearch, page]);

  useEffect(() => {
    if (!canViewCatechists) {
      void queryClient.cancelQueries({ queryKey: ["catechists", "lookup"] });
      queryClient.removeQueries({ queryKey: ["catechists", "lookup"] });
    }
  }, [canViewCatechists, queryClient]);

  useEffect(() => {
    if (!canManageAccounts) {
      unlinkRequestIdRef.current += 1;
      unlinkReconcileRequestIdRef.current += 1;
      setCreateOpen(false);
      setAssignTarget(null);
      setLinkTarget(null);
      setUnlinkTarget(null);
      setUnlinkPending(false);
      setUnlinkReconciling(false);
      setUnlinkError(null);
      setUnlinkInvalidated(false);
      setPendingVerificationMessage(null);
      void queryClient.cancelQueries({ queryKey: ["access", "users"] });
      queryClient.removeQueries({ queryKey: ["access", "users"] });
      void queryClient.cancelQueries({ queryKey: ["catechists", "lookup"] });
    }
  }, [canManageAccounts, queryClient]);

  useEffect(() => {
    unlinkRequestIdRef.current += 1;
    unlinkReconcileRequestIdRef.current += 1;
    lastReconciledFetchSeqRef.current = usersFetchSeqRef.current;
    setCreateOpen(false);
    setAssignTarget(null);
    setLinkTarget(null);
    setUnlinkTarget(null);
    setUnlinkPending(false);
    setUnlinkReconciling(false);
    setUnlinkInvalidated(false);
    setUnlinkError(null);
    setPendingVerificationMessage(null);
  }, [state.generation]);

  useEffect(() => {
    setKnownTotalCount(0);
  }, [searchText, state.generation]);

  async function fetchUsersPage(
    expectedGeneration: number,
    expectedAccessRevision: number,
    q: string,
    targetPage: number,
    querySignal?: AbortSignal,
  ) {
    const liveBefore = session.state();
    if (
      liveBefore.generation !== expectedGeneration ||
      liveBefore.accessRevision !== expectedAccessRevision ||
      !liveBefore.isAdministrator ||
      querySignal?.aborted
    ) {
      throw new AccessServiceError("cancelled");
    }
    const data = await session.withToken((token, tokenSignal) =>
      service.listUsers(
        token,
        { q: q || undefined, page: targetPage, pageSize: PAGE_SIZE },
        { signal: combineSignals(tokenSignal, querySignal) },
      ),
    );
    const liveAfter = session.state();
    if (
      querySignal?.aborted ||
      liveAfter.generation !== expectedGeneration ||
      liveAfter.accessRevision !== expectedAccessRevision ||
      !liveAfter.isAdministrator
    ) {
      throw new AccessServiceError("cancelled");
    }
    const seq = ++usersFetchSeqRef.current;
    return {
      ...data,
      fetchSeq: seq,
      generation: expectedGeneration,
      accessRevision: expectedAccessRevision,
      q,
      page: targetPage,
    } satisfies UsersQueryResult;
  }

  const usersQuery = useQuery({
    queryKey: [
      "access",
      "users",
      state.generation,
      state.accessRevision,
      trimmedSearch,
      page,
    ],
    enabled: canManageAccounts,
    queryFn: ({ signal }) =>
      fetchUsersPage(
        state.generation,
        state.accessRevision,
        trimmedSearch,
        page,
        signal,
      ),
  });

  useEffect(() => {
    if (!canManageAccounts || !usersQuery.data) {
      return;
    }
    setKnownTotalCount(usersQuery.data.totalCount);
    const live = session.state();
    const fetched = usersQuery.data;
    if (
      !usersQuery.isError &&
      !usersQuery.isFetching &&
      live.generation === state.generation &&
      live.accessRevision === state.accessRevision &&
      live.isAdministrator &&
      fetched.fetchSeq > lastReconciledFetchSeqRef.current &&
      fetched.generation === state.generation &&
      fetched.accessRevision === state.accessRevision &&
      fetched.q === trimmedSearch &&
      fetched.page === page
    ) {
      lastReconciledFetchSeqRef.current = fetched.fetchSeq;
      reconcileGuardWithUsers(session, state.generation, fetched.items);
      if (!hasAnyPendingVerification(session, state.generation)) {
        setPendingVerificationMessage(null);
      }
    }
  }, [
    canManageAccounts,
    page,
    session,
    state.accessRevision,
    state.generation,
    trimmedSearch,
    usersQuery.data,
    usersQuery.dataUpdatedAt,
    usersQuery.isError,
    usersQuery.isFetching,
  ]);

  const items = useMemo(
    () => usersQuery.data?.items ?? [],
    [usersQuery.data?.items],
  );
  const totalCount = usersQuery.data?.totalCount ?? knownTotalCount;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  useEffect(() => {
    if (usersQuery.data && page > totalPages) setPage(totalPages);
  }, [page, totalPages, usersQuery.data]);
  const prevPageDisabled = !usersQuery.isFetching && page <= 1;
  const nextPageDisabled = !usersQuery.isFetching && page >= totalPages;

  useEffect(() => {
    if (usersQuery.isFetching) return;
    const trigger = lastPagingTriggerRef.current;
    if (!trigger) return;
    lastPagingTriggerRef.current = null;
    if (trigger === "next" && nextPageDisabled) {
      pagingContainerRef.current
        ?.querySelector<HTMLButtonElement>('[data-paging-action="prev"]')
        ?.focus();
    } else if (trigger === "prev" && prevPageDisabled) {
      pagingContainerRef.current
        ?.querySelector<HTMLButtonElement>('[data-paging-action="next"]')
        ?.focus();
    }
  }, [usersQuery.isFetching, prevPageDisabled, nextPageDisabled]);

  const visibleLinkedCatechistIds = useMemo(() => {
    if (!canViewCatechists) return [];
    const unique = new Set<string>();
    for (const account of items) {
      const linkState = getAccountCatechistLinkState(account);
      if (linkState.status === "linked") {
        unique.add(linkState.catechistId);
      }
    }
    return Array.from(unique).sort();
  }, [canViewCatechists, items]);

  const catechistLookupQueries = useQueries({
    queries: visibleLinkedCatechistIds.map((catechistId) => ({
      queryKey: [
        "catechists",
        "lookup",
        "by-id",
        state.generation,
        state.accessRevision,
        canViewCatechists,
        catechistId,
      ],
      enabled: canManageAccounts && canViewCatechists,
      retry: false,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        resolvedCatechistLookup.getById(catechistId, signal),
    })),
  });

  const resolvedCatechistsById = useMemo(() => {
    const map = new Map<string, CatechistLookupOption>();
    if (!canViewCatechists) {
      return map;
    }
    visibleLinkedCatechistIds.forEach((id, index) => {
      const query = catechistLookupQueries[index];
      if (query && !query.isError && query.data) {
        map.set(id, query.data);
      }
    });
    return map;
  }, [canViewCatechists, visibleLinkedCatechistIds, catechistLookupQueries]);

  async function refreshUsers() {
    await queryClient.invalidateQueries({ queryKey: ["access", "users"] });
  }

  function openAccountAction(action: AccountAction) {
    setActionError(undefined);
    setActionUnconfirmed(false);
    setActionPending(false);
    setAccountAction(action);
  }

  async function confirmAccountAction(action: AccountAction) {
    if (pendingAction.current || actionUnconfirmed || action.kind === "reset") return;
    const { account, generation } = action;
    const self = sameAccessName(session.state().username, account.username);
    pendingAction.current = action;
    setActionPending(true);
    setActionError(undefined);
    try {
      await session.withToken((token, signal) => {
        const live = session.state();
        if (live.generation !== generation || !live.isAdministrator) {
          throw new AccessServiceError("cancelled");
        }
        if (action.kind === "remove-role" && service.removeRole) {
          return service.removeRole(token, account.id, action.role.id, { signal });
        }
        if (action.kind === "retire" && service.retireAccount) {
          return service.retireAccount(token, account.id, { signal });
        }
        throw new AccessServiceError("unavailable");
      });
      if (session.state().generation !== generation) return;
      setAccountAction(null);
      if (self && action.kind === "retire") {
        void session.signOut(generation);
        return;
      }
      const reverified = self && action.kind === "remove-role"
        ? session.reverifyAfterAccessWrite?.(generation)
        : undefined;
      await queryClient.invalidateQueries({ queryKey: ["access"] });
      await reverified;
      if (session.state().generation === generation) {
        toast.success(action.kind === "retire" ? "Đã ngừng sử dụng tài khoản." : "Đã gỡ vai trò.");
      }
    } catch (error) {
      if (session.state().generation !== generation) return;
      if (
        error instanceof AccessServiceError &&
        error.kind === "last_active_administrator"
      ) {
        setAccountAction(null);
        setActionError(undefined);
        toast.error(error.message);
        return;
      }
      const unknown = !(error instanceof AccessServiceError) ||
        error.kind === "unavailable" || error.kind === "cancelled";
      setActionError(
        unknown ? "Chưa thể xác nhận thay đổi. Vui lòng tải lại và kiểm tra tài khoản."
          : error.message,
      );
      if (unknown) {
        setActionUnconfirmed(true);
        if (self) {
          toast.warning("Chưa thể xác nhận thay đổi. Đang xác minh lại quyền truy cập.");
          await session.reverifyAfterAccessWrite?.(generation);
        }
        if (session.state().generation === generation && session.state().isAdministrator) {
          await refreshUsersWithResult(generation);
        }
      }
    } finally {
      pendingAction.current = null;
      setActionPending(false);
    }
  }

  async function refreshUsersWithResult(
    expectedGeneration = session.state().generation,
  ): Promise<readonly AccessUserSummary[] | null> {
    const liveStart = session.state();
    if (
      liveStart.generation !== expectedGeneration ||
      !liveStart.isAdministrator
    ) {
      return null;
    }
    const capturedAccessRevision = liveStart.accessRevision;
    const capturedQ = currentQueryParamsRef.current.q;
    const capturedPage = currentQueryParamsRef.current.page;
    const targetQueryKey = [
      "access",
      "users",
      expectedGeneration,
      capturedAccessRevision,
      capturedQ,
      capturedPage,
    ] as const;

    await queryClient.invalidateQueries({
      queryKey: ["access", "users"],
      refetchType: "none",
    });
    await queryClient.cancelQueries({
      queryKey: targetQueryKey,
      exact: true,
    });
    const liveBeforeFetch = session.state();
    if (
      liveBeforeFetch.generation !== expectedGeneration ||
      liveBeforeFetch.accessRevision !== capturedAccessRevision ||
      !liveBeforeFetch.isAdministrator
    ) {
      return null;
    }

    const seqBefore = usersFetchSeqRef.current;
    let fetched;
    try {
      fetched = await queryClient.fetchQuery({
        queryKey: targetQueryKey,
        staleTime: 0,
        retry: false,
        queryFn: ({ signal }) =>
          fetchUsersPage(
            expectedGeneration,
            capturedAccessRevision,
            capturedQ,
            capturedPage,
            signal,
          ),
      });
    } catch {
      return null;
    }

    const liveAfterFetch = session.state();
    if (
      liveAfterFetch.generation !== expectedGeneration ||
      liveAfterFetch.accessRevision !== capturedAccessRevision ||
      !liveAfterFetch.isAdministrator
    ) {
      return null;
    }

    if (
      fetched.fetchSeq <= seqBefore ||
      fetched.generation !== expectedGeneration ||
      fetched.accessRevision !== capturedAccessRevision ||
      fetched.q !== capturedQ ||
      fetched.page !== capturedPage
    ) {
      return null;
    }

    lastReconciledFetchSeqRef.current = fetched.fetchSeq;
    reconcileGuardWithUsers(session, expectedGeneration, fetched.items);
    if (!hasAnyPendingVerification(session, expectedGeneration)) {
      setPendingVerificationMessage(null);
    }
    return fetched.items;
  }

  function restoreRowTriggerFocus(userId?: string) {
    if (userId) {
      const trigger = document.getElementById(
        `account-catechist-trigger-${userId}`,
      );
      if (trigger) {
        trigger.focus();
        return;
      }
    }
    document.getElementById("create-account-trigger")?.focus();
  }

  async function handleLinked(
    user: AccessUserSummary,
    catechistId: string,
    catechistLabel?: string,
    capturedGeneration = session.state().generation,
    capturedAccessRevision = session.state().accessRevision,
  ) {
    const liveStart = session.state();
    if (
      liveStart.generation !== capturedGeneration ||
      !liveStart.isAdministrator ||
      liveStart.accessRevision !== capturedAccessRevision
    ) {
      if (liveStart.generation === capturedGeneration) {
        recordPendingVerificationUser(session, capturedGeneration, user.id);
      }
      return;
    }
    const reloadAccessRevision = liveStart.accessRevision;
    const reloaded = await refreshUsersWithResult(capturedGeneration);
    const liveAfterReload = session.state();
    if (liveAfterReload.generation !== capturedGeneration) {
      return;
    }
    if (
      !liveAfterReload.isAdministrator ||
      liveAfterReload.accessRevision !== reloadAccessRevision
    ) {
      recordPendingVerificationUser(session, capturedGeneration, user.id);
      return;
    }
    const canStillViewCatechists = hasCatechistViewPermission(
      liveAfterReload.permissions,
    );
    if (canStillViewCatechists) {
      void queryClient.invalidateQueries({
        queryKey: ["catechists", "lookup"],
      });
    }
    setLinkTarget(null);

    const outcome = verifyCompletedMutationWithUsers(
      session,
      capturedGeneration,
      "link",
      user.id,
      catechistId,
      reloaded,
    );
    if (outcome.status === "stale_generation") {
      return;
    }

    if (outcome.status === "pending") {
      const message =
        outcome.reason === "reload_failed"
          ? "Đã lưu liên kết giáo lý viên nhưng chưa thể tải lại danh sách để xác minh. Vui lòng tải lại trước khi thao tác tiếp."
          : outcome.reason === "missing_row"
            ? "Đã lưu liên kết giáo lý viên nhưng không tìm thấy tài khoản trên trang hiện tại để xác minh. Vui lòng tải lại trước khi thao tác tiếp."
            : "Đã lưu liên kết giáo lý viên nhưng trạng thái liên kết chưa được xác minh sau khi tải lại. Vui lòng tải lại trước khi thao tác tiếp.";
      setPendingVerificationMessage(message);
      toast.warning(message);
      return;
    }

    if (outcome.status === "verified_applied") {
      const safeLabel = canStillViewCatechists ? catechistLabel : undefined;
      toast.success(
        safeLabel
          ? `Đã liên kết giáo lý viên ${safeLabel} với tài khoản ${user.username}.`
          : `Đã liên kết giáo lý viên với tài khoản ${user.username}.`,
      );
      return;
    }

    toast.info(
      outcome.actualStatus === "linked"
        ? `Đã cập nhật danh sách: tài khoản ${user.username} hiện đang liên kết với giáo lý viên khác trên máy chủ.`
        : `Đã cập nhật danh sách: tài khoản ${user.username} hiện chưa có liên kết trên máy chủ.`,
    );
  }

  async function reconcileUnlinkOp(op: UncertainAccountLinkOp) {
    const liveStart = session.state();
    const capturedGeneration = liveStart.generation;
    const capturedAccessRevision = liveStart.accessRevision;
    if (!liveStart.isAdministrator) {
      return;
    }
    const requestId = ++unlinkReconcileRequestIdRef.current;
    setUnlinkReconciling(true);
    try {
      const reloaded = await refreshUsersWithResult(capturedGeneration);
      const liveAfterReload = session.state();
      if (
        liveAfterReload.generation !== capturedGeneration ||
        !liveAfterReload.isAdministrator ||
        liveAfterReload.accessRevision !== capturedAccessRevision
      ) {
        return;
      }
      const outcome = reconcileUncertainOpWithUsers(
        session,
        capturedGeneration,
        op,
        reloaded,
      );

      if (outcome.status === "stale_generation") {
        return;
      }

      if (outcome.status === "unverified") {
        if (outcome.reason === "reload_failed") {
          setUnlinkError(
            "Yêu cầu quá thời gian chờ và chưa thể tải lại danh sách để đối chiếu. Vui lòng đối chiếu lại hoặc tải lại danh sách trước khi thử lại.",
          );
        } else if (outcome.reason === "missing_row") {
          setUnlinkError(
            "Đã tải lại danh sách nhưng không tìm thấy tài khoản này để xác minh trạng thái liên kết. Chưa thể thử lại cho cặp đã gửi.",
          );
        } else {
          setUnlinkError(
            "Trạng thái liên kết của tài khoản chưa được xác minh sau khi tải lại. Chưa thể thử lại cho cặp đã gửi.",
          );
        }
        return;
      }

      if (
        outcome.status === "verified_applied" ||
        outcome.status === "verified_changed"
      ) {
        setUnlinkTarget(null);
        setUnlinkError(null);
        setUnlinkInvalidated(false);
        toast.info(
          `Đã đối chiếu danh sách: liên kết trước đó của tài khoản ${op.username} đã được gỡ trên máy chủ.`,
        );
        return;
      }

      setUnlinkError(
        "Không nhận được phản hồi kịp thời. Đã đối chiếu lại danh sách và xác nhận liên kết vẫn còn; bạn có thể thử lại.",
      );
    } finally {
      if (unlinkReconcileRequestIdRef.current === requestId) {
        setUnlinkReconciling(false);
      }
    }
  }

  const activeUnlinkUncertainOp = unlinkTarget
    ? (guard.uncertainOps.find(
        (op) =>
          op.kind === "unlink" &&
          op.userId === unlinkTarget.userId &&
          op.catechistId === unlinkTarget.catechistId.trim().toLowerCase(),
      ) ?? null)
    : null;

  const unlinkTargetAccount = unlinkTarget
    ? items.find((item) => item.id === unlinkTarget.userId)
    : undefined;
  const unlinkTargetLinkState = unlinkTargetAccount
    ? getAccountCatechistLinkState(unlinkTargetAccount)
    : null;
  const unlinkTargetRowMismatch = Boolean(
    unlinkTarget &&
    !usersQuery.isFetching &&
    usersQuery.data &&
    (!unlinkTargetAccount ||
      unlinkTargetLinkState?.status !== "linked" ||
      unlinkTargetLinkState.catechistId !==
        unlinkTarget.catechistId.trim().toLowerCase()),
  );
  const unlinkTargetPendingVerification = unlinkTarget
    ? guard.pendingVerificationUserIds.has(unlinkTarget.userId)
    : false;

  const linkTargetCurrentUser = useMemo(() => {
    if (!linkTarget) return null;
    if (!usersQuery.data) return undefined;
    return items.find((item) => item.id === linkTarget.id) ?? null;
  }, [linkTarget, usersQuery.data, items]);

  const unlinkCatechistLabel =
    unlinkTarget && canViewCatechists
      ? resolvedCatechistsById.get(unlinkTarget.catechistId)?.fullName
      : undefined;

  async function handleConfirmUnlink() {
    const liveStart = session.state();
    const capturedGeneration = liveStart.generation;
    const capturedAccessRevision = liveStart.accessRevision;
    if (
      !unlinkTarget ||
      unlinkPending ||
      unlinkReconciling ||
      unlinkInvalidated ||
      unlinkTargetRowMismatch ||
      unlinkTargetPendingVerification ||
      !liveStart.isAdministrator ||
      !service.unlinkCatechist
    ) {
      return;
    }

    const normalizedCatechistId = unlinkTarget.catechistId.trim().toLowerCase();
    if (
      hasPendingVerificationUser(
        session,
        capturedGeneration,
        unlinkTarget.userId,
      )
    ) {
      setUnlinkError(
        "Tài khoản đang chờ tải lại danh sách để xác minh trạng thái liên kết. Vui lòng tải lại trước khi thử lại.",
      );
      return;
    }
    if (
      hasUncertainAccountLinkOp(
        session,
        capturedGeneration,
        "unlink",
        unlinkTarget.userId,
        normalizedCatechistId,
      )
    ) {
      setUnlinkError(
        "Yêu cầu hủy liên kết trước đó cho cặp này chưa được xác minh. Vui lòng đối chiếu lại danh sách trước khi thử lại.",
      );
      return;
    }

    const target = unlinkTarget;
    const requestId = ++unlinkRequestIdRef.current;
    setUnlinkPending(true);
    setUnlinkError(null);

    try {
      await session.withToken((token, signal) =>
        service.unlinkCatechist!(token, target.userId, target.catechistId, {
          signal,
        }),
      );
      const liveAfterUnlink = session.state();
      if (liveAfterUnlink.generation !== capturedGeneration) {
        return;
      }
      if (
        !liveAfterUnlink.isAdministrator ||
        liveAfterUnlink.accessRevision !== capturedAccessRevision
      ) {
        recordPendingVerificationUser(
          session,
          capturedGeneration,
          target.userId,
        );
        return;
      }
      clearUncertainAccountLinkOp(
        session,
        capturedGeneration,
        "unlink",
        target.userId,
        normalizedCatechistId,
      );
      const reloadAccessRevision = liveAfterUnlink.accessRevision;
      const reloaded = await refreshUsersWithResult(capturedGeneration);
      const liveAfterReload = session.state();
      if (liveAfterReload.generation !== capturedGeneration) {
        return;
      }
      if (
        !liveAfterReload.isAdministrator ||
        liveAfterReload.accessRevision !== reloadAccessRevision
      ) {
        recordPendingVerificationUser(
          session,
          capturedGeneration,
          target.userId,
        );
        return;
      }
      setUnlinkTarget(null);
      setUnlinkError(null);
      setUnlinkInvalidated(false);

      const outcome = verifyCompletedMutationWithUsers(
        session,
        capturedGeneration,
        "unlink",
        target.userId,
        normalizedCatechistId,
        reloaded,
      );
      if (outcome.status === "stale_generation") {
        return;
      }

      if (outcome.status === "pending") {
        const message =
          outcome.reason === "reload_failed"
            ? "Đã hủy liên kết giáo lý viên nhưng chưa thể tải lại danh sách để xác minh. Vui lòng tải lại trước khi thao tác tiếp."
            : outcome.reason === "missing_row"
              ? "Đã hủy liên kết giáo lý viên nhưng không tìm thấy tài khoản trên trang hiện tại để xác minh. Vui lòng tải lại trước khi thao tác tiếp."
              : "Đã hủy liên kết giáo lý viên nhưng trạng thái liên kết chưa được xác minh sau khi tải lại. Vui lòng tải lại trước khi thao tác tiếp.";
        setPendingVerificationMessage(message);
        toast.warning(message);
        return;
      }

      if (outcome.status === "verified_applied") {
        toast.success(
          `Đã hủy liên kết giáo lý viên khỏi tài khoản ${target.username}.`,
        );
        return;
      }

      toast.info(
        outcome.actualCatechistId === normalizedCatechistId
          ? `Đã cập nhật danh sách: tài khoản ${target.username} hiện vẫn đang có liên kết giáo lý viên trên máy chủ.`
          : `Đã cập nhật danh sách: tài khoản ${target.username} hiện đang liên kết với giáo lý viên khác trên máy chủ.`,
      );
    } catch (error) {
      const liveOnError = session.state();
      if (liveOnError.generation !== capturedGeneration) {
        return;
      }
      if (
        !liveOnError.isAdministrator ||
        liveOnError.accessRevision !== capturedAccessRevision
      ) {
        if (
          !(error instanceof AccessServiceError) ||
          error.kind === "unavailable"
        ) {
          recordUncertainAccountLinkOp(session, capturedGeneration, {
            kind: "unlink",
            userId: target.userId,
            username: target.username,
            catechistId: normalizedCatechistId,
          });
        } else if (
          error.kind === "not_found" ||
          error.kind === "account_catechist_link_conflict" ||
          error.kind === "account_inactive"
        ) {
          recordPendingVerificationUser(
            session,
            capturedGeneration,
            target.userId,
          );
        }
        return;
      }
      if (error instanceof AccessServiceError) {
        if (error.kind === "unauthenticated") {
          setUnlinkTarget(null);
          return;
        }
        if (error.kind === "forbidden") {
          setUnlinkError(error.message);
          return;
        }
        if (
          error.kind === "not_found" ||
          error.kind === "account_catechist_link_conflict" ||
          error.kind === "account_inactive"
        ) {
          const reloadAccessRevision = liveOnError.accessRevision;
          const reloaded = await refreshUsersWithResult(capturedGeneration);
          const liveAfterReload = session.state();
          if (liveAfterReload.generation !== capturedGeneration) {
            return;
          }
          if (
            !liveAfterReload.isAdministrator ||
            liveAfterReload.accessRevision !== reloadAccessRevision
          ) {
            recordPendingVerificationUser(
              session,
              capturedGeneration,
              target.userId,
            );
            return;
          }
          setUnlinkInvalidated(true);
          const updated = reloaded?.find((item) => item.id === target.userId);
          const linkState = updated
            ? getAccountCatechistLinkState(updated)
            : null;
          if (!reloaded || !updated || linkState?.status === "unverified") {
            recordPendingVerificationUser(
              session,
              capturedGeneration,
              target.userId,
            );
            setPendingVerificationMessage(
              error.kind === "not_found"
                ? "Không thể xác minh danh sách sau khi máy chủ báo liên kết không còn tồn tại. Vui lòng tải lại trước khi thao tác tiếp."
                : "Không thể xác minh danh sách sau khi xảy ra xung đột. Vui lòng tải lại trước khi thao tác tiếp.",
            );
          }
          setUnlinkError(
            error.kind === "not_found"
              ? "Liên kết này không còn tồn tại hoặc đã thay đổi trên máy chủ. Danh sách đã được cập nhật lại."
              : error.message,
          );
          return;
        }
        if (error.kind === "unavailable") {
          const op: UncertainAccountLinkOp = {
            kind: "unlink",
            userId: target.userId,
            username: target.username,
            catechistId: normalizedCatechistId,
          };
          recordUncertainAccountLinkOp(session, capturedGeneration, op);
          await reconcileUnlinkOp(op);
          return;
        }
        setUnlinkError(error.message);
      } else {
        const op: UncertainAccountLinkOp = {
          kind: "unlink",
          userId: target.userId,
          username: target.username,
          catechistId: normalizedCatechistId,
        };
        recordUncertainAccountLinkOp(session, capturedGeneration, op);
        await reconcileUnlinkOp(op);
      }
    } finally {
      if (unlinkRequestIdRef.current === requestId) {
        setUnlinkPending(false);
      }
    }
  }

  const effectiveUnlinkError =
    unlinkError ??
    (activeUnlinkUncertainOp
      ? "Yêu cầu hủy liên kết trước đó cho cặp này chưa được xác minh. Vui lòng đối chiếu lại danh sách trước khi thử lại."
      : unlinkTargetPendingVerification
        ? "Tài khoản đang chờ tải lại danh sách để xác minh trạng thái liên kết. Vui lòng tải lại trước khi thử lại."
        : undefined);

  const visiblePendingVerificationMessage =
    canManageAccounts && guard.pendingVerificationUserIds.size > 0
      ? (pendingVerificationMessage ??
        "Có thay đổi liên kết giáo lý viên chưa được xác minh. Vui lòng tải lại danh sách trước khi thao tác tiếp.")
      : null;

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb items={[{ label: "Quản trị" }, { label: "Tài khoản" }]} />

      <section className="panel flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">Tài khoản</h1>
            <p className="text-xs text-muted sm:text-sm">
              Quản lý tài khoản nội bộ, liên kết giáo lý viên và phân quyền vai
              trò từ hệ thống.
            </p>
          </div>

          {canManageAccounts && (
            <Button
              id="create-account-trigger"
              type="button"
              onClick={() => setCreateOpen(true)}
            >
              <Plus aria-hidden className="mr-1.5 size-4" />
              Thêm tài khoản
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <Input
              type="search"
              role="searchbox"
              aria-label="Tìm kiếm tài khoản"
              placeholder="Tìm kiếm tài khoản..."
              className="pl-9"
              value={searchText}
              onChange={(event) => {
                setSearchText(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div
            ref={pagingContainerRef}
            className="flex items-center gap-2 text-sm text-muted"
          >
            <span>
              Trang {page}/{totalPages} ({totalCount} tài khoản)
            </span>
            <Button
              data-paging-action="prev"
              type="button"
              variant="outline"
              size="sm"
              disabled={prevPageDisabled}
              aria-disabled={
                prevPageDisabled || usersQuery.isFetching || undefined
              }
              onClick={() => {
                if (usersQuery.isFetching || page <= 1) return;
                lastPagingTriggerRef.current = "prev";
                setPage((current) => Math.max(1, current - 1));
              }}
            >
              Trang trước
            </Button>
            <Button
              data-paging-action="next"
              type="button"
              variant="outline"
              size="sm"
              disabled={nextPageDisabled}
              aria-disabled={
                nextPageDisabled || usersQuery.isFetching || undefined
              }
              onClick={() => {
                if (usersQuery.isFetching || page >= totalPages) return;
                lastPagingTriggerRef.current = "next";
                setPage((current) => Math.min(totalPages, current + 1));
              }}
            >
              Trang sau
            </Button>
          </div>
        </div>

        {visiblePendingVerificationMessage && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm"
          >
            <span>{visiblePendingVerificationMessage}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={usersQuery.isFetching}
              onClick={() => {
                void refreshUsersWithResult();
              }}
            >
              Tải lại
            </Button>
          </div>
        )}

        {usersQuery.isPending ? (
          <AsyncState state="loading" />
        ) : usersQuery.isError && !usersQuery.data ? (
          <AsyncState
            state="error"
            retry={() => {
              void usersQuery.refetch();
            }}
          />
        ) : items.length === 0 ? (
          <AsyncState state="empty" />
        ) : (
          <div className="min-h-0 flex-1 overflow-auto rounded-field border border-border">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-border bg-surface">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Tên đăng nhập
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Giáo lý viên liên kết
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Vai trò hiện tại
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right font-semibold"
                  >
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((account) => {
                  const linkState = getAccountCatechistLinkState(account);
                  const isPendingVerification =
                    guard.pendingVerificationUserIds.has(account.id);
                  const resolvedCatechist =
                    linkState.status === "linked" && canViewCatechists
                      ? resolvedCatechistsById.get(linkState.catechistId)
                      : undefined;

                  return (
                    <tr
                      key={account.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-4 py-3 font-medium">
                        {account.username}
                      </td>
                      <td className="px-4 py-3">
                        {linkState.status === "linked" ? (
                          resolvedCatechist ? (
                            <div className="flex flex-col">
                              <span className="font-medium">
                                {resolvedCatechist.fullName}
                              </span>
                              <span className="font-mono text-xs text-muted">
                                {linkState.catechistId}
                              </span>
                            </div>
                          ) : (
                            <span className="font-mono text-xs">
                              {linkState.catechistId}
                            </span>
                          )
                        ) : linkState.status === "unlinked" ? (
                          <span className="text-muted">Chưa liên kết</span>
                        ) : (
                          <span className="text-muted">Chưa xác minh</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {account.roles.length === 0 ? (
                          <span className="text-muted">Chưa gán vai trò</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {account.roles.map((role) => (
                              <span key={role.id} className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-primary">
                                <span>{role.name}</span>
                                {canManageAccounts && service.removeRole && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Gỡ vai trò ${role.name}`}
                                    title={`Gỡ vai trò ${role.name}`}
                                    onClick={(event) => openAccountAction({
                                      kind: "remove-role", account, role,
                                      generation: state.generation, trigger: event.currentTarget,
                                    })}
                                  >
                                    <X aria-hidden className="size-4" />
                                  </Button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManageAccounts && (
                          <div className="flex flex-wrap justify-end gap-2">
                            {linkState.status === "linked" ? (
                              <Button
                                id={`account-catechist-trigger-${account.id}`}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={
                                  isPendingVerification ||
                                  !service.unlinkCatechist
                                }
                                title={
                                  isPendingVerification
                                    ? "Đang chờ tải lại danh sách để xác minh trạng thái liên kết."
                                    : undefined
                                }
                                onClick={() => {
                                  if (isPendingVerification) return;
                                  setUnlinkError(null);
                                  setUnlinkInvalidated(false);
                                  setUnlinkTarget({
                                    userId: account.id,
                                    username: account.username,
                                    catechistId: linkState.catechistId,
                                  });
                                }}
                              >
                                <Unlink2
                                  aria-hidden
                                  className="mr-1.5 size-4"
                                />
                                Hủy liên kết
                              </Button>
                            ) : (
                              <Button
                                id={`account-catechist-trigger-${account.id}`}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={
                                  isPendingVerification ||
                                  linkState.status === "unverified" ||
                                  !service.assignCatechist
                                }
                                title={
                                  isPendingVerification
                                    ? "Đang chờ tải lại danh sách để xác minh trạng thái liên kết."
                                    : linkState.status === "unverified"
                                      ? "Trạng thái liên kết chưa được xác minh. Vui lòng tải lại danh sách."
                                      : undefined
                                }
                                onClick={() => {
                                  if (isPendingVerification) return;
                                  setLinkTarget(account);
                                }}
                              >
                                <Link2 aria-hidden className="mr-1.5 size-4" />
                                Liên kết GLV
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setAssignTarget(account)}
                            >
                              <UserPlus aria-hidden className="mr-1.5 size-4" />
                              Gán vai trò
                            </Button>
                            {service.resetPassword && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={(event) => openAccountAction({
                                  kind: "reset", account, generation: state.generation, trigger: event.currentTarget,
                                })}
                              >
                                <KeyRound aria-hidden className="mr-1.5 size-4" />
                                Đặt lại mật khẩu
                              </Button>
                            )}
                            {service.retireAccount && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={(event) => openAccountAction({
                                  kind: "retire", account, generation: state.generation, trigger: event.currentTarget,
                                })}
                              >
                                <UserMinus aria-hidden className="mr-1.5 size-4" />
                                Ngừng sử dụng
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AccountCreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        restoreFocus={() =>
          document.getElementById("create-account-trigger")?.focus()
        }
        service={service}
        onCreated={() => {
          setCreateOpen(false);
          toast.success("Tạo tài khoản thành công.");
          void refreshUsers();
        }}
      />

      {accountAction && accountAction.generation === state.generation && canManageAccounts && (
        accountAction.kind === "reset" ? (
          <ResetPasswordDialog
            user={accountAction.account}
            service={service}
            onClose={() => setAccountAction(null)}
            onReset={() => {
              setAccountAction(null);
              toast.success("Đặt lại mật khẩu thành công.");
              void refreshUsers();
            }}
            restoreFocus={() => accountAction.trigger.focus()}
          />
        ) : (
          <ConfirmationDialog
            title={accountAction.kind === "retire" ? "Ngừng sử dụng tài khoản" : "Gỡ vai trò"}
            text={
              accountAction.kind === "remove-role"
                ? `Gỡ vai trò ${accountAction.role.name} khỏi tài khoản ${accountAction.account.username}? Quyền của tài khoản sẽ được cập nhật.`
                : `Ngừng sử dụng tài khoản ${accountAction.account.username} sẽ kết thúc các phiên đăng nhập hiện tại.${sameAccessName(state.username, accountAction.account.username) ? " Bạn sẽ cần đăng nhập lại." : ""}`
            }
            safeLabel="Hủy"
            actionLabel={accountAction.kind === "retire" ? "Ngừng sử dụng" : "Gỡ vai trò"}
            destructive
            pending={actionPending}
            confirmDisabled={actionUnconfirmed}
            error={actionError}
            onCancel={() => setAccountAction(null)}
            onConfirm={() => { void confirmAccountAction(accountAction); }}
            restoreFocus={() => {
              if (accountAction.trigger.isConnected) accountAction.trigger.focus();
              else restoreRowTriggerFocus(accountAction.account.id);
            }}
          />
        )
      )}

      <AssignRoleDialog
        user={assignTarget}
        onClose={() => setAssignTarget(null)}
        restoreFocus={() =>
          document.getElementById("create-account-trigger")?.focus()
        }
        service={service}
        onAssigned={(username, roleName) => {
          setAssignTarget(null);
          toast.success(`Đã gán vai trò ${roleName} cho ${username}.`);
          void refreshUsers();
          void session.refreshAccess();
        }}
      />

      <AccountCatechistDialog
        user={linkTarget}
        currentUser={linkTargetCurrentUser}
        canViewCatechists={canViewCatechists}
        catechistLookup={resolvedCatechistLookup}
        onClose={() => setLinkTarget(null)}
        restoreFocus={() => restoreRowTriggerFocus(linkTarget?.id)}
        service={service}
        onLinked={handleLinked}
        onRefreshAccounts={refreshUsersWithResult}
      />

      {unlinkTarget && (
        <ConfirmationDialog
          open={Boolean(unlinkTarget)}
          title="Hủy liên kết giáo lý viên"
          text={
            <>
              Xác nhận hủy liên kết giữa tài khoản{" "}
              <strong>{unlinkTarget.username}</strong> và giáo lý viên{" "}
              {unlinkCatechistLabel ? (
                <>
                  <strong>{unlinkCatechistLabel}</strong> (
                  <span className="font-mono text-xs">
                    {unlinkTarget.catechistId}
                  </span>
                  )
                </>
              ) : (
                <strong className="font-mono text-xs">
                  {unlinkTarget.catechistId}
                </strong>
              )}
              ?
            </>
          }
          safeLabel="Hủy"
          actionLabel={unlinkReconciling ? "Đang đối chiếu..." : "Hủy liên kết"}
          destructive
          pending={unlinkPending || unlinkReconciling}
          confirmDisabled={
            !canManageAccounts ||
            Boolean(activeUnlinkUncertainOp) ||
            unlinkInvalidated ||
            unlinkTargetRowMismatch ||
            unlinkTargetPendingVerification
          }
          secondaryAction={
            activeUnlinkUncertainOp ? (
              <Button
                type="button"
                variant="outline"
                disabled={unlinkPending || unlinkReconciling}
                onClick={() => {
                  void reconcileUnlinkOp(activeUnlinkUncertainOp);
                }}
              >
                {unlinkReconciling ? "Đang đối chiếu..." : "Đối chiếu lại"}
              </Button>
            ) : undefined
          }
          error={effectiveUnlinkError}
          onCancel={() => {
            if (unlinkPending || unlinkReconciling) return;
            setUnlinkTarget(null);
            setUnlinkError(null);
            setUnlinkInvalidated(false);
          }}
          onConfirm={() => {
            void handleConfirmUnlink();
          }}
          restoreFocus={() => restoreRowTriggerFocus(unlinkTarget.userId)}
        />
      )}
    </div>
  );
}
