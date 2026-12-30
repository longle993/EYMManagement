import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { useAccessSession, useAccessState } from "@/features/access";
import { usePagedOptions } from "@/hooks/usePagedOptions";
import { getApiCatalogChildrenPaged } from "@/services/generated/children/children";
import { getApiCatalogClassroomsPaged } from "@/services/generated/classrooms/classrooms";
import {
  ChildEnrollmentRuleError,
  type ChildEnrollmentRecord,
  type EnrollmentContext,
} from "./childEnrollmentsService";
import { useChildEnrollments } from "./useChildEnrollments";

const PICKER_PAGE_SIZE = 25;

function EnrollChildDialog({
  context,
  onClose,
  onSubmit,
  restoreFocus,
}: {
  context: EnrollmentContext;
  onClose: () => void;
  onSubmit: (childId: string, classroomId: string) => Promise<void>;
  restoreFocus: () => void;
}) {
  const session = useAccessSession();
  const access = useAccessState();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = searchQuery.trim();
  const isClassroomContext = context.kind === "classroom";

  const childrenPicker = usePagedOptions({
    queryKey: [
      "child-enrollments",
      "picker",
      "children",
      access.generation,
      access.accessRevision,
      trimmed,
    ],
    enabled: isClassroomContext,
    pageSize: PICKER_PAGE_SIZE,
    fetchPage: async (page, pageSize, signal) => {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogChildrenPaged(
          { page, pageSize, ...(trimmed ? { q: trimmed } : {}) },
          { bearerToken: token, signal: signal ?? sessionSignal },
        ),
      );
      return {
        items: raw.items,
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
      };
    },
    toOption: (child) => ({
      value: child.id,
      label: [child.saintName, child.surnameAndMiddleName, child.givenName]
        .filter(Boolean)
        .join(" "),
    }),
  });

  const classroomsPicker = usePagedOptions({
    queryKey: [
      "child-enrollments",
      "picker",
      "classrooms",
      access.generation,
      access.accessRevision,
      trimmed,
    ],
    enabled: !isClassroomContext,
    pageSize: PICKER_PAGE_SIZE,
    fetchPage: async (page, pageSize, signal) => {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsPaged(
          { page, pageSize, ...(trimmed ? { q: trimmed } : {}) },
          { bearerToken: token, signal: signal ?? sessionSignal },
        ),
      );
      return {
        items: raw.items,
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
      };
    },
    toOption: (room) => ({
      value: room.id,
      label: `${room.classCode} — ${room.name}`,
    }),
  });

  const picker = isClassroomContext ? childrenPicker : classroomsPicker;

  async function handleSave() {
    if (!selectedId || pending) return;
    setPending(true);
    setError(null);
    try {
      if (context.kind === "classroom") {
        await onSubmit(selectedId, context.classroomId);
      } else {
        await onSubmit(context.childId, selectedId);
      }
      onClose();
    } catch (err) {
      if (err instanceof ChildEnrollmentRuleError && err.kind === "uncertain") {
        onClose();
        return;
      }
      setError(
        err instanceof ChildEnrollmentRuleError
          ? err.message
          : "Không thể ghi danh. Vui lòng thử lại.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      id="child-enrollment-create-form"
      title="Ghi danh thiếu nhi"
      description={
        isClassroomContext
          ? "Chọn thiếu nhi để ghi danh vào lớp học này."
          : "Chọn lớp học để ghi danh thiếu nhi."
      }
      close={() => {
        if (!pending) onClose();
      }}
      restoreFocus={restoreFocus}
      pending={pending}
      onSubmit={(event) => {
        event.preventDefault();
        void handleSave();
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onClose}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={pending || !selectedId}>
            {pending ? "Đang lưu..." : "Lưu"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <FormField
          id="enrollment-target-select"
          label={isClassroomContext ? "Thiếu nhi" : "Lớp học"}
        >
          <SelectField
            id="enrollment-target-select"
            options={picker.options}
            selectedOption={
              selectedId && selectedLabel
                ? { value: selectedId, label: selectedLabel }
                : undefined
            }
            value={selectedId}
            onValueChange={(value) => {
              setSelectedId(value);
              const found = picker.options.find((opt) => opt.value === value);
              if (found) setSelectedLabel(found.label);
              setError(null);
            }}
            placeholder={
              isClassroomContext ? "Chọn thiếu nhi" : "Chọn lớp học"
            }
            disabled={pending}
            searchable
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            onLoadMore={
              picker.hasNextPage ? () => void picker.fetchNextPage() : undefined
            }
            loadingMore={picker.isFetchingNextPage}
          />
        </FormField>

        {error && (
          <p
            role="alert"
            className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  );
}

function TransferEnrollmentDialog({
  enrollment,
  subjectLabel,
  onClose,
  onSubmit,
  restoreFocus,
}: {
  enrollment: ChildEnrollmentRecord;
  subjectLabel: string;
  onClose: () => void;
  onSubmit: (classroomId: string) => Promise<void>;
  restoreFocus: () => void;
}) {
  const session = useAccessSession();
  const access = useAccessState();
  const [targetClassroomId, setTargetClassroomId] = useState<string | null>(
    null,
  );
  const [targetLabel, setTargetLabel] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = searchQuery.trim();
  const classroomsPicker = usePagedOptions({
    queryKey: [
      "child-enrollments",
      "picker",
      "transfer-classrooms",
      access.generation,
      access.accessRevision,
      enrollment.academicYearId,
      trimmed,
    ],
    pageSize: PICKER_PAGE_SIZE,
    fetchPage: async (page, pageSize, signal) => {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsPaged(
          {
            page,
            pageSize,
            academicYearId: enrollment.academicYearId,
            ...(trimmed ? { q: trimmed } : {}),
          },
          { bearerToken: token, signal: signal ?? sessionSignal },
        ),
      );
      return {
        items: raw.items,
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
      };
    },
    toOption: (room) => ({
      value: room.id,
      label: `${room.classCode} — ${room.name}`,
    }),
  });

  const filteredOptions = useMemo(
    () =>
      classroomsPicker.options.filter(
        (opt) => opt.value !== enrollment.classroomId,
      ),
    [classroomsPicker.options, enrollment.classroomId],
  );

  async function handleConfirm() {
    if (!targetClassroomId || pending) return;
    setPending(true);
    setError(null);
    try {
      await onSubmit(targetClassroomId);
      onClose();
    } catch (err) {
      if (err instanceof ChildEnrollmentRuleError && err.kind === "uncertain") {
        onClose();
        return;
      }
      setError(
        err instanceof ChildEnrollmentRuleError
          ? err.message
          : "Không thể chuyển lớp. Vui lòng thử lại.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      id="child-enrollment-transfer-form"
      title="Chuyển lớp"
      description={`Chọn lớp chuyển đến trong cùng năm học cho ${subjectLabel}.`}
      close={() => {
        if (!pending) onClose();
      }}
      restoreFocus={restoreFocus}
      pending={pending}
      onSubmit={(event) => {
        event.preventDefault();
        void handleConfirm();
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onClose}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={pending || !targetClassroomId}>
            {pending ? "Đang chuyển..." : "Xác nhận"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <FormField id="transfer-destination-classroom" label="Lớp chuyển đến">
          <SelectField
            id="transfer-destination-classroom"
            options={filteredOptions}
            selectedOption={
              targetClassroomId && targetLabel
                ? { value: targetClassroomId, label: targetLabel }
                : undefined
            }
            value={targetClassroomId}
            onValueChange={(value) => {
              setTargetClassroomId(value);
              const found = filteredOptions.find((opt) => opt.value === value);
              if (found) setTargetLabel(found.label);
              setError(null);
            }}
            placeholder="Chọn lớp chuyển đến"
            disabled={pending}
            searchable
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            onLoadMore={
              classroomsPicker.hasNextPage
                ? () => void classroomsPicker.fetchNextPage()
                : undefined
            }
            loadingMore={classroomsPicker.isFetchingNextPage}
          />
        </FormField>

        {error && (
          <p
            role="alert"
            className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  );
}

export function ChildEnrollmentsPanel({
  context,
  onMutated,
}: {
  context: EnrollmentContext;
  onMutated?: () => void;
}) {
  const enrollments = useChildEnrollments(context);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState<{
    record: ChildEnrollmentRecord;
    label: string;
  } | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<{
    record: ChildEnrollmentRecord;
    label: string;
  } | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [dialogAuthority, setDialogAuthority] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const isDialogAuthorized = dialogAuthority === enrollments.authorityIdentity &&
    !enrollments.scopeMismatch;

  useEffect(() => {
    if (dialogAuthority === null || isDialogAuthorized) return;
    setDialogAuthority(null);
    setEnrollOpen(false);
    setTransferTarget(null);
    setWithdrawTarget(null);
  }, [dialogAuthority, isDialogAuthorized]);

  function captureDialogAuthority(trigger: HTMLElement) {
    triggerRef.current = trigger;
    setDialogAuthority(enrollments.authorityIdentity);
  }

  if (!enrollments.canView && !enrollments.canCreate) {
    return null;
  }

  const canEnroll =
    enrollments.canCreate &&
    (context.kind === "classroom"
      ? enrollments.canViewChildren
      : enrollments.canViewClassrooms);
  const canOpenEnroll = canEnroll && !enrollments.writesBlocked;

  return (
    <section
      aria-label="Ghi danh thiếu nhi"
      className="space-y-3 border-t border-border pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          Ghi danh ({enrollments.totalCount})
        </h3>
        {canOpenEnroll && (
          <Button
            type="button"
            size="sm"
            onClick={(event) => {
              captureDialogAuthority(event.currentTarget);
              setEnrollOpen(true);
            }}
          >
            Ghi danh
          </Button>
        )}
      </div>

      {enrollments.reconcileNotice && (
        <p
          role="alert"
          className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {enrollments.reconcileNotice}
        </p>
      )}

      {!enrollments.canView ? (
        <p className="text-sm text-muted">
          Bạn không có quyền xem danh sách ghi danh.
        </p>
      ) : enrollments.scopeMismatch ? (
        <AsyncState
          state="error"
          message="Phạm vi năm học đã thay đổi. Vui lòng tải lại danh sách ghi danh."
          retry={() => {
            void enrollments.retryList();
          }}
        />
      ) : enrollments.listQuery.isPending ? (
        <AsyncState state="loading" />
      ) : enrollments.listQuery.isError ? (
        <AsyncState
          state="error"
          message="Không thể tải danh sách ghi danh."
          retry={() => {
            void enrollments.retryList();
          }}
        />
      ) : enrollments.items.length === 0 ? (
        <p className="text-sm text-muted">Chưa có bản ghi ghi danh nào.</p>
      ) : (
        <>
          <div className="max-h-60 overflow-y-auto rounded-field border border-border">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-secondary">
                <tr className="border-b border-border">
                  <th scope="col" className="px-3 py-2 font-semibold">
                    {context.kind === "classroom" ? "Thiếu nhi" : "Lớp học"}
                  </th>
                  {(enrollments.canUpdate || enrollments.canDelete) && (
                    <th
                      scope="col"
                      className="px-3 py-2 text-right font-semibold"
                    >
                      Thao tác
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {enrollments.items.map((record) => {
                  const labelState = enrollments.getRowLabel(record);
                  const displayLabel =
                    labelState.kind === "available"
                      ? labelState.label
                      : labelState.kind === "denied"
                        ? "Không có quyền xem"
                        : labelState.kind === "pending"
                          ? "Đang tải..."
                          : "Không thể hiển thị";
                  const actionsAllowed =
                    labelState.kind === "available" &&
                    !enrollments.writesBlocked;
                  return (
                    <tr
                      key={record.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-3 py-2 font-medium">{displayLabel}</td>
                      {(enrollments.canUpdate || enrollments.canDelete) && (
                        <td className="px-3 py-2">
                          <div className="flex justify-end gap-2">
                            {enrollments.canUpdate && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={
                                  !actionsAllowed ||
                                  !enrollments.canViewClassrooms
                                }
                                onClick={(event) => {
                                  captureDialogAuthority(event.currentTarget);
                                  setTransferTarget({
                                    record,
                                    label: displayLabel,
                                  });
                                }}
                              >
                                Chuyển lớp
                              </Button>
                            )}
                            {enrollments.canDelete && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={!actionsAllowed}
                                onClick={(event) => {
                                  captureDialogAuthority(event.currentTarget);
                                  setWithdrawError(null);
                                  setWithdrawTarget({
                                    record,
                                    label: displayLabel,
                                  });
                                }}
                              >
                                Rút ghi danh
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {enrollments.totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span>
                Trang {enrollments.page}/{enrollments.totalPages} (
                {enrollments.totalCount})
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={enrollments.page <= 1 || enrollments.reconciling}
                  onClick={() =>
                    enrollments.setPage((current) => Math.max(1, current - 1))
                  }
                >
                  Trang trước
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    enrollments.page >= enrollments.totalPages ||
                    enrollments.reconciling
                  }
                  onClick={() =>
                    enrollments.setPage((current) =>
                      Math.min(enrollments.totalPages, current + 1),
                    )
                  }
                >
                  Trang sau
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {enrollOpen && canEnroll && isDialogAuthorized && !enrollments.listQuery.isError && (
        <EnrollChildDialog
          context={context}
          onClose={() => setEnrollOpen(false)}
          restoreFocus={() => triggerRef.current?.focus()}
          onSubmit={async (childId, classroomId) => {
            await enrollments.enrollMutation.mutateAsync({
              childId,
              classroomId,
            });
            onMutated?.();
            toast.success("Ghi danh thiếu nhi thành công.");
          }}
        />
      )}

      {transferTarget && isDialogAuthorized && enrollments.canUpdate &&
        enrollments.canViewClassrooms && enrollments.canUseTarget(transferTarget.record) && (
        <TransferEnrollmentDialog
          enrollment={transferTarget.record}
          subjectLabel={transferTarget.label}
          onClose={() => setTransferTarget(null)}
          restoreFocus={() => triggerRef.current?.focus()}
          onSubmit={async (classroomId) => {
            try {
              await enrollments.transferMutation.mutateAsync({
                record: transferTarget.record,
                classroomId,
              });
              onMutated?.();
              toast.success("Chuyển lớp thành công.");
            } catch (err) {
              onMutated?.();
              throw err;
            }
          }}
        />
      )}

      {withdrawTarget && isDialogAuthorized && enrollments.canDelete &&
        enrollments.canUseTarget(withdrawTarget.record) && (
        <ConfirmationDialog
          title="Rút ghi danh?"
          text={
            <>
              Bạn có chắc muốn rút ghi danh của{" "}
              <strong>{withdrawTarget.label}</strong>?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Rút ghi danh"
          destructive
          pending={enrollments.withdrawMutation.isPending}
          error={withdrawError ?? undefined}
          onCancel={() => {
            if (!enrollments.withdrawMutation.isPending) {
              setWithdrawTarget(null);
              setWithdrawError(null);
            }
          }}
          onConfirm={() => {
            void enrollments.withdrawMutation
              .mutateAsync(withdrawTarget.record)
              .then(() => {
                setWithdrawTarget(null);
                toast.success("Đã rút ghi danh.");
              })
              .catch((err) => {
                if (err instanceof ChildEnrollmentRuleError && err.kind === "uncertain") {
                  setWithdrawTarget(null);
                  return;
                }
                setWithdrawError(
                  err instanceof ChildEnrollmentRuleError
                    ? err.message
                    : "Không thể rút ghi danh. Vui lòng thử lại.",
                );
              });
          }}
          restoreFocus={() => triggerRef.current?.focus()}
        />
      )}
    </section>
  );
}
