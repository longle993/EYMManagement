import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Input } from "@/components/ui/input";
import { childDraftSchema } from "./childrenSchema";
import { divisions, type Child, type ChildDraft } from "./childrenTypes";

export function ChildEditorDialog({
  child,
  close,
  restoreFocus,
  save,
}: {
  child?: Child;
  close: () => void;
  restoreFocus: () => void;
  save: (values: ChildDraft) => Promise<void>;
}) {
  const id = useId();
  const [discard, setDiscard] = useState(false);
  const [showError, setShowError] = useState(false);
  const discardTrigger = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<ChildDraft>({
    resolver: zodResolver(childDraftSchema),
    defaultValues: child ?? {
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
  const birthDate = field("birthDate");
  const division = field("division");
  const classroom = field("classroom");
  const busy = isSubmitting;
  return (
    <>
      <FormDialog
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
          id={birthDate.props.id}
          label="Ngày sinh"
          error={birthDate.error}
        >
          <Input {...birthDate.props} type="date" required />
        </FormField>
        <FormField id={division.props.id} label="Ngành" error={division.error}>
          <select
            {...division.props}
            className="field w-full aria-invalid:border-danger"
            required
          >
            <option value="">Chọn ngành</option>
            {divisions.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </FormField>
        <FormField id={classroom.props.id} label="Lớp" error={classroom.error}>
          <Input {...classroom.props} maxLength={80} />
        </FormField>
      </FormDialog>
      {discard && (
        <ConfirmationDialog
          title="Bỏ thay đổi?"
          text="Bạn có thay đổi chưa lưu. Bạn muốn bỏ các thay đổi này?"
          safeLabel="Tiếp tục chỉnh sửa"
          actionLabel="Bỏ thay đổi"
          onCancel={() => setDiscard(false)}
          onConfirm={close}
          restoreFocus={() => {
            if (discardTrigger.current?.isConnected)
              discardTrigger.current.focus();
          }}
        />
      )}
    </>
  );
}
