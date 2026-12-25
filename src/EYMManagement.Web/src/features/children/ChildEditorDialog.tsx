import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, type FormEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { formatDisplayDate } from "@/lib/date-only";
import { SelectField } from "@/components/ui/select-field";
import type { Division } from "@/features/divisions/divisionTypes";
import { childEditorSchema } from "./childrenSchema";
import type { Child, ChildDraft } from "./childrenTypes";

export function ChildEditorDialog({
  child,
  divisions,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  child?: Child;
  divisions: readonly Division[];
  close: () => void;
  restoreFocus: () => void;
  save: (values: ChildDraft) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const divisionOptions = divisions.map((division) => ({
    value: division.id,
    label: division.name,
  }));
  const activeDivision = child
    ? child.divisionId
      ? divisions.find((division) => division.id === child.divisionId)
      : divisions.find((division) => division.name === child.division)
    : undefined;
  const orphanOptionValue =
    child && !activeDivision && child.division
      ? (child.divisionId ?? `__orphan__:${child.division}`)
      : null;
  if (orphanOptionValue && child?.division) {
    divisionOptions.push({
      value: orphanOptionValue,
      label: `${child.division} (đã xóa)`,
    });
  }
  const initialDivision = child
    ? (activeDivision?.id ?? orphanOptionValue ?? child.division)
    : "";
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
  } = useForm<ChildDraft>({
    resolver: zodResolver(childEditorSchema),
    defaultValues: child
      ? {
          name: child.name,
          birthDate: formatDisplayDate(child.birthDate),
          division: initialDivision,
          classroom: child.classroom,
        }
      : {
          name: "",
          birthDate: "",
          division: "",
          classroom: "",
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

  function field(name: keyof ChildDraft) {
    const error = errors[name]?.message;
    const fieldId = `${id}-${name}`;
    return {
      error,
      props: {
        ...register(name),
        id: fieldId,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${fieldId}-error` : undefined,
      },
    };
  }

  const name = field("name");
  const dateId = `${id}-birthDate`;
  const divisionId = `${id}-division`;
  const classroom = field("classroom");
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
        <FormField id={name.props.id} label="Họ và tên" error={name.error}>
          <Input {...name.props} autoComplete="off" maxLength={100} required />
        </FormField>
        <FormField
          id={dateId}
          label="Ngày sinh"
          error={errors.birthDate?.message}
        >
          <Controller
            name="birthDate"
            control={control}
            render={({ field, fieldState }) => (
              <DateField
                id={dateId}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={busy}
                required
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${dateId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
        <FormField
          id={divisionId}
          label="Ngành"
          error={errors.division?.message}
        >
          <Controller
            name="division"
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                ref={field.ref}
                id={divisionId}
                options={divisionOptions}
                value={
                  divisionOptions.find((option) => option.value === field.value)
                    ?.value ?? null
                }
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="Chọn ngành"
                disabled={busy}
                searchable
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${divisionId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
        <FormField id={classroom.props.id} label="Lớp" error={classroom.error}>
          <Input {...classroom.props} maxLength={80} />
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
