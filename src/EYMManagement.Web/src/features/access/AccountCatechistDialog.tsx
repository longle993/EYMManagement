import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Check, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  CatechistLookupApi,
  CatechistLookupOption,
} from "@/features/catechists";
import { useAccessSession, useAccessState } from "./AccessProvider";
import {
  clearUncertainAccountLinkOp,
  hasPendingVerificationUser,
  hasUncertainAccountLinkOp,
  reconcileUncertainOpWithUsers,
  recordPendingVerificationUser,
  recordUncertainAccountLinkOp,
  useAccountLinkGuard,
  type UncertainAccountLinkOp,
} from "./accountLinkGuard";
import {
  getAccountCatechistLinkState,
  linkAccountCatechistFormSchema,
  type LinkAccountCatechistFormValues,
} from "./accessSchema";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type { AccessUserSummary } from "./accessTypes";
import { hasCatechistViewPermission } from "./permissions";

const LOOKUP_PAGE_SIZE = 10;

export interface AccountCatechistDialogProps {
  user: AccessUserSummary | null;
  currentUser?: AccessUserSummary | null;
  canViewCatechists: boolean;
  catechistLookup: CatechistLookupApi;
  onClose: () => void;
  onLinked: (
    user: AccessUserSummary,
    catechistId: string,
    catechistLabel?: string,
    capturedGeneration?: number,
    capturedAccessRevision?: number,
  ) => Promise<void>;
  onRefreshAccounts: (
    capturedGeneration?: number,
  ) => Promise<readonly AccessUserSummary[] | null>;
  restoreFocus: () => void;
  service?: AccessService;
}

export function AccountCatechistDialog({
  user,
  currentUser,
  canViewCatechists,
  catechistLookup,
  onClose,
  onLinked,
  onRefreshAccounts,
  restoreFocus,
  service = defaultAccessService,
}: AccountCatechistDialogProps) {
  const session = useAccessSession();
  const state = useAccessState();
  const guard = useAccountLinkGuard(session, state.generation);

  const [searchText, setSearchText] = useState("");
  const [searchPage, setSearchPage] = useState(1);
  const [knownTotalSearchCount, setKnownTotalSearchCount] = useState(0);
  const [selectedOption, setSelectedOption] =
    useState<CatechistLookupOption | null>(null);
  const [pending, setPending] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [targetNeedsVerification, setTargetNeedsVerification] = useState(false);
  const [accountInactive, setAccountInactive] = useState(false);
  const [invalidatedCatechistIds, setInvalidatedCatechistIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [submitError, setSubmitError] = useState<string | null>(null);

  const pagingContainerRef = useRef<HTMLDivElement>(null);
  const lastPagingTriggerRef = useRef<"prev" | "next" | null>(null);
  const submitRequestIdRef = useRef(0);
  const reconcileRequestIdRef = useRef(0);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<LinkAccountCatechistFormValues>({
    resolver: zodResolver(linkAccountCatechistFormSchema),
    defaultValues: { catechistId: "" },
  });

  const watchedCatechistId = watch("catechistId");
  const normalizedSelectedId = watchedCatechistId.trim().toLowerCase();

  useEffect(() => {
    submitRequestIdRef.current += 1;
    reconcileRequestIdRef.current += 1;
    reset({ catechistId: "" });
    setSearchText("");
    setSearchPage(1);
    setKnownTotalSearchCount(0);
    setSelectedOption(null);
    setSubmitError(null);
    setPending(false);
    setReconciling(false);
    setTargetNeedsVerification(false);
    setAccountInactive(false);
    setInvalidatedCatechistIds(new Set());
    lastPagingTriggerRef.current = null;
  }, [user?.id, state.generation, reset]);

  useEffect(() => {
    if (!canViewCatechists) {
      setSelectedOption(null);
      setSearchText("");
      setSearchPage(1);
      setKnownTotalSearchCount(0);
    }
  }, [canViewCatechists]);

  useEffect(() => {
    setKnownTotalSearchCount(0);
  }, [searchText, state.generation]);

  const lookupQuery = useQuery({
    queryKey: [
      "catechists",
      "lookup",
      "search",
      state.generation,
      state.accessRevision,
      canViewCatechists,
      searchText.trim(),
      searchPage,
    ],
    enabled: Boolean(user) && state.isAdministrator && canViewCatechists,
    retry: false,
    queryFn: ({ signal }) =>
      catechistLookup.search(
        {
          q: searchText.trim() || undefined,
          page: searchPage,
          pageSize: LOOKUP_PAGE_SIZE,
        },
        signal,
      ),
  });

  useEffect(() => {
    if (canViewCatechists && lookupQuery.data) {
      setKnownTotalSearchCount(lookupQuery.data.totalCount);
    }
  }, [canViewCatechists, lookupQuery.data]);

  const directoryItems = canViewCatechists
    ? (lookupQuery.data?.items ?? [])
    : [];
  const totalSearchCount = canViewCatechists
    ? (lookupQuery.data?.totalCount ?? knownTotalSearchCount)
    : 0;
  const totalSearchPages = Math.max(
    1,
    Math.ceil(totalSearchCount / LOOKUP_PAGE_SIZE),
  );

  const busy = pending || reconciling;
  const prevSearchDisabled =
    busy || (!lookupQuery.isFetching && searchPage <= 1);
  const nextSearchDisabled =
    busy || (!lookupQuery.isFetching && searchPage >= totalSearchPages);

  useEffect(() => {
    if (lookupQuery.isFetching || busy) return;
    const trigger = lastPagingTriggerRef.current;
    if (!trigger) return;
    lastPagingTriggerRef.current = null;
    if (trigger === "next" && nextSearchDisabled) {
      pagingContainerRef.current
        ?.querySelector<HTMLButtonElement>('[data-paging-action="prev"]')
        ?.focus();
    } else if (trigger === "prev" && prevSearchDisabled) {
      pagingContainerRef.current
        ?.querySelector<HTMLButtonElement>('[data-paging-action="next"]')
        ?.focus();
    }
  }, [lookupQuery.isFetching, busy, prevSearchDisabled, nextSearchDisabled]);

  const effectiveUser = currentUser === undefined ? user : currentUser;
  const effectiveLinkState = effectiveUser
    ? getAccountCatechistLinkState(effectiveUser)
    : null;
  const isCurrentTargetVerifiedUnlinked = Boolean(
    effectiveUser && effectiveLinkState?.status === "unlinked",
  );
  const isPendingVerification = user
    ? guard.pendingVerificationUserIds.has(user.id)
    : false;
  const isInvalidatedSubmittedPair = Boolean(
    normalizedSelectedId && invalidatedCatechistIds.has(normalizedSelectedId),
  );

  const userUncertainLinkOps = user
    ? guard.uncertainOps.filter(
        (op) => op.kind === "link" && op.userId === user.id,
      )
    : [];
  const matchingUncertainOp =
    userUncertainLinkOps.find(
      (op) => op.catechistId === normalizedSelectedId,
    ) ?? null;
  const activeUncertainOp =
    matchingUncertainOp ?? userUncertainLinkOps[0] ?? null;

  const targetBlocked =
    isPendingVerification ||
    !isCurrentTargetVerifiedUnlinked ||
    targetNeedsVerification ||
    accountInactive;

  function resetAndClose() {
    if (pending || reconciling) return;
    reset({ catechistId: "" });
    setSearchText("");
    setSearchPage(1);
    setKnownTotalSearchCount(0);
    setSelectedOption(null);
    setSubmitError(null);
    setTargetNeedsVerification(false);
    setAccountInactive(false);
    setInvalidatedCatechistIds(new Set());
    lastPagingTriggerRef.current = null;
    onClose();
  }

  async function reconcileLinkOp(op: UncertainAccountLinkOp) {
    const liveStart = session.state();
    const capturedGeneration = liveStart.generation;
    const capturedAccessRevision = liveStart.accessRevision;
    if (!liveStart.isAdministrator) {
      return;
    }
    const requestId = ++reconcileRequestIdRef.current;
    setReconciling(true);
    try {
      const reloaded = await onRefreshAccounts(capturedGeneration);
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
          setSubmitError(
            "Yêu cầu quá thời gian chờ và chưa thể tải lại danh sách để đối chiếu. Vui lòng đối chiếu lại trước khi thử gửi lại.",
          );
        } else if (outcome.reason === "missing_row") {
          setSubmitError(
            "Đã tải lại danh sách nhưng không tìm thấy tài khoản này để xác minh trạng thái liên kết. Chưa thể thử lại cho cặp đã gửi.",
          );
        } else {
          setSubmitError(
            "Trạng thái liên kết của tài khoản chưa được xác minh sau khi tải lại. Chưa thể thử lại cho cặp đã gửi.",
          );
        }
        return;
      }

      if (outcome.status === "verified_applied") {
        toast.success(
          `Đã xác nhận liên kết giáo lý viên với tài khoản ${op.username}.`,
        );
        onClose();
        return;
      }

      if (outcome.status === "verified_changed") {
        toast.info(
          `Tài khoản ${op.username} hiện đã có liên kết khác trên máy chủ.`,
        );
        onClose();
        return;
      }

      setTargetNeedsVerification(false);
      setSubmitError(
        "Không nhận được phản hồi kịp thời. Đã đối chiếu lại danh sách và xác nhận tài khoản chưa được liên kết; bạn có thể thử lại.",
      );
    } finally {
      if (reconcileRequestIdRef.current === requestId) {
        setReconciling(false);
      }
    }
  }

  async function onSubmit(values: LinkAccountCatechistFormValues) {
    const liveStart = session.state();
    const capturedGeneration = liveStart.generation;
    const capturedAccessRevision = liveStart.accessRevision;
    if (
      !user ||
      pending ||
      reconciling ||
      !liveStart.isAdministrator ||
      !service.assignCatechist
    ) {
      return;
    }

    const catechistId = values.catechistId.trim().toLowerCase();
    if (
      hasPendingVerificationUser(session, capturedGeneration, user.id) ||
      !isCurrentTargetVerifiedUnlinked ||
      targetNeedsVerification ||
      accountInactive
    ) {
      setSubmitError(
        "Trạng thái liên kết của tài khoản chưa được xác minh hoặc đã thay đổi. Vui lòng tải lại danh sách trước khi thử lại.",
      );
      return;
    }

    if (invalidatedCatechistIds.has(catechistId)) {
      setSubmitError(
        "Lựa chọn giáo lý viên vừa gửi không còn hợp lệ. Vui lòng chọn giáo lý viên khác.",
      );
      return;
    }

    if (
      hasUncertainAccountLinkOp(
        session,
        capturedGeneration,
        "link",
        user.id,
        catechistId,
      )
    ) {
      setSubmitError(
        "Yêu cầu trước đó cho cặp tài khoản và giáo lý viên này chưa được xác minh. Vui lòng đối chiếu lại danh sách trước khi thử lại.",
      );
      return;
    }

    const requestId = ++submitRequestIdRef.current;
    setPending(true);
    setSubmitError(null);

    try {
      await session.withToken((token, signal) =>
        service.assignCatechist!(token, user.id, catechistId, { signal }),
      );
      const liveAfterAssign = session.state();
      if (liveAfterAssign.generation !== capturedGeneration) {
        return;
      }
      if (
        !liveAfterAssign.isAdministrator ||
        liveAfterAssign.accessRevision !== capturedAccessRevision
      ) {
        recordPendingVerificationUser(session, capturedGeneration, user.id);
        return;
      }
      clearUncertainAccountLinkOp(
        session,
        capturedGeneration,
        "link",
        user.id,
        catechistId,
      );
      const canStillViewCatechists = hasCatechistViewPermission(
        liveAfterAssign.permissions,
      );
      const matchedLabel =
        canStillViewCatechists &&
        selectedOption?.id.toLowerCase() === catechistId
          ? selectedOption.fullName
          : undefined;
      await onLinked(
        user,
        catechistId,
        matchedLabel,
        capturedGeneration,
        capturedAccessRevision,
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
            kind: "link",
            userId: user.id,
            username: user.username,
            catechistId,
          });
        } else if (
          error.kind === "account_catechist_link_conflict" ||
          error.kind === "account_inactive" ||
          error.kind === "not_found"
        ) {
          recordPendingVerificationUser(session, capturedGeneration, user.id);
        }
        return;
      }
      if (error instanceof AccessServiceError) {
        if (error.kind === "unauthenticated") {
          onClose();
          return;
        }
        if (error.kind === "forbidden") {
          setSubmitError(error.message);
          return;
        }
        if (
          error.kind === "account_catechist_link_conflict" ||
          error.kind === "account_inactive" ||
          error.kind === "not_found"
        ) {
          setSelectedOption(null);
          setValue("catechistId", "", {
            shouldValidate: false,
            shouldDirty: false,
          });
          setInvalidatedCatechistIds((prev) => {
            const next = new Set(prev);
            next.add(catechistId);
            return next;
          });
          setTargetNeedsVerification(true);
          if (error.kind === "account_inactive") {
            setAccountInactive(true);
          }

          const reloadAccessRevision = liveOnError.accessRevision;
          const reloaded = await onRefreshAccounts(capturedGeneration);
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
          if (!reloaded) {
            recordPendingVerificationUser(session, capturedGeneration, user.id);
          } else {
            const updated = reloaded.find((item) => item.id === user.id);
            const linkState = updated
              ? getAccountCatechistLinkState(updated)
              : null;
            if (!updated || linkState?.status === "unverified") {
              recordPendingVerificationUser(
                session,
                capturedGeneration,
                user.id,
              );
            } else if (
              linkState?.status === "unlinked" &&
              error.kind !== "account_inactive"
            ) {
              setTargetNeedsVerification(false);
            }
          }
          setSubmitError(
            error.kind === "not_found"
              ? "Không tìm thấy tài khoản hoặc giáo lý viên tương ứng. Danh sách đã được cập nhật lại."
              : error.message,
          );
          return;
        }
        if (error.kind === "unavailable") {
          const op: UncertainAccountLinkOp = {
            kind: "link",
            userId: user.id,
            username: user.username,
            catechistId,
          };
          recordUncertainAccountLinkOp(session, capturedGeneration, op);
          await reconcileLinkOp(op);
          return;
        }
        setSubmitError(error.message);
      } else {
        const op: UncertainAccountLinkOp = {
          kind: "link",
          userId: user.id,
          username: user.username,
          catechistId,
        };
        recordUncertainAccountLinkOp(session, capturedGeneration, op);
        await reconcileLinkOp(op);
      }
    } finally {
      if (submitRequestIdRef.current === requestId) {
        setPending(false);
      }
    }
  }

  if (!user) {
    return null;
  }

  const effectiveError =
    submitError ??
    (matchingUncertainOp
      ? `Yêu cầu liên kết trước đó với mã ${matchingUncertainOp.catechistId} chưa được xác minh. Vui lòng đối chiếu lại trước khi thử lại.`
      : isPendingVerification
        ? "Tài khoản đang chờ tải lại danh sách để xác minh trạng thái liên kết. Vui lòng tải lại trước khi thử lại."
        : !isCurrentTargetVerifiedUnlinked
          ? "Trạng thái liên kết của tài khoản đã thay đổi hoặc chưa được xác minh. Vui lòng đóng hộp thoại và kiểm tra lại danh sách."
          : isInvalidatedSubmittedPair
            ? "Lựa chọn giáo lý viên vừa gửi không còn hợp lệ. Vui lòng chọn giáo lý viên khác."
            : null);

  return (
    <FormDialog
      id="account-catechist-link-form"
      open={Boolean(user)}
      title="Liên kết giáo lý viên"
      description={`Chọn giáo lý viên hoặc nhập mã UUID để liên kết với tài khoản ${user.username}.`}
      close={resetAndClose}
      restoreFocus={restoreFocus}
      pending={busy}
      onSubmit={(event) => {
        void handleSubmit(onSubmit)(event);
      }}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={resetAndClose}
          >
            Hủy
          </Button>
          {activeUncertainOp && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                void reconcileLinkOp(activeUncertainOp);
              }}
            >
              {reconciling ? "Đang đối chiếu..." : "Đối chiếu lại"}
            </Button>
          )}
          <Button
            type="submit"
            disabled={
              busy ||
              !state.isAdministrator ||
              Boolean(matchingUncertainOp) ||
              targetBlocked ||
              isInvalidatedSubmittedPair ||
              !service.assignCatechist
            }
          >
            {pending
              ? "Đang liên kết..."
              : reconciling
                ? "Đang đối chiếu..."
                : "Xác nhận liên kết"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <p className="text-sm">
          Tài khoản: <strong>{user.username}</strong>
        </p>

        {activeUncertainOp && !matchingUncertainOp && (
          <p
            role="status"
            className="rounded-field border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-foreground"
          >
            Đang có yêu cầu liên kết chưa xác minh cho mã{" "}
            <span className="font-mono">{activeUncertainOp.catechistId}</span>.
            Nhấn &ldquo;Đối chiếu lại&rdquo; để kiểm tra kết quả của yêu cầu đã
            gửi.
          </p>
        )}

        {canViewCatechists ? (
          <div className="grid gap-2.5 rounded-field border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="account-catechist-search"
                className="text-sm font-medium"
              >
                Tìm trong danh mục giáo lý viên
              </label>
              <span className="text-xs text-muted">
                Trang {searchPage}/{totalSearchPages} ({totalSearchCount})
              </span>
            </div>

            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              />
              <Input
                id="account-catechist-search"
                type="search"
                role="searchbox"
                aria-label="Tìm giáo lý viên"
                placeholder="Nhập tên thánh, họ hoặc tên..."
                className="pl-9"
                disabled={busy}
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setSearchPage(1);
                }}
              />
            </div>

            {lookupQuery.isPending ? (
              <p className="py-2 text-sm text-muted">
                Đang tải danh sách giáo lý viên...
              </p>
            ) : lookupQuery.isError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
              >
                <span>
                  Không thể tải danh mục giáo lý viên. Bạn vẫn có thể nhập mã
                  UUID trực tiếp bên dưới.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    void lookupQuery.refetch();
                  }}
                >
                  Thử lại
                </Button>
              </div>
            ) : directoryItems.length === 0 ? (
              <p className="py-2 text-sm text-muted">
                Không tìm thấy giáo lý viên phù hợp.
              </p>
            ) : (
              <ul
                aria-label="Kết quả tìm kiếm giáo lý viên"
                className="grid max-h-52 gap-1.5 overflow-y-auto"
              >
                {directoryItems.map((option) => {
                  const isSelected =
                    normalizedSelectedId === option.id.toLowerCase();
                  return (
                    <li key={option.id}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        disabled={busy}
                        onClick={() => {
                          setSelectedOption(option);
                          setValue("catechistId", option.id, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                          setSubmitError(null);
                        }}
                        className={`flex w-full items-start justify-between gap-2 rounded-field border px-3 py-2 text-left text-sm transition-colors ${
                          isSelected
                            ? "border-primary bg-accent font-medium text-primary"
                            : "border-border bg-surface hover:bg-accent/50"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate">
                            {option.fullName}
                          </span>
                          <span className="block font-mono text-xs text-muted">
                            {option.id}
                          </span>
                        </span>
                        {isSelected && (
                          <Check
                            aria-hidden
                            className="mt-0.5 size-4 shrink-0"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {(totalSearchPages > 1 || searchPage > 1) && (
              <div
                ref={pagingContainerRef}
                className="flex items-center justify-end gap-2"
              >
                <Button
                  data-paging-action="prev"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={prevSearchDisabled}
                  aria-disabled={
                    prevSearchDisabled || lookupQuery.isFetching || undefined
                  }
                  onClick={() => {
                    if (busy || lookupQuery.isFetching || searchPage <= 1) {
                      return;
                    }
                    lastPagingTriggerRef.current = "prev";
                    setSearchPage((current) => Math.max(1, current - 1));
                  }}
                >
                  Trang trước
                </Button>
                <Button
                  data-paging-action="next"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={nextSearchDisabled}
                  aria-disabled={
                    nextSearchDisabled || lookupQuery.isFetching || undefined
                  }
                  onClick={() => {
                    if (
                      busy ||
                      lookupQuery.isFetching ||
                      searchPage >= totalSearchPages
                    ) {
                      return;
                    }
                    lastPagingTriggerRef.current = "next";
                    setSearchPage((current) =>
                      Math.min(totalSearchPages, current + 1),
                    );
                  }}
                >
                  Trang sau
                </Button>
              </div>
            )}
          </div>
        ) : (
          <p className="rounded-field border border-border bg-accent/30 px-3 py-2 text-sm text-muted">
            Bạn không có quyền xem danh mục giáo lý viên. Vui lòng nhập trực
            tiếp mã UUID của giáo lý viên cần liên kết.
          </p>
        )}

        <FormField
          id="account-catechist-id"
          label="Mã giáo lý viên (UUID)"
          error={errors.catechistId?.message}
        >
          <Input
            id="account-catechist-id"
            autoComplete="off"
            placeholder="Ví dụ: 550e8400-e29b-41d4-a716-446655440000"
            className="font-mono text-xs sm:text-sm"
            aria-invalid={Boolean(errors.catechistId) || undefined}
            aria-describedby={
              errors.catechistId ? "account-catechist-id-error" : undefined
            }
            disabled={busy}
            {...register("catechistId", {
              onChange: () => {
                setSubmitError(null);
              },
            })}
          />
        </FormField>

        {effectiveError && (
          <p
            role="alert"
            className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {effectiveError}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
