import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { Users, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/select-field";
import { useAccessSession, useAccessState } from "@/features/access";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";
import { AttendanceScheduleDetailDialog } from "./AttendanceScheduleDetailDialog";
import { AttendanceScheduleEditorDialog } from "./AttendanceScheduleEditorDialog";
import {
  formatTimeMinutes,
  parseVietnamInstantMs,
} from "./attendanceScheduleSchema";
import {
  createAttendanceSchedulesLiveService,
  loadRosterAcademicYears,
  loadRosterModeChoices,
} from "./attendanceSchedulesLiveService";
import {
  AttendanceScheduleRuleError,
  attendanceScheduleSortColumns,
  attendanceScheduleSortKey,
  attendanceScheduleSortKeys,
  attendanceScheduleStatusLabels,
  lessonRosterModeLabels,
  type AttendanceScheduleLiveSummary,
  type AttendanceScheduleRosterSelection,
  type AttendanceScheduleStatus,
  type LessonRosterMode,
} from "./attendanceScheduleTypes";
import { formatWeekdays } from "./scheduleRecurrence";
import { useAttendanceSchedulesController } from "./useAttendanceSchedulesController";

type ScheduleDialog =
  | { kind: "editor"; schedule?: AttendanceScheduleLiveSummary }
  | { kind: "detail"; schedule: AttendanceScheduleLiveSummary }
  | { kind: "roster"; schedule: AttendanceScheduleLiveSummary }
  | { kind: "cancel"; schedule: AttendanceScheduleLiveSummary };

function ScheduleRosterDialog({
  schedule,
  loadDetail,
  detailQueryKey,
  close,
  restoreFocus,
  saveRoster,
  pending,
  errorMessage,
}: {
  schedule: AttendanceScheduleLiveSummary;
  loadDetail: (id: string, signal?: AbortSignal) => Promise<{
    roster: AttendanceScheduleRosterSelection | null;
  }>;
  detailQueryKey: readonly unknown[];
  close: () => void;
  restoreFocus: () => void;
  saveRoster: (roster: AttendanceScheduleRosterSelection) => Promise<void>;
  pending: boolean;
  errorMessage?: string;
}) {
  const id = useId();
  const session = useAccessSession();
  const access = useAccessState();
  const canViewDivisions = access.permissions.has("DIVISION:VIEW");
  const canViewClassrooms = access.permissions.has("CLASS:VIEW");
  const canViewCatechists = access.permissions.has("CATECHIST:VIEW");

  const detailQuery = useQuery({
    queryKey: detailQueryKey,
    queryFn: ({ signal }) => loadDetail(schedule.id, signal),
    refetchOnMount: "always",
    retry: false,
  });

  const yearsQuery = useQuery({
    queryKey: [
      "attendance-schedules",
      "roster-years",
      access.generation,
      access.accessRevision,
    ],
    queryFn: ({ signal }) => loadRosterAcademicYears(session, signal),
    enabled: access.permissions.has("ACADEMIC_YEAR:VIEW"),
    retry: false,
  });

  const years = useMemo(() => yearsQuery.data ?? [], [yearsQuery.data]);
  const [academicYearId, setAcademicYearId] = useState("");
  const [mode, setMode] = useState<LessonRosterMode>("all-assigned");
  const [ids, setIds] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (initialized || !detailQuery.isSuccess) return;
    const existing = detailQuery.data.roster;
    if (existing) {
      setAcademicYearId(existing.academicYearId);
      setMode(existing.mode);
      setIds(existing.ids);
      setInitialized(true);
    } else if (years.length > 0) {
      setAcademicYearId(years.find((y) => y.isCurrent)?.id ?? years[0].id);
      setMode("all-assigned");
      setIds([]);
      setInitialized(true);
    }
  }, [initialized, detailQuery.isSuccess, detailQuery.data, years]);

  const choicesQuery = useQuery({
    queryKey: [
      "attendance-schedules",
      "roster-choices",
      access.generation,
      access.accessRevision,
      mode,
      academicYearId,
    ],
    queryFn: ({ signal }) =>
      loadRosterModeChoices(
        session,
        mode as Exclude<LessonRosterMode, "all-assigned">,
        academicYearId,
        signal,
      ),
    enabled: Boolean(academicYearId) && mode !== "all-assigned",
    retry: false,
  });

  const modeOptions = useMemo(() => {
    const list: { value: LessonRosterMode; label: string }[] = [
      { value: "all-assigned", label: lessonRosterModeLabels["all-assigned"] },
    ];
    if (canViewDivisions) {
      list.push({ value: "divisions", label: lessonRosterModeLabels.divisions });
    }
    if (canViewClassrooms) {
      list.push({ value: "classrooms", label: lessonRosterModeLabels.classrooms });
    }
    if (canViewCatechists) {
      list.push({ value: "catechists", label: lessonRosterModeLabels.catechists });
    }
    return list;
  }, [canViewDivisions, canViewClassrooms, canViewCatechists]);

  async function handleSave() {
    setValidationError(null);
    if (!academicYearId) {
      setValidationError("Chọn năm học cho danh sách điểm danh.");
      return;
    }
    if (mode !== "all-assigned" && ids.length === 0) {
      setValidationError("Chọn ít nhất một mục cho đối tượng điểm danh.");
      return;
    }
    await saveRoster({
      academicYearId,
      mode,
      ids: mode === "all-assigned" ? [] : ids,
    });
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) close();
      }}
    >
      <DialogContent
        width="md"
        aria-describedby={`${id}-description`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <Dialog.Title className="text-lg font-bold">
              Cập nhật danh sách điểm danh
            </Dialog.Title>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Áp dụng cho các buổi chưa mở điểm danh của lịch{" "}
              <strong>{schedule.name}</strong>.
            </Dialog.Description>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            disabled={pending}
            onClick={close}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
        <div className="space-y-4 px-5 py-4">
          {detailQuery.isPending || yearsQuery.isPending ? (
            <AsyncState state="loading" />
          ) : (
            <>
              <FormField id={`${id}-year`} label="Năm học">
                <SelectField
                  id={`${id}-year`}
                  options={years.map((y) => ({ value: y.id, label: y.name }))}
                  value={academicYearId}
                  onValueChange={(value) => {
                    setAcademicYearId(value);
                    if (mode === "classrooms") setIds([]);
                  }}
                  disabled={pending}
                  searchable
                />
              </FormField>
              <FormField id={`${id}-mode`} label="Đối tượng điểm danh">
                <SelectField
                  id={`${id}-mode`}
                  options={modeOptions}
                  value={mode}
                  onValueChange={(value) => {
                    setMode(value as LessonRosterMode);
                    setIds([]);
                  }}
                  disabled={pending}
                />
              </FormField>
              {mode !== "all-assigned" && (
                <FormField id={`${id}-ids`} label="Danh sách áp dụng">
                  {choicesQuery.isPending ? (
                    <p className="text-sm text-muted">Đang tải danh sách...</p>
                  ) : (
                    <div className="max-h-48 space-y-1 overflow-y-auto rounded-field border border-border bg-surface p-2">
                      {(choicesQuery.data ?? []).map((choice) => (
                        <label
                          key={choice.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-secondary"
                        >
                          <Checkbox
                            checked={ids.includes(choice.id)}
                            disabled={pending}
                            onChange={(event) => {
                              setIds((prev) =>
                                event.target.checked
                                  ? [...prev, choice.id]
                                  : prev.filter((item) => item !== choice.id),
                              );
                            }}
                          />
                          <span>{choice.label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </FormField>
              )}
              {(validationError || errorMessage) && (
                <p
                  role="alert"
                  className="rounded-field bg-danger-surface p-2 text-sm text-danger"
                >
                  {validationError ?? errorMessage}
                </p>
              )}
            </>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <ActionButton action="cancel" disabled={pending} onClick={close} />
          <ActionButton
            action="save"
            loading={pending}
            onClick={() => void handleSave()}
          />
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}

const statusOptions = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "Active", label: attendanceScheduleStatusLabels.Active },
  { value: "Cancelled", label: attendanceScheduleStatusLabels.Cancelled },
];

const MAX_TIMEOUT_MS = 2_147_483_647;

export function AttendanceSchedulesWorkspace() {
  const id = useId();
  const session = useAccessSession();
  const access = useAccessState();
  const queryClient = useQueryClient();
  const rosterService = useMemo(
    () => createAttendanceSchedulesLiveService(session),
    [session],
  );
  const canCreate = access.permissions.has("LESSON_SCHEDULE:CREATE");
  const canUpdate = access.permissions.has("LESSON_SCHEDULE:UPDATE");
  const canCancel = access.permissions.has("LESSON_SCHEDULE:CANCEL");
  const canManageRoster = access.isAdministrator;
  const controller = useAttendanceSchedulesController();
  const rosterMutation = useMutation({
    mutationFn: ({
      scheduleId,
      roster,
    }: {
      scheduleId: string;
      roster: AttendanceScheduleRosterSelection;
    }) => rosterService.updateRoster(scheduleId, roster),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["attendance-schedules"] }),
        queryClient.invalidateQueries({ queryKey: ["attendance-reporting"] }),
      ]);
    },
  });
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

  const firstLesson = singleSelected?.firstLesson;
  const editCutoff = firstLesson ? parseVietnamInstantMs(firstLesson.date, firstLesson.startTime) : NaN;
  const cancelCutoff = Date.parse(singleSelected?.cancellationDeadline ?? "");
  const canCancelSelected = canCancel && singleSelected?.status === "Active" && now().getTime() < cancelCutoff;

  // Refresh action eligibility automatically when a selected schedule's cutoff instant arrives,
  // re-arming across setTimeout's 2^31-1 ms cap and re-checking when the tab resumes.
  useEffect(() => {
    if (singleSelected?.status !== "Active") return;
    const cutoffs = [canUpdate ? editCutoff : NaN, canCancel ? cancelCutoff : NaN]
      .filter(Number.isFinite);
    if (cutoffs.length === 0) return;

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
      const timestamp = now().getTime();
      const remaining = Math.min(...cutoffs.filter((cutoff) => cutoff > timestamp)) - timestamp;
      setCutoffTick((tick) => tick + 1);
      if (Number.isFinite(remaining)) {
        timer = window.setTimeout(scheduleCheck, Math.min(remaining, MAX_TIMEOUT_MS));
      }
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
  }, [singleSelected?.status, editCutoff, cancelCutoff, canUpdate, canCancel, now]);

  function open(next: ScheduleDialog) {
    if (next.kind === "editor" && next.schedule && !canUpdate) return;
    if (next.kind === "editor" && !next.schedule && !canCreate) return;
    if (next.kind === "roster" && !canManageRoster) return;
    if (next.kind === "cancel" && !canCancel) return;
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    controller.cancel.reset();
    rosterMutation.reset();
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

  function openSelected(kind: "detail" | "editor" | "roster" | "cancel") {
    if (!singleSelected) return;
    if (kind === "roster" && singleSelected.status !== "Active") return;
    if (kind === "editor" && !canModifySelected) return;
    if (kind === "cancel" && !canCancelSelected) return;
    open({ kind, schedule: singleSelected });
  }

  async function confirmCancel(schedule: AttendanceScheduleLiveSummary) {
    if (cancelling.current || !canCancelSelected || singleSelected?.id !== schedule.id) return;
    cancelling.current = true;
    try {
      await controller.cancel.mutateAsync(schedule.id);
      close();
      toast.success("Hủy lịch điểm danh thành công.");
    } catch (error) {
      if (error instanceof AttendanceScheduleRuleError && error.reason === "cancel-unavailable") {
        close();
      }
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
          { label: "Điểm danh" },
          { label: "Đăng ký lịch điểm danh" },
        ]}
      />
      <section className="panel overflow-hidden md:flex md:min-h-0 md:flex-1 md:flex-col">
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
                  <>
                    {canManageRoster && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                          !singleSelected || singleSelected.status !== "Active"
                        }
                        onClick={() => openSelected("roster")}
                      >
                        <Users aria-hidden className="size-4" />
                        <span>Danh sách điểm danh</span>
                      </Button>
                    )}
                    {canCancel && (
                      <ActionButton
                        action="cancel"
                        label="Hủy lịch"
                        display="responsive"
                        variant="outline"
                        disabled={!canCancelSelected}
                        onClick={() => openSelected("cancel")}
                      />
                    )}
                  </>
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
                {canManageRoster && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      !singleSelected || singleSelected.status !== "Active"
                    }
                    onClick={() => openSelected("roster")}
                  >
                    <Users aria-hidden className="size-4" />
                    <span>Danh sách điểm danh</span>
                  </Button>
                )}
                {canCancel && (
                  <ActionButton
                    action="cancel"
                    label="Hủy lịch"
                    display="responsive"
                    variant="outline"
                    disabled={!canCancelSelected}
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
        </div>
        {cancelError && (dialog?.kind !== "cancel" || closing) && (
          <p role="alert" className="rounded-field bg-danger-surface p-2 text-sm text-danger">
            {cancelError}
          </p>
        )}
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
        <TablePagination
          label="Phân trang lịch điểm danh"
          page={query.page}
          pages={pages}
          pageSize={query.pageSize}
          totalCount={list.data?.totalCount}
          onPageChange={(page) => changeQuery({ page })}
          onPageSizeChange={(pageSize) => changeQuery({ pageSize })}
        />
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
          now={now}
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
      {dialog?.kind === "roster" && (
        <ScheduleRosterDialog
          schedule={dialog.schedule}
          loadDetail={controller.loadDetail}
          detailQueryKey={controller.detailQueryKey(dialog.schedule.id)}
          close={() => setDialog(null)}
          restoreFocus={restoreFocus}
          pending={rosterMutation.isPending}
          errorMessage={
            rosterMutation.error instanceof AttendanceScheduleRuleError
              ? rosterMutation.error.message
              : rosterMutation.isError
                ? "Không thể cập nhật danh sách điểm danh."
                : undefined
          }
          saveRoster={async (roster) => {
            await rosterMutation.mutateAsync({
              scheduleId: dialog.schedule.id,
              roster,
            });
            setDialog(null);
            toast.success("Cập nhật danh sách điểm danh thành công.");
          }}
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
          confirmDisabled={!canCancelSelected || singleSelected?.id !== dialog.schedule.id}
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
