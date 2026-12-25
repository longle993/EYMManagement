import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { DateField } from "@/components/ui/date-field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { formatDisplayDate, parseDisplayDate } from "@/lib/date-only";
import {
  attendanceScheduleEditorSchema,
  type AttendanceScheduleEditorValues,
} from "./attendanceScheduleSchema";
import {
  AttendanceScheduleRuleError,
  scheduleWeekdayLabels,
  scheduleWeekdays,
  type AttendanceSchedule,
  type AttendanceScheduleDraft,
  type ScheduleWeekday,
} from "./attendanceScheduleTypes";
import {
  generateScheduleSessions,
  normalizeWeekdays,
  parseTimeToMinutes,
} from "./scheduleRecurrence";

export function AttendanceScheduleEditorDialog({
  schedule,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  schedule?: AttendanceSchedule;
  close: () => void;
  restoreFocus: () => void;
  save: (values: AttendanceScheduleDraft) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const [discard, setDiscard] = useState(false);
  const [discardClosing, setDiscardClosing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const discardTrigger = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);

  const {
    control,
    register,
    setError,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<AttendanceScheduleEditorValues, unknown, AttendanceScheduleDraft>(
    {
      resolver: zodResolver(attendanceScheduleEditorSchema),
      defaultValues: schedule
        ? {
            name: schedule.name,
            note: schedule.note,
            startDate: formatDisplayDate(schedule.startDate),
            endDate: formatDisplayDate(schedule.endDate),
            weekdays: [...schedule.weekdays],
            startTime: schedule.startTime,
            endTime: schedule.endTime,
            earlyMinutes: String(schedule.earlyMinutes),
            lateMinutes: String(schedule.lateMinutes),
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
          },
    },
  );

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
    const startMin = parseTimeToMinutes(watchedStartTime ?? "");
    const endMin = parseTimeToMinutes(watchedEndTime ?? "");
    const startTime = startMin !== null ? watchedStartTime.trim() : "08:00";
    const endTime = endMin !== null ? watchedEndTime.trim() : "10:00";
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

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await save(values);
    } catch (error) {
      if (error instanceof AttendanceScheduleRuleError && error.field) {
        setError(error.field, { message: error.message });
      } else if (error instanceof AttendanceScheduleRuleError) {
        setServerError(error.message);
      } else {
        setServerError("Không thể lưu lịch điểm danh. Vui lòng thử lại.");
      }
    }
  });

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
  const busy = isSubmitting;

  return (
    <>
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        title={
          schedule ? "Chỉnh sửa lịch điểm danh" : "Đăng ký lịch điểm danh"
        }
        description="Thiết lập khoảng ngày, các thứ lặp lại, khung giờ và thời gian điểm danh sớm/trễ."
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
            <ActionButton action="save" type="submit" loading={busy} />
          </>
        }
      >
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  className="flex flex-wrap gap-1.5"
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
                          "min-h-11 min-w-11 rounded-field border px-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              maxLength={5}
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
              maxLength={5}
              required
              aria-invalid={errors.endTime ? true : undefined}
              aria-describedby={
                errors.endTime ? `${endTimeId}-error` : undefined
              }
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
