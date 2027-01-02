import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAccessSession, useAccessState } from "@/features/access";
import { formatDisplayDate } from "@/lib/date-only";
import {
  AttendanceLeaveError,
  createAttendanceLeaveLiveService,
  type AttendanceLeaveKey,
} from "./catechistAttendanceLiveService";

interface PickerOption {
  readonly value: string;
  readonly label: string;
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  create: "Ghi nhận nghỉ phép",
  created: "Ghi nhận nghỉ phép",
  update: "Cập nhật lý do",
  updated: "Cập nhật lý do",
  revoke: "Hủy nghỉ phép",
  revoked: "Hủy nghỉ phép",
};

function formatAuditTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function AttendanceLeaveDialog({
  initialScheduleId,
  initialLessonDate,
  initialCatechistId,
  scheduleOptions,
  catechistOptions,
  onLoadMoreSchedules,
  loadingMoreSchedules,
  onLoadMoreCatechists,
  loadingMoreCatechists,
  close,
  restoreFocus,
}: {
  initialScheduleId?: string | null;
  initialLessonDate?: string | null;
  initialCatechistId?: string | null;
  scheduleOptions: readonly PickerOption[];
  catechistOptions: readonly PickerOption[];
  onLoadMoreSchedules?: () => void;
  loadingMoreSchedules?: boolean;
  onLoadMoreCatechists?: () => void;
  loadingMoreCatechists?: boolean;
  close: () => void;
  restoreFocus: () => void;
}) {
  const id = useId();
  const session = useAccessSession();
  const access = useAccessState();
  const queryClient = useQueryClient();

  const canViewReason = access.permissions.has(
    "CATECHIST_ATTENDANCE_LEAVE:VIEW",
  );
  const canCreate = access.permissions.has(
    "CATECHIST_ATTENDANCE_LEAVE:CREATE",
  );
  const canUpdate = access.permissions.has(
    "CATECHIST_ATTENDANCE_LEAVE:UPDATE",
  );
  const canDelete = access.permissions.has(
    "CATECHIST_ATTENDANCE_LEAVE:DELETE",
  );
  const canWrite = canCreate || canUpdate || canDelete;
  const canAnyLeave = canViewReason || canWrite;

  const service = useMemo(
    () => createAttendanceLeaveLiveService(session),
    [session],
  );

  const [scheduleId, setScheduleId] = useState(
    initialScheduleId ?? scheduleOptions[0]?.value ?? "",
  );
  const [lessonDate, setLessonDate] = useState(initialLessonDate ?? "");
  const [catechistId, setCatechistId] = useState(
    initialCatechistId ?? catechistOptions[0]?.value ?? "",
  );
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!scheduleId && scheduleOptions.length > 0) {
      setScheduleId(scheduleOptions[0].value);
    }
  }, [scheduleId, scheduleOptions]);

  useEffect(() => {
    if (!catechistId && catechistOptions.length > 0) {
      setCatechistId(catechistOptions[0].value);
    }
  }, [catechistId, catechistOptions]);

  // Immediately purge cached/in-flight reason and history whenever permission or access scope changes.
  useEffect(() => {
    if (!canViewReason) {
      void queryClient.cancelQueries({
        queryKey: ["catechist-attendance", "leave-reason"],
      });
      void queryClient.cancelQueries({
        queryKey: ["catechist-attendance", "leave-history"],
      });
      queryClient.removeQueries({
        queryKey: ["catechist-attendance", "leave-reason"],
      });
      queryClient.removeQueries({
        queryKey: ["catechist-attendance", "leave-history"],
      });
    }
  }, [canViewReason, access.generation, access.accessRevision, queryClient]);

  const lessonDatesQuery = useQuery({
    queryKey: [
      "catechist-attendance",
      "leave-lesson-dates",
      access.generation,
      access.accessRevision,
      scheduleId,
    ],
    enabled: Boolean(scheduleId) && canAnyLeave,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => service.getLessonDates(scheduleId, signal),
  });

  const lessonDateOptions = useMemo(() => {
    const dates = lessonDatesQuery.data ?? [];
    return [...dates]
      .sort((a, b) => b.localeCompare(a))
      .map((date) => ({
        value: date,
        label: formatDisplayDate(date),
      }));
  }, [lessonDatesQuery.data]);

  useEffect(() => {
    if (
      !lessonDate &&
      lessonDateOptions.length > 0
    ) {
      setLessonDate(lessonDateOptions[0].value);
    }
  }, [lessonDate, lessonDateOptions]);

  const leaveKey: AttendanceLeaveKey | null =
    scheduleId && lessonDate && catechistId
      ? { scheduleId, lessonDate, catechistId }
      : null;

  const stateQuery = useQuery({
    queryKey: [
      "catechist-attendance",
      "leave-state",
      access.generation,
      access.accessRevision,
      scheduleId,
      lessonDate,
      catechistId,
    ],
    enabled: Boolean(leaveKey) && canAnyLeave,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => service.getState(leaveKey!, signal),
  });

  const reasonQuery = useQuery({
    queryKey: [
      "catechist-attendance",
      "leave-reason",
      access.generation,
      access.accessRevision,
      scheduleId,
      lessonDate,
      catechistId,
    ],
    enabled:
      Boolean(leaveKey) &&
      canViewReason &&
      Boolean(stateQuery.data && stateQuery.data.version > 0),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => service.getReason(leaveKey!, signal),
  });

  const historyQuery = useQuery({
    queryKey: [
      "catechist-attendance",
      "leave-history",
      access.generation,
      access.accessRevision,
      scheduleId,
      lessonDate,
      catechistId,
    ],
    enabled: Boolean(leaveKey) && canViewReason,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => service.getHistory(leaveKey!, signal),
  });

  const invalidateLeaveAndReport = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["catechist-attendance", "leave-state"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["catechist-attendance", "leave-reason"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["catechist-attendance", "leave-history"],
      }),
      queryClient.invalidateQueries({ queryKey: ["attendance-reporting"] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!leaveKey || !stateQuery.data) {
        throw new AttendanceLeaveError(
          "Vui lòng chọn buổi học và giáo lý viên.",
          "validation",
        );
      }
      const trimmed = reason.trim();
      if (!trimmed) {
        throw new AttendanceLeaveError(
          "Vui lòng nhập lý do nghỉ phép.",
          "validation",
        );
      }
      return service.save(leaveKey, {
        expectedVersion: stateQuery.data.version,
        reason: trimmed,
      });
    },
    onSuccess: async () => {
      setActionError(null);
      setReason("");
      await invalidateLeaveAndReport();
      toast.success("Lưu nghỉ phép thành công.");
    },
    onError: (error) => {
      setActionError(
        error instanceof AttendanceLeaveError
          ? error.message
          : "Không thể lưu nghỉ phép.",
      );
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async () => {
      if (!leaveKey || !stateQuery.data) {
        throw new AttendanceLeaveError(
          "Vui lòng chọn buổi học và giáo lý viên.",
          "validation",
        );
      }
      const trimmed = reason.trim();
      if (!trimmed) {
        throw new AttendanceLeaveError(
          "Vui lòng nhập lý do hủy nghỉ phép.",
          "validation",
        );
      }
      await service.revoke(leaveKey, {
        expectedVersion: stateQuery.data.version,
        reason: trimmed,
      });
    },
    onSuccess: async () => {
      setActionError(null);
      setReason("");
      await invalidateLeaveAndReport();
      toast.success("Đã hủy nghỉ phép.");
    },
    onError: (error) => {
      setActionError(
        error instanceof AttendanceLeaveError
          ? error.message
          : "Không thể hủy nghỉ phép.",
      );
    },
  });

  const busy = saveMutation.isPending || revokeMutation.isPending;
  const leaveState = canAnyLeave ? stateQuery.data : undefined;
  const canSubmitSave = Boolean(
    leaveState &&
      leaveState.expected &&
      (leaveState.active ? canUpdate : canCreate),
  );
  const canSubmitRevoke = Boolean(leaveState && leaveState.active && canDelete);

  // Never display reason or history unless CATECHIST_ATTENDANCE_LEAVE:VIEW is currently held.
  const visibleReason = canViewReason ? reasonQuery.data : undefined;
  const visibleHistory = canViewReason ? (historyQuery.data ?? []) : [];

  return (
    <Dialog.Root
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) close();
      }}
    >
      <DialogContent
        width="lg"
        aria-describedby={`${id}-description`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <Dialog.Title className="text-lg font-bold">
              Quản lý nghỉ phép có phép
            </Dialog.Title>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Ghi nhận, điều chỉnh, hủy nghỉ phép hoặc xem lịch sử lý do theo
              buổi học.
            </Dialog.Description>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            disabled={busy}
            onClick={close}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4">
          {!canAnyLeave ? (
            <div
              role="alert"
              className="rounded-field bg-danger-surface p-3 text-sm text-danger"
            >
              Bạn không có quyền xem hoặc quản lý thông tin nghỉ phép.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField id={`${id}-schedule`} label="Lịch điểm danh">
                  <SelectField
                    id={`${id}-schedule`}
                    options={[...scheduleOptions]}
                    value={scheduleId}
                    onValueChange={(value) => {
                      setScheduleId(value);
                      setLessonDate("");
                      setActionError(null);
                    }}
                    onLoadMore={onLoadMoreSchedules}
                    loadingMore={loadingMoreSchedules}
                    disabled={busy}
                    searchable
                  />
                </FormField>

                <FormField id={`${id}-lessonDate`} label="Ngày học">
                  <SelectField
                    id={`${id}-lessonDate`}
                    options={lessonDateOptions}
                    value={lessonDate}
                    onValueChange={(value) => {
                      setLessonDate(value);
                      setActionError(null);
                    }}
                    placeholder={
                      lessonDatesQuery.isPending
                        ? "Đang tải buổi học..."
                        : "Chọn ngày học"
                    }
                    disabled={busy || lessonDatesQuery.isPending}
                  />
                </FormField>

                <FormField id={`${id}-catechist`} label="Giáo lý viên">
                  <SelectField
                    id={`${id}-catechist`}
                    options={[...catechistOptions]}
                    value={catechistId}
                    onValueChange={(value) => {
                      setCatechistId(value);
                      setActionError(null);
                    }}
                    onLoadMore={onLoadMoreCatechists}
                    loadingMore={loadingMoreCatechists}
                    disabled={busy}
                    searchable
                  />
                </FormField>
              </div>

              {leaveKey && stateQuery.isPending && (
                <AsyncState state="loading" />
              )}

              {leaveKey && stateQuery.isError && (
                <div
                  role="alert"
                  className="rounded-field bg-danger-surface p-3 text-sm text-danger"
                >
                  {stateQuery.error instanceof AttendanceLeaveError
                    ? stateQuery.error.message
                    : "Không thể tải trạng thái nghỉ phép."}
                </div>
              )}

              {leaveState && (
                <div className="rounded-field border border-border bg-secondary/50 px-3 py-2 text-sm">
                  <span>Trạng thái hiện tại: </span>
                  <strong className="font-semibold">
                    {leaveState.active
                      ? "Đang có phép"
                      : "Chưa ghi nhận nghỉ phép"}
                  </strong>
                  {!leaveState.expected && (
                    <span className="ml-2 text-muted">
                      (Không thuộc danh sách dự kiến của buổi học)
                    </span>
                  )}
                </div>
              )}

              {canViewReason && visibleReason && (
                <div className="rounded-field border border-border bg-surface p-3 text-sm">
                  <div className="text-xs font-medium text-muted">
                    Lý do hiện tại
                  </div>
                  <p className="mt-1 whitespace-pre-wrap">
                    {visibleReason.reason}
                  </p>
                </div>
              )}

              {canWrite && (
                <FormField id={`${id}-reason`} label="Lý do nghỉ phép">
                  <Input
                    id={`${id}-reason`}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Nhập lý do nghỉ phép hoặc lý do điều chỉnh/hủy..."
                    maxLength={500}
                    disabled={busy}
                  />
                </FormField>
              )}

              {actionError && (
                <p
                  role="alert"
                  className="rounded-field bg-danger-surface p-2 text-sm text-danger"
                >
                  {actionError}
                </p>
              )}

              {canViewReason && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Lịch sử thay đổi</h3>
                  {historyQuery.isPending ? (
                    <p className="text-sm text-muted">Đang tải lịch sử...</p>
                  ) : historyQuery.isError ? (
                    <p className="text-sm text-danger">
                      {historyQuery.error instanceof AttendanceLeaveError
                        ? historyQuery.error.message
                        : "Không thể tải lịch sử nghỉ phép."}
                    </p>
                  ) : visibleHistory.length === 0 ? (
                    <p className="text-sm text-muted">
                      Chưa có lịch sử nghỉ phép cho buổi học này.
                    </p>
                  ) : (
                    <ul className="max-h-48 space-y-2 overflow-y-auto rounded-field border border-border bg-surface p-2.5 text-sm">
                      {visibleHistory.map((entry) => (
                        <li
                          key={`${entry.version}-${entry.changedAt}`}
                          className="border-b border-border pb-2 last:border-b-0 last:pb-0"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                            <span className="font-medium text-foreground">
                              {AUDIT_ACTION_LABELS[entry.action.toLowerCase()] ??
                                entry.action}{" "}
                              (v{entry.version})
                            </span>
                            <span className="tabular-nums">
                              {formatAuditTime(entry.changedAt)}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap">
                            {entry.reason}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">
          <ActionButton action="cancel" label="Đóng" disabled={busy} onClick={close} />
          {canSubmitRevoke && (
            <Button
              type="button"
              variant="destructive"
              disabled={busy || reason.trim().length === 0}
              onClick={() => void revokeMutation.mutateAsync()}
            >
              Hủy nghỉ phép
            </Button>
          )}
          {canWrite && (
            <ActionButton
              action="save"
              label="Lưu"
              loading={saveMutation.isPending}
              disabled={
                busy ||
                !canSubmitSave ||
                reason.trim().length === 0 ||
                stateQuery.isPending
              }
              onClick={() => void saveMutation.mutateAsync()}
            />
          )}
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}
