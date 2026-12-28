import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, type FormEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { DateField } from "@/components/ui/date-field";
import { Input } from "@/components/ui/input";
import { formatDisplayDate } from "@/lib/date-only";
import { liveChildEditorSchema } from "./childrenSchema";
import type { LiveChild, LiveChildDraft } from "./childrenTypes";

export function ChildEditorDialog({
  child,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  child?: LiveChild;
  close: () => void;
  restoreFocus: () => void;
  save: (values: LiveChildDraft) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const [discard, setDiscard] = useState(false);
  const [discardClosing, setDiscardClosing] = useState(false);
  const [showError, setShowError] = useState(false);
  const discardTrigger = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const {
    control,
    register,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<LiveChildDraft>({
    resolver: zodResolver(liveChildEditorSchema),
    defaultValues: child
      ? {
          saintName: child.saintName,
          surnameAndMiddleName: child.surnameAndMiddleName,
          givenName: child.givenName,
          dateOfBirth: formatDisplayDate(child.dateOfBirth),
          parentPhone: child.parentPhone,
        }
      : {
          saintName: "",
          surnameAndMiddleName: "",
          givenName: "",
          dateOfBirth: "",
          parentPhone: "",
        },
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
    setShowError(false);
    try {
      await save(values);
    } catch {
      setShowError(true);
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

  const saintId = `${id}-saintName`;
  const surnameId = `${id}-surnameAndMiddleName`;
  const givenId = `${id}-givenName`;
  const birthId = `${id}-dateOfBirth`;
  const phoneId = `${id}-parentPhone`;
  const busy = isSubmitting;

  return (
    <>
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        title={child ? "Chỉnh sửa thiếu nhi" : "Thêm thiếu nhi"}
        description="Nhập thông tin cơ bản của thiếu nhi."
        close={requestClose}
        restoreFocus={restoreFocus}
        onSubmit={attemptSubmit}
        pending={busy}
        footer={
          <>
            {showError && (
              <p
                role="alert"
                className="w-full rounded-field bg-danger-surface p-2 text-sm text-danger"
              >
                Không thể lưu thay đổi. Vui lòng thử lại.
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
          id={saintId}
          label="Tên thánh"
          error={errors.saintName?.message}
        >
          <Input
            {...register("saintName")}
            id={saintId}
            autoComplete="off"
            maxLength={60}
            aria-invalid={errors.saintName ? true : undefined}
            aria-describedby={errors.saintName ? `${saintId}-error` : undefined}
          />
        </FormField>
        <FormField
          id={surnameId}
          label="Họ và tên đệm"
          error={errors.surnameAndMiddleName?.message}
        >
          <Input
            {...register("surnameAndMiddleName")}
            id={surnameId}
            autoComplete="off"
            maxLength={80}
            required
            aria-invalid={errors.surnameAndMiddleName ? true : undefined}
            aria-describedby={
              errors.surnameAndMiddleName ? `${surnameId}-error` : undefined
            }
          />
        </FormField>
        <FormField id={givenId} label="Tên" error={errors.givenName?.message}>
          <Input
            {...register("givenName")}
            id={givenId}
            autoComplete="off"
            maxLength={40}
            required
            aria-invalid={errors.givenName ? true : undefined}
            aria-describedby={errors.givenName ? `${givenId}-error` : undefined}
          />
        </FormField>
        <FormField
          id={birthId}
          label="Ngày sinh"
          error={errors.dateOfBirth?.message}
        >
          <Controller
            name="dateOfBirth"
            control={control}
            render={({ field, fieldState }) => (
              <DateField
                id={birthId}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={busy}
                required
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${birthId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
        <FormField
          id={phoneId}
          label="Số điện thoại phụ huynh"
          error={errors.parentPhone?.message}
        >
          <Input
            {...register("parentPhone")}
            id={phoneId}
            autoComplete="off"
            maxLength={20}
            aria-invalid={errors.parentPhone ? true : undefined}
            aria-describedby={
              errors.parentPhone ? `${phoneId}-error` : undefined
            }
          />
        </FormField>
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
