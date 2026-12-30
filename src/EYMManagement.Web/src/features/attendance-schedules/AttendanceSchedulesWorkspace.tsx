import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";
import { useAccessState } from "@/features/access";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";
import { AttendanceScheduleDetailDialog } from "./AttendanceScheduleDetailDialog";
import { AttendanceScheduleEditorDialog } from "./AttendanceScheduleEditorDialog";
import {
  formatTimeMinutes,
  parseVietnamInstantMs,
} from "./attendanceScheduleSchema";
import {
  AttendanceScheduleRuleError,
  attendanceScheduleSortColumns,
  attendanceScheduleSortKey,
  attendanceScheduleSortKeys,
  attendanceScheduleStatusLabels,
  type AttendanceScheduleLiveSummary,
  type AttendanceScheduleStatus,
} from "./attendanceScheduleTypes";
import { formatWeekdays } from "./scheduleRecurrence";
import { useAttendanceSchedulesController } from "./useAttendanceSchedulesController";

type ScheduleDialog =
  | { kind: "editor"; schedule?: AttendanceScheduleLiveSummary }
  | { kind: "detail"; schedule: AttendanceScheduleLiveSummary }
  | { kind: "cancel"; schedule: AttendanceScheduleLiveSummary };

const statusOptions = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "Active", label: attendanceScheduleStatusLabels.Active },
  { value: "Cancelled", label: attendanceScheduleStatusLabels.Cancelled },
];

const MAX_TIMEOUT_MS = 2_147_483_647;

export function AttendanceSchedulesWorkspace() {
  const id = useId();
  const access = useAccessState();
  const canCreate = access.permissions.has("LESSON_SCHEDULE:CREATE");
  const canUpdate = access.permissions.has("LESSON_SCHEDULE:UPDATE");
  const canCancel = access.permissions.has("LESSON_SCHEDULE:CANCEL");
  const controller = useAttendanceSchedulesController();
  const { query, list, selection, selectedSchedules, pages, changeQuery, now } =
    controller;
  const [openedDialog, setDialog] = useState<(ScheduleDialog & { generation: number }) | null>(null);
  const dialog = openedDialog?.generation === access.generation ? openedDialog : null;
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const [, setCutoffTick] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const cancelling = useRef(false);

  const singleSelected =
    selectedSchedules.length === 1 ? selectedSchedules[0] : null;
  const canModifySelected = Boolean(
    singleSelected && controller.canModify(singleSelected),
  );

  // Refresh action eligibility automatically when the selected schedule's cutoff instant arrives,
  // re-arming across setTimeout's 2^31-1 ms cap and re-checking when the tab resumes.
  useEffect(() => {
    if (!singleSelected || !canModifySelected) return;
    const firstLesson = singleSelected.firstLesson;
    if (!firstLesson) return;
    const startMs = parseVietnamInstantMs(
      firstLesson.date,
      firstLesson.startTime,
    );
    if (!Number.isFinite(startMs)) return;

    let timer: number | undefined;
    let disposed = false;

    const clearTimer = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };

    const scheduleCheck = () => {
      if (disposed) return;
      clearTimer();
      const remaining = startMs - now().getTime();
      if (remaining <= 0) {
        setCutoffTick((tick) => tick + 1);
        return;
      }
      timer = window.setTimeout(
        scheduleCheck,
        Math.min(remaining, MAX_TIMEOUT_MS),
      );
    };

    const handleResume = () => {
      if (document.visibilityState === "hidden") return;
      scheduleCheck();
    };

    scheduleCheck();
    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("focus", handleResume);

    return () => {
      disposed = true;
      clearTimer();
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", handleResume);
    };
  }, [singleSelected, canModifySelected, now]);

  function open(next: ScheduleDialog) {
    if (next.kind === "editor" && next.schedule && !canUpdate) return;
    if (next.kind === "editor" && !next.schedule && !canCreate) return;
    if (next.kind === "cancel" && !canCancel) return;
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    controller.cancel.reset();
    setClosing(false);
    setDialog({ ...next, generation: access.generation });
  }

  function close() {
    setClosing(true);
  }
  function finishClose() {
    if (closing) setDialog(null);
  }
  function restoreFocus() {
    const previous = trigger.current;
    if (previous?.isConnected && !previous.matches(":disabled"))
      previous.focus();
    else title.current?.focus();
  }

  const columns: ColumnDef<AttendanceScheduleLiveSummary>[] = [
    {
      id: "selection",
      enableHiding: false,
      header: ({ table }) => (
        <Checkbox
          aria-label="Chọn tất cả trên trang"
          checked={table.getIsAllRowsSelected()}
          mixed={table.getIsSomeRowsSelected()}
          onChange={table.getToggleAllRowsSelectedHandler()}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Chọn ${row.original.name}`}
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
        />
      ),
    },
    {
      accessorKey: "name",
      header: "Tên lịch điểm danh",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.name}</span>
      ),
    },
    {
      accessorKey: "startDate",
      header: "Thời gian áp dụng",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatDisplayDate(row.original.startDate)} –{" "}
          {formatDisplayDate(row.original.endDate)}
        </span>
      ),
    },
    {
      id: "weekdays",
      header: "Thứ",
      cell: ({ row }) => formatWeekdays(row.original.weekdays),
    },
    {
      id: "timeRange",
      header: "Khung giờ",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatTimeMinutes(row.original.startTime)} –{" "}
          {formatTimeMinutes(row.original.endTime)}
        </span>
      ),
    },
    {
      id: "sessionCount",
      header: "Số buổi",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.sessionCount}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Trạng thái",
      cell: ({ row }) => (
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-medium",
            row.original.status === "Active"
              ? "bg-accent text-primary"
              : "bg-secondary text-muted",
          )}
        >
          {attendanceScheduleStatusLabels[row.original.status]}
        </span>
      ),
    },
  ];

  function openSelected(kind: "detail" | "editor" | "cancel") {
    if (!singleSelected) return;
    if ((kind === "editor" || kind === "cancel") && !canModifySelected) return;
    open({ kind, schedule: singleSelected });
  }

  async function confirmCancel(schedule: AttendanceScheduleLiveSummary) {
    if (cancelling.current) return;
    cancelling.current = true;
    try {
      await controller.cancel.mutateAsync(schedule.id);
      close();
      toast.success("Hủy lịch điểm danh thành công.");
    } catch {
      // Keep confirmation open so user sees the rule error.
    } finally {
      cancelling.current = false;
    }
  }

  const cancelError =
    controller.cancel.error instanceof AttendanceScheduleRuleError
      ? controller.cancel.error.message
      : controller.cancel.isError
        ? "Không thể hủy lịch điểm danh. Vui lòng thử lại."
        : undefined;

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Giảng dạy" },
          { label: "Đăng ký lịch điểm danh" },
        ]}
      />
      <section className="panel md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="shrink-0 border-b border-border">
          <div className="flex items-center gap-2 px-4 pt-3">
            <h1
              ref={title}
              tabIndex={-1}
              className="text-xl font-bold sm:text-2xl"
            >
              Đăng ký lịch điểm danh
            </h1>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedSchedules.length}
                onCreate={() => open({ kind: "editor" })}
                onView={() => openSelected("detail")}
                onEdit={canUpdate ? () => openSelected("editor") : undefined}
                editEnabled={canUpdate && canModifySelected}
                extraActions={
                  canCancel ? (
                    <ActionButton
                      action="cancel"
                      label="Hủy lịch"
                      display="responsive"
                      variant="outline"
                      disabled={!canModifySelected}
                      onClick={() => openSelected("cancel")}
                    />
                  ) : undefined
                }
              />
            ) : (
              <div
                role="toolbar"
                aria-label="Thao tác danh sách"
                className="flex flex-wrap items-center gap-1"
                data-compact
              >
                <ActionButton
                  action="view"
                  display="responsive"
                  variant="outline"
                  disabled={!singleSelected}
                  onClick={() => openSelected("detail")}
                />
                {canUpdate && (
                  <ActionButton
                    action="edit"
                    display="responsive"
                    disabled={!canModifySelected}
                    onClick={() => openSelected("editor")}
                  />
                )}
                {canCancel && (
                  <ActionButton
                    action="cancel"
                    label="Hủy lịch"
                    display="responsive"
                    variant="outline"
                    disabled={!canModifySelected}
                    onClick={() => openSelected("cancel")}
                  />
                )}
              </div>
            )}
            <TableFilters
              compact
              label="Tìm kiếm lịch điểm danh"
              search={controller.search}
              onSearch={controller.setSearch}
              filters={
                <FormField id={`${id}-status`} label="Trạng thái">
                  <SelectField
                    id={`${id}-status`}
                    options={statusOptions}
                    value={query.status ?? ""}
                    onValueChange={(value) =>
                      changeQuery({
                        status: (value ||
                          null) as AttendanceScheduleStatus | null,
                      })
                    }
                    searchable
                  />
                </FormField>
              }
            />
          </div>
          <TablePagination
            label="Phân trang lịch điểm danh"
            page={query.page}
            pages={pages}
            pageSize={query.pageSize}
            totalCount={list.data?.totalCount}
            onPageChange={(page) => changeQuery({ page })}
            onPageSizeChange={(pageSize) => changeQuery({ pageSize })}
          />
        </div>
        {list.isPending && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState state="loading" />
          </div>
        )}
        {list.isError && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState
              state="error"
              message="Không thể tải danh sách lịch điểm danh."
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách lịch điểm danh"
              data={list.data.items}
              columns={columns}
              rowId={(schedule) => schedule.id}
              fillHeight
              optionalColumns={{
                startDate: "Thời gian áp dụng",
                weekdays: "Thứ",
                timeRange: "Khung giờ",
                sessionCount: "Số buổi",
                status: "Trạng thái",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(attendanceScheduleSortColumns),
                column:
                  attendanceScheduleSortColumns[
                    attendanceScheduleSortKey(query.sort)
                  ],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = attendanceScheduleSortKeys.find(
                    (item) => attendanceScheduleSortColumns[item] === column,
                  );
                  if (key)
                    changeQuery({
                      sort: `${key}-${query.sort === `${key}-asc` ? "desc" : "asc"}`,
                    });
                },
                onHideActive: () => changeQuery({ sort: "start-date-desc" }),
              }}
            />
          ) : (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState state="empty" />
            </div>
          ))}
      </section>
      {dialog?.kind === "editor" && (
        <AttendanceScheduleEditorDialog
          open={!closing}
          onExited={finishClose}
          schedule={dialog.schedule}
          loadDetail={controller.loadDetail}
          detailQueryKey={
            dialog.schedule
              ? controller.detailQueryKey(dialog.schedule.id)
              : undefined
          }
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft, recurrenceChanged) => {
            await controller.write.mutateAsync({
              id: dialog.schedule?.id,
              draft,
              recurrenceChanged,
            });
            close();
            toast.success(
              dialog.schedule
                ? "Cập nhật lịch điểm danh thành công."
                : "Đăng ký lịch điểm danh thành công.",
            );
          }}
        />
      )}
      {dialog?.kind === "detail" && (
        <AttendanceScheduleDetailDialog
          open={!closing}
          onExited={finishClose}
          schedule={dialog.schedule}
          loadDetail={controller.loadDetail}
          detailQueryKey={controller.detailQueryKey(dialog.schedule.id)}
          close={close}
          restoreFocus={restoreFocus}
          now={now}
          saveOccurrence={canUpdate ? async (lesson, hours) => {
            await controller.writeOccurrence.mutateAsync({ id: dialog.schedule.id, lesson, hours });
            toast.success("Cập nhật giờ buổi học thành công.");
          } : undefined}
        />
      )}
      {dialog?.kind === "cancel" && (
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Hủy lịch điểm danh?"
          text={
            <>
              Bạn có muốn hủy lịch điểm danh{" "}
              <strong>{dialog.schedule.name}</strong>? Lịch đã hủy không thể mở
              lại và khung giờ sẽ được giải phóng cho lịch mới.
            </>
          }
          safeLabel="Đóng"
          actionLabel="Hủy lịch"
          destructive
          pending={controller.cancel.isPending}
          error={cancelError}
          onCancel={close}
          onConfirm={() => {
            void confirmCancel(dialog.schedule);
          }}
          restoreFocus={restoreFocus}
        />
      )}
    </div>
  );
}
