import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, X } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DateField } from "@/components/ui/date-field";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAccessSession, useAccessState } from "@/features/access";
import { cn } from "@/lib/cn";
import { formatDisplayDate, parseDisplayDate } from "@/lib/date-only";
import {
  createAttendanceScheduleLiveEditorSchema,
  formatTimeMinutes,
  scheduleRecurrenceChanged,
  type AttendanceScheduleEditorValues,
} from "./attendanceScheduleSchema";
import {
  loadRegistrationYear,
  loadRosterAcademicYears,
  loadRosterModeChoices,
} from "./attendanceSchedulesLiveService";
import { attendanceScheduleRegistrationContextKey } from "./attendanceScheduleQueryKeys";
import {
  AttendanceScheduleRuleError,
  lessonRosterModeLabels,
  registrationYearChangedMessage,
  registrationYearMissingMessage,
  scheduleWeekdayLabels,
  scheduleWeekdays,
  type AttendanceScheduleId,
  type AttendanceScheduleLiveDetail,
  type AttendanceScheduleLiveDraft,
  type AttendanceScheduleLiveSummary,
  type LessonRosterMode,
  type ScheduleWeekday,
} from "./attendanceScheduleTypes";
import {
  generateScheduleSessions,
  normalizeWeekdays,
  parseTimeToMinutes,
} from "./scheduleRecurrence";

function RosterCombobox({
  id,
  options,
  value,
  onValueChange,
  placeholder = "Chọn một mục",
  disabled = false,
}: {
  id: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const listId = `${id}-options`;
  const selected = options.find((option) => option.value === value);

  return (
    <Popover.Root open={open && !disabled} onOpenChange={(next) => setOpen(next && !disabled)}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-expanded={open && !disabled}
          aria-haspopup="listbox"
          aria-controls={open && !disabled ? listId : undefined}
          className="field flex w-full min-w-0 items-center justify-between gap-2 text-left disabled:opacity-55"
        >
          <span className={cn("min-w-0 truncate", !selected && "text-muted")}>
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-muted transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className="eym-popup z-[70] flex max-h-60 w-[max(12rem,var(--radix-popover-trigger-width))] flex-col overflow-y-auto rounded-field border border-border bg-surface p-1 shadow-lg"
        >
          <ul id={listId} role="listbox" className="space-y-0.5">
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  onClick={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onValueChange(option.value);
                      setOpen(false);
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-field px-2.5 py-2 text-sm hover:bg-accent",
                    isSelected && "bg-accent font-medium text-primary",
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check aria-hidden className="size-4 shrink-0" />}
                </li>
              );
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function AttendanceScheduleEditorForm({
  detail,
  close,
  restoreFocus,
  now,
  save,
  open,
  onExited,
}: {
  detail?: AttendanceScheduleLiveDetail;
  close: () => void;
  restoreFocus: () => void;
  now?: () => Date;
  save: (values: AttendanceScheduleLiveDraft, recurrenceChanged: boolean) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const session = useAccessSession();
  const access = useAccessState();
  const canViewYears = access.permissions.has("ACADEMIC_YEAR:VIEW");
  const canViewCatechists = access.permissions.has("CATECHIST:VIEW");
  const canViewAssignments = canViewCatechists && access.permissions.has("CATECHIST_ASSIGNMENT:VIEW");
  const canViewDivisions = canViewAssignments && access.permissions.has("DIVISION:VIEW");
  const canViewClassrooms = canViewAssignments && access.permissions.has("CLASS:VIEW");
  const [discard, setDiscard] = useState(false);
  const [discardClosing, setDiscardClosing] = useState(false);
  const [replacement, setReplacement] = useState<AttendanceScheduleLiveDraft | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState<"missing" | "changed" | null>(null);
  const discardTrigger = useRef<HTMLElement | null>(null);
  const replacementTrigger = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);

  const registration = useQuery({
    queryKey: [...attendanceScheduleRegistrationContextKey, access.generation, access.accessRevision],
    queryFn: ({ signal }) => loadRegistrationYear(session, signal),
    enabled: !detail && open !== false && access.permissions.has("LESSON_SCHEDULE:CREATE"),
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
    enabled: canViewYears && Boolean(detail?.roster) && open !== false,
    retry: false,
  });

  const initialStartDisplay = detail
    ? formatTimeMinutes(detail.startTime)
    : "08:00";
  const initialEndDisplay = detail
    ? formatTimeMinutes(detail.endTime)
    : "10:00";

  const selectedYear = yearsQuery.data?.find((year) => year.id === detail?.roster?.academicYearId);

  const schema = useMemo(
    () =>
      createAttendanceScheduleLiveEditorSchema(
        detail,
        selectedYear
          ? { startDate: selectedYear.startDate, endDate: selectedYear.endDate }
          : null,
        now,
      ),
    [detail, selectedYear, now],
  );

  const {
    control,
    register,
    setError,
    setValue,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<
    AttendanceScheduleEditorValues,
    unknown,
    AttendanceScheduleLiveDraft
  >({
    resolver: zodResolver(schema),
    defaultValues: detail
      ? {
          name: detail.name,
          note: detail.note,
          startDate: formatDisplayDate(detail.startDate),
          endDate: formatDisplayDate(detail.endDate),
          weekdays: [...detail.weekdays],
          startTime: initialStartDisplay,
          endTime: initialEndDisplay,
          earlyMinutes: detail.earlyMinutesText,
          lateMinutes: detail.lateMinutesText,
          rosterAcademicYearId: detail.roster?.academicYearId ?? "",
          rosterMode: detail.roster?.mode ?? "all-assigned",
          rosterIds: detail.roster?.ids ?? [],
        }
      : {
          name: "",
          note: "",
          startDate: "",
          endDate: "",
          weekdays: [7],
          startTime: "08:00",
          endTime: "10:00",
          earlyMinutes: "0",
          lateMinutes: "0",
          rosterAcademicYearId: "",
          rosterMode: canViewAssignments ? "all-assigned" : "",
          rosterIds: [],
        },
  });

  const watchedRosterYearId = useWatch({ control, name: "rosterAcademicYearId" }) ?? "";
  const watchedRosterMode = useWatch({ control, name: "rosterMode" }) ?? "";
  const watchedRosterIds = useWatch({ control, name: "rosterIds" }) ?? [];

  useEffect(() => {
    if (!detail && !watchedRosterYearId && registration.data) {
      setValue("rosterAcademicYearId", registration.data);
    }
  }, [detail, watchedRosterYearId, registration.data, setValue]);

  const registrationChanged = registrationError === "changed" || Boolean(
    watchedRosterYearId && registration.data && watchedRosterYearId !== registration.data,
  );
  const registrationMissing = registrationError === "missing" || (
    registration.error instanceof AttendanceScheduleRuleError &&
    registration.error.reason === "missing"
  );
  const registrationReady = registration.isSuccess && !registration.isFetching &&
    !registrationChanged && !registrationMissing && watchedRosterYearId === registration.data;

  async function refreshRegistration() {
    const refreshed = await registration.refetch();
    setRegistrationError(null);
    if (!refreshed.isSuccess) return;
    setServerError(null);
    setValue("rosterAcademicYearId", refreshed.data);
    setValue("rosterIds", [], { shouldValidate: true });
  }

  const modeChoicesQuery = useQuery({
    queryKey: [
      "attendance-schedules",
      "roster-choices",
      access.generation,
      access.accessRevision,
      watchedRosterMode,
      watchedRosterYearId,
    ],
    queryFn: ({ signal }) =>
      loadRosterModeChoices(
        session,
        watchedRosterMode as Exclude<LessonRosterMode, "all-assigned">,
        watchedRosterYearId,
        signal,
      ),
    enabled:
      open !== false &&
      !detail && registrationReady &&
      Boolean(watchedRosterYearId) &&
      watchedRosterMode !== "all-assigned" &&
      ((watchedRosterMode === "divisions" && canViewDivisions) ||
        (watchedRosterMode === "classrooms" && canViewClassrooms) ||
        (watchedRosterMode === "catechists" && canViewCatechists)),
    retry: false,
  });

  const modeOptions = useMemo(() => {
    const list: { value: LessonRosterMode | ""; label: string }[] = [
      { value: "", label: "Không gán danh sách điểm danh" },
    ];
    if (canViewAssignments) {
      list.push({ value: "all-assigned", label: lessonRosterModeLabels["all-assigned"] });
    }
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
  }, [canViewAssignments, canViewDivisions, canViewClassrooms, canViewCatechists]);

  const watchedStartDate = useWatch({ control, name: "startDate" });
  const watchedEndDate = useWatch({ control, name: "endDate" });
  const watchedWeekdays = useWatch({ control, name: "weekdays" });
  const watchedStartTime = useWatch({ control, name: "startTime" });
  const watchedEndTime = useWatch({ control, name: "endTime" });

  const preview = useMemo(() => {
    const startIso = parseDisplayDate(watchedStartDate?.trim() ?? "");
    const endIso = parseDisplayDate(watchedEndDate?.trim() ?? "");
    if (!startIso || !endIso || endIso < startIso) return null;
    const days = watchedWeekdays ?? [];
    if (days.length === 0) return { count: 0 as const };
    const startDisplay = formatTimeMinutes(watchedStartTime ?? "");
    const endDisplay = formatTimeMinutes(watchedEndTime ?? "");
    const startMin = parseTimeToMinutes(startDisplay);
    const endMin = parseTimeToMinutes(endDisplay);
    const startTime = startMin !== null ? startDisplay : "08:00";
    const endTime = endMin !== null ? endDisplay : "10:00";
    const sessions = generateScheduleSessions({
      startDate: startIso,
      endDate: endIso,
      weekdays: days,
      startTime,
      endTime,
    });
    if (sessions.length === 0) return { count: 0 as const };
    return {
      count: sessions.length,
      firstDate: formatDisplayDate(sessions[0].date),
      lastDate: formatDisplayDate(sessions[sessions.length - 1].date),
    };
  }, [
    watchedStartDate,
    watchedEndDate,
    watchedWeekdays,
    watchedStartTime,
    watchedEndTime,
  ]);

  function requestClose() {
    if (submitting.current) return;
    if (!isDirty) {
      close();
      return;
    }
    discardTrigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setDiscardClosing(false);
    setDiscard(true);
  }

  async function saveDraft(values: AttendanceScheduleLiveDraft, recurrenceChanged: boolean) {
    setServerError(null);
    try {
      await save(values, recurrenceChanged);
    } catch (error) {
      if (error instanceof AttendanceScheduleRuleError && (error.reason === "missing" || error.reason === "changed")) {
        setRegistrationError(error.reason);
      } else if (error instanceof AttendanceScheduleRuleError && error.field) {
        setError(error.field, { message: error.message });
        setServerError(error.message);
      } else if (error instanceof AttendanceScheduleRuleError) {
        setServerError(error.message);
      } else {
        setServerError(
          detail
            ? "Không thể cập nhật lịch điểm danh. Vui lòng thử lại."
            : "Không thể đăng ký lịch điểm danh. Vui lòng thử lại.",
        );
      }
    }
  }

  const submit = handleSubmit(async (values) => {
    if (!detail && !registrationReady) return;
    if (detail && scheduleRecurrenceChanged(detail, values)) {
      replacementTrigger.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
      setReplacement(values);
      return;
    }
    await saveDraft(detail ? values : { ...values, expectedCurrentAcademicYearId: watchedRosterYearId }, false);
  });

  async function confirmReplacement() {
    if (!replacement || submitting.current) return;
    submitting.current = true;
    setConfirming(true);
    try {
      await saveDraft(replacement, true);
      setReplacement(null);
    } finally {
      submitting.current = false;
      setConfirming(false);
    }
  }

  function attemptSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    void submit(event).finally(() => {
      submitting.current = false;
    });
  }

  const nameId = `${id}-name`;
  const noteId = `${id}-note`;
  const startDateId = `${id}-startDate`;
  const endDateId = `${id}-endDate`;
  const weekdaysId = `${id}-weekdays`;
  const startTimeId = `${id}-startTime`;
  const endTimeId = `${id}-endTime`;
  const earlyId = `${id}-earlyMinutes`;
  const lateId = `${id}-lateMinutes`;
  const rosterModeId = `${id}-rosterMode`;
  const rosterIdsId = `${id}-rosterIds`;
  const busy = isSubmitting || confirming;

  return (
    <>
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        width="lg"
        title={detail ? "Chỉnh sửa lịch điểm danh" : "Đăng ký lịch điểm danh"}
        close={requestClose}
        restoreFocus={restoreFocus}
        onSubmit={attemptSubmit}
        pending={busy}
        footer={
          <>
            {serverError && (
              <p
                role="alert"
                className="w-full rounded-field bg-danger-surface p-2 text-sm text-danger"
              >
                {serverError}
              </p>
            )}
            <ActionButton
              action="cancel"
              disabled={busy}
              onClick={requestClose}
            />
            <ActionButton action="save" type="submit" loading={busy} disabled={!detail && !registrationReady} />
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id={nameId}
            label="Tên lịch điểm danh"
            error={errors.name?.message}
          >
            <Input
              {...register("name")}
              id={nameId}
              autoComplete="off"
              maxLength={120}
              required
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? `${nameId}-error` : undefined}
            />
          </FormField>

          <FormField id={noteId} label="Ghi chú" error={errors.note?.message}>
            <Input
              {...register("note")}
              id={noteId}
              autoComplete="off"
              maxLength={500}
              aria-invalid={errors.note ? true : undefined}
              aria-describedby={errors.note ? `${noteId}-error` : undefined}
            />
          </FormField>
        </div>

        {!detail && !registrationReady && (
          <div aria-live="polite" className="space-y-2 text-sm">
            {registration.isFetching ? (
              <p className="text-muted">Đang tải năm học hiện hành...</p>
            ) : registrationMissing || registrationChanged || registration.isError ? (
              <>
                <p className="text-danger">
                  {registrationMissing
                    ? registrationYearMissingMessage
                    : registrationChanged
                      ? registrationYearChangedMessage
                      : "Không thể tải năm học hiện hành."}
                </p>
                <Button type="button" variant="outline" size="sm" onClick={() => void refreshRegistration()}>
                  {registrationMissing || registrationChanged ? "Tải lại năm học" : "Thử lại"}
                </Button>
              </>
            ) : null}
          </div>
        )}
        {!detail && registrationReady && modeOptions.length > 1 && (
          <div className="space-y-3 rounded-field border border-border bg-secondary/40 p-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField
                  id={rosterModeId}
                  label="Đối tượng điểm danh"
                  error={errors.rosterMode?.message}
                >
                  <Controller
                    name="rosterMode"
                    control={control}
                    render={({ field }) => (
                      <RosterCombobox
                        id={rosterModeId}
                        options={modeOptions}
                        value={field.value ?? ""}
                        onValueChange={(value) => {
                          field.onChange(value as LessonRosterMode | "");
                          setValue("rosterIds", [], { shouldDirty: true });
                        }}
                        disabled={busy}
                      />
                    )}
                  />
                </FormField>
            </div>

            {Boolean(watchedRosterMode) &&
              watchedRosterMode !== "all-assigned" && (
                <FormField
                  id={rosterIdsId}
                  label="Danh sách áp dụng"
                  error={errors.rosterIds?.message}
                >
                  {modeChoicesQuery.isPending ? (
                    <p className="text-sm text-muted">Đang tải danh sách...</p>
                  ) : modeChoicesQuery.isError ? (
                    <p className="text-sm text-danger">
                      Không thể tải danh sách lựa chọn.
                    </p>
                  ) : (modeChoicesQuery.data?.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted">
                      Chưa có dữ liệu phù hợp trong năm học này.
                    </p>
                  ) : (
                    <div
                      id={rosterIdsId}
                      className="grid max-h-40 grid-cols-1 gap-1 overflow-y-auto rounded-field border border-border bg-surface p-2 sm:grid-cols-2"
                    >
                      {(modeChoicesQuery.data ?? []).map((choice) => {
                        const checked = watchedRosterIds.includes(choice.id);
                        return (
                          <label
                            key={choice.id}
                            className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-secondary"
                          >
                            <Checkbox
                              checked={checked}
                              disabled={busy}
                              onChange={(event) => {
                                const next = event.target.checked
                                  ? [...watchedRosterIds, choice.id]
                                  : watchedRosterIds.filter(
                                      (item) => item !== choice.id,
                                    );
                                setValue("rosterIds", next, {
                                  shouldDirty: true,
                                });
                              }}
                            />
                            <span>{choice.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </FormField>
              )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id={startDateId}
            label="Từ ngày"
            error={errors.startDate?.message}
          >
            <Controller
              name="startDate"
              control={control}
              render={({ field, fieldState }) => (
                <DateField
                  id={startDateId}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={busy}
                  required
                  aria-invalid={fieldState.invalid || undefined}
                  aria-describedby={
                    fieldState.invalid ? `${startDateId}-error` : undefined
                  }
                />
              )}
            />
          </FormField>

          <FormField
            id={endDateId}
            label="Đến ngày"
            error={errors.endDate?.message}
          >
            <Controller
              name="endDate"
              control={control}
              render={({ field, fieldState }) => (
                <DateField
                  id={endDateId}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={busy}
                  required
                  aria-invalid={fieldState.invalid || undefined}
                  aria-describedby={
                    fieldState.invalid ? `${endDateId}-error` : undefined
                  }
                />
              )}
            />
          </FormField>
        </div>

        <FormField
          id={weekdaysId}
          label="Các thứ trong tuần"
          error={errors.weekdays?.message}
        >
          <Controller
            name="weekdays"
            control={control}
            render={({ field }) => {
              const selected = new Set<ScheduleWeekday>(field.value ?? []);
              return (
                <div
                  id={weekdaysId}
                  role="group"
                  aria-label="Các thứ trong tuần"
                  aria-describedby={
                    errors.weekdays ? `${weekdaysId}-error` : undefined
                  }
                  className="grid grid-cols-4 gap-2 sm:grid-cols-7"
                >
                  {scheduleWeekdays.map((day) => {
                    const active = selected.has(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        disabled={busy}
                        aria-pressed={active}
                        onClick={() => {
                          const next = new Set(selected);
                          if (active) next.delete(day);
                          else next.add(day);
                          field.onChange(normalizeWeekdays([...next]));
                        }}
                        className={cn(
                          "min-h-11 w-full rounded-field border px-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-border bg-surface text-foreground hover:bg-accent",
                        )}
                      >
                        {scheduleWeekdayLabels[day]}
                      </button>
                    );
                  })}
                </div>
              );
            }}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
          <FormField
            id={startTimeId}
            label="Giờ bắt đầu"
            error={errors.startTime?.message}
          >
            <Input
              {...register("startTime")}
              id={startTimeId}
              placeholder="HH:mm"
              inputMode="numeric"
              autoComplete="off"
              maxLength={16}
              required
              aria-invalid={errors.startTime ? true : undefined}
              aria-describedby={
                errors.startTime ? `${startTimeId}-error` : undefined
              }
            />
          </FormField>

          <FormField
            id={endTimeId}
            label="Giờ kết thúc"
            error={errors.endTime?.message}
          >
            <Input
              {...register("endTime")}
              id={endTimeId}
              placeholder="HH:mm"
              inputMode="numeric"
              autoComplete="off"
              maxLength={16}
              required
              aria-invalid={errors.endTime ? true : undefined}
              aria-describedby={
                errors.endTime ? `${endTimeId}-error` : undefined
              }
            />
          </FormField>

          <FormField
            id={earlyId}
            label="Điểm danh sớm (phút)"
            error={errors.earlyMinutes?.message}
          >
            <Input
              {...register("earlyMinutes")}
              id={earlyId}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={errors.earlyMinutes ? true : undefined}
              aria-describedby={
                errors.earlyMinutes ? `${earlyId}-error` : undefined
              }
            />
          </FormField>

          <FormField
            id={lateId}
            label="Điểm danh trễ (phút)"
            error={errors.lateMinutes?.message}
          >
            <Input
              {...register("lateMinutes")}
              id={lateId}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={errors.lateMinutes ? true : undefined}
              aria-describedby={
                errors.lateMinutes ? `${lateId}-error` : undefined
              }
            />
          </FormField>
        </div>

        {preview && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-field border border-border bg-secondary px-3 py-2 text-sm"
          >
            {preview.count > 0 ? (
              <span>
                Dự kiến tạo{" "}
                <strong className="tabular-nums">{preview.count}</strong> buổi (
                <span className="tabular-nums">{preview.firstDate}</span> –{" "}
                <span className="tabular-nums">{preview.lastDate}</span>).
              </span>
            ) : (
              <span className="text-danger">
                Không có buổi học nào khớp với khoảng ngày và các thứ đã chọn.
              </span>
            )}
          </div>
        )}
      </FormDialog>
      {replacement && (
        <ConfirmationDialog
          title="Thay thế các buổi học?"
          text="Thay đổi lịch lặp sẽ tạo lại các buổi học và thay thế giờ đã chỉnh riêng cho từng buổi."
          safeLabel="Quay lại"
          actionLabel="Thay thế và lưu"
          pending={confirming}
          onCancel={() => setReplacement(null)}
          onConfirm={() => void confirmReplacement()}
          restoreFocus={() => {
            if (open !== false && replacementTrigger.current?.isConnected)
              replacementTrigger.current.focus();
          }}
        />
      )}
      {discard && (
        <ConfirmationDialog
          open={!discardClosing && open !== false}
          onExited={() => setDiscard(false)}
          title="Bỏ thay đổi?"
          text="Bạn có thay đổi chưa lưu. Bạn muốn bỏ các thay đổi này?"
          safeLabel="Tiếp tục chỉnh sửa"
          actionLabel="Bỏ thay đổi"
          onCancel={() => setDiscardClosing(true)}
          onConfirm={() => {
            setDiscardClosing(true);
            close();
          }}
          restoreFocus={() => {
            if (open !== false && discardTrigger.current?.isConnected)
              discardTrigger.current.focus();
          }}
        />
      )}
    </>
  );
}

export function AttendanceScheduleEditorDialog({
  schedule,
  loadDetail,
  detailQueryKey,
  close,
  restoreFocus,
  now,
  save,
  open = true,
  onExited,
}: {
  schedule?: AttendanceScheduleLiveSummary;
  loadDetail?: (
    id: AttendanceScheduleId,
    signal?: AbortSignal,
  ) => Promise<AttendanceScheduleLiveDetail>;
  detailQueryKey?: readonly unknown[];
  close: () => void;
  restoreFocus: () => void;
  now?: () => Date;
  save: (values: AttendanceScheduleLiveDraft, recurrenceChanged: boolean) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const detailQuery = useQuery({
    queryKey: detailQueryKey ?? ["attendance-schedules", "detail", schedule?.id],
    queryFn: ({ signal }) => loadDetail!(schedule!.id, signal),
    enabled: Boolean(schedule && loadDetail && open),
    refetchOnMount: "always",
    retry: false,
  });

  if (!schedule) {
    return (
      <AttendanceScheduleEditorForm
        open={open}
        onExited={onExited}
        close={close}
        restoreFocus={restoreFocus}
        now={now}
        save={save}
      />
    );
  }

  if (detailQuery.isSuccess && detailQuery.isFetchedAfterMount) {
    return (
      <AttendanceScheduleEditorForm
        key={detailQuery.data.id}
        detail={detailQuery.data}
        open={open}
        onExited={onExited}
        close={close}
        restoreFocus={restoreFocus}
        now={now}
        save={save}
      />
    );
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
    >
      <DialogContent
        width="lg"
        aria-describedby={`${id}-description`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
          onExited?.();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <Dialog.Title className="text-lg font-bold">
              Chỉnh sửa lịch điểm danh
            </Dialog.Title>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Đang tải dữ liệu chi tiết của lịch điểm danh.
            </Dialog.Description>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            onClick={close}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
        <div className="px-5 py-6">
          {detailQuery.isFetching ? (
            <AsyncState state="loading" />
          ) : (
            <AsyncState
              state="error"
              message="Không thể tải chi tiết lịch điểm danh để chỉnh sửa."
              retry={() => {
                void detailQuery.refetch();
              }}
            />
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="outline" onClick={close}>
            Đóng
          </Button>
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}
