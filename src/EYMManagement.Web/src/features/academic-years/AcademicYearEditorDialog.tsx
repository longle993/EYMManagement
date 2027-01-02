import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, type FormEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Checkbox } from "@/components/ui/checkbox";
import { DateField } from "@/components/ui/date-field";
import { Input } from "@/components/ui/input";
import { formatDisplayDate } from "@/lib/date-only";
import { academicYearEditorSchema } from "./academicYearsSchema";
import {
  AcademicYearRuleError,
  type AcademicYear,
  type AcademicYearDraft,
} from "./academicYearsTypes";

export function AcademicYearEditorDialog({
  year,
  canDesignateCurrent,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  year?: AcademicYear;
  canDesignateCurrent?: boolean;
  close: () => void;
  restoreFocus: () => void;
  save: (values: AcademicYearDraft) => Promise<void>;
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
  } = useForm<AcademicYearDraft>({
    resolver: zodResolver(academicYearEditorSchema),
    defaultValues: year
      ? {
          name: year.name,
          startDate: formatDisplayDate(year.startDate),
          endDate: formatDisplayDate(year.endDate),
          setAsCurrent: false,
        }
      : { name: "", startDate: "", endDate: "" },
  });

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
      if (error instanceof AcademicYearRuleError && error.field) {
        setError(error.field, { message: error.message });
      } else if (error instanceof AcademicYearRuleError) {
        setServerError(error.message);
      } else {
        setServerError("Không thể lưu năm học. Vui lòng thử lại.");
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
  const startId = `${id}-startDate`;
  const currentId = id + "-current";
  const endId = `${id}-endDate`;
  const busy = isSubmitting;

  return (
    <>
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        title={year ? "Chỉnh sửa năm học" : "Thêm năm học"}
        description="Nhập tên và khoảng thời gian hiệu lực của năm học."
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
        <FormField id={nameId} label="Tên năm học" error={errors.name?.message}>
          <Input
            {...register("name")}
            id={nameId}
            autoComplete="off"
            maxLength={100}
            required
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${nameId}-error` : undefined}
          />
        </FormField>
        <FormField
          id={startId}
          label="Ngày bắt đầu"
          error={errors.startDate?.message}
        >
          <Controller
            name="startDate"
            control={control}
            render={({ field, fieldState }) => (
              <DateField
                id={startId}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={busy}
                required
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${startId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
        <FormField
          id={endId}
          label="Ngày kết thúc"
          error={errors.endDate?.message}
        >
          <Controller
            name="endDate"
            control={control}
            render={({ field, fieldState }) => (
              <DateField
                id={endId}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={busy}
                required
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${endId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
        {canDesignateCurrent && year && !year.isCurrent && (
          <div className="flex items-center gap-2 text-sm">
            <Controller
              name="setAsCurrent"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id={currentId}
                  checked={field.value ?? false}
                  onChange={(event) => field.onChange(event.target.checked)}
                  disabled={busy}
                />
              )}
            />
            <label htmlFor={currentId}>Đặt làm năm học hiện tại</label>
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
