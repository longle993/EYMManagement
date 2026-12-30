import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Input } from "@/components/ui/input";
import { formatDisplayDate } from "@/lib/date-only";
import {
  createLessonOccurrenceSchema,
  formatTimeMinutes,
  lessonEditCutoff,
} from "./attendanceScheduleSchema";
import {
  AttendanceScheduleRuleError,
  type AttendanceScheduleLiveSummary,
  type AttendanceScheduleSession,
  type LessonOccurrenceHours,
} from "./attendanceScheduleTypes";

export function LessonOccurrenceEditorDialog({
  lesson,
  schedule,
  now,
  close,
  restoreFocus,
  save,
}: {
  lesson: AttendanceScheduleSession;
  schedule: Pick<AttendanceScheduleLiveSummary, "earlyMinutesText" | "lateMinutesText">;
  now: () => Date;
  close: () => void;
  restoreFocus: () => void;
  save: (hours: LessonOccurrenceHours) => Promise<void>;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [discard, setDiscard] = useState(false);
  const discardTrigger = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<LessonOccurrenceHours>({
    resolver: zodResolver(createLessonOccurrenceSchema(lesson)),
    defaultValues: {
      startTime: formatTimeMinutes(lesson.startTime),
      endTime: formatTimeMinutes(lesson.endTime),
    },
  });

  const submit = handleSubmit(async (hours) => {
    setError(null);
    const currentNow = now().getTime();
    const existingCutoff = lessonEditCutoff(lesson.date, lesson, schedule);
    const proposedCutoff = lessonEditCutoff(lesson.date, hours, schedule);
    if (
      !Number.isFinite(existingCutoff) ||
      !Number.isFinite(proposedCutoff) ||
      currentNow >= existingCutoff ||
      currentNow >= proposedCutoff
    ) {
      setError(
        "Thời gian điểm danh của buổi học đã mở hoặc đã bắt đầu, không thể sửa giờ.",
      );
      return;
    }
    try {
      await save(hours);
      close();
    } catch (failure) {
      setError(failure instanceof AttendanceScheduleRuleError
        ? failure.message
        : "Không thể lưu giờ buổi học. Vui lòng thử lại.");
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

  function requestClose() {
    if (submitting.current) return;
    if (isDirty && !error) {
      discardTrigger.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
      setDiscard(true);
      return;
    }
    close();
  }

  const timeFields = [
    { name: "startTime", label: "Giờ bắt đầu" },
    { name: "endTime", label: "Giờ kết thúc" },
  ] as const;

  return (
    <>
      <FormDialog
        id={id}
        title="Sửa giờ buổi học"
        description="Cập nhật giờ bắt đầu và kết thúc của buổi học này."
        close={requestClose}
        restoreFocus={restoreFocus}
        onSubmit={attemptSubmit}
        pending={isSubmitting}
        footer={
          <>
            {error && <p role="alert" className="w-full rounded-field bg-danger-surface p-2 text-sm text-danger">{error}</p>}
            <ActionButton action="cancel" disabled={isSubmitting} onClick={requestClose} />
            <ActionButton action="save" type="submit" loading={isSubmitting} />
          </>
        }
      >
        <dl>
          <dt className="text-sm text-muted">Ngày buổi học</dt>
          <dd className="font-medium tabular-nums">{formatDisplayDate(lesson.date)}</dd>
        </dl>
        <div className="grid gap-3 sm:grid-cols-2">
          {timeFields.map(({ name, label }) => {
            const fieldId = `${id}-${name}`;
            const message = errors[name]?.message;
            return (
              <FormField key={name} id={fieldId} label={label} error={message}>
                <Input
                  {...register(name)}
                  id={fieldId}
                  autoComplete="off"
                  inputMode="numeric"
                  maxLength={16}
                  placeholder="HH:mm"
                  readOnly={isSubmitting}
                  required
                  aria-invalid={Boolean(message) || undefined}
                  aria-describedby={message ? `${fieldId}-error` : undefined}
                />
              </FormField>
            );
          })}
        </div>
      </FormDialog>
      {discard && (
        <ConfirmationDialog
          title="Bỏ thay đổi?"
          text="Bạn có thay đổi chưa lưu. Bạn muốn bỏ các thay đổi này?"
          safeLabel="Tiếp tục chỉnh sửa"
          actionLabel="Bỏ thay đổi"
          onCancel={() => setDiscard(false)}
          onConfirm={close}
          restoreFocus={() => discardTrigger.current?.focus()}
        />
      )}
    </>
  );
}
