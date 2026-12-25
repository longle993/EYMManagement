import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Input } from "@/components/ui/input";
import { divisionDraftSchema } from "./divisionSchema";
import {
  DivisionRuleError,
  type Division,
  type DivisionDraft,
} from "./divisionTypes";

export function DivisionEditorDialog({
  division,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  division?: Division;
  close: () => void;
  restoreFocus: () => void;
  save: (values: DivisionDraft) => Promise<void>;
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
    register,
    setError,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<DivisionDraft>({
    resolver: zodResolver(divisionDraftSchema),
    defaultValues: division ? { name: division.name } : { name: "" },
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
      if (error instanceof DivisionRuleError && error.field) {
        setError(error.field, { message: error.message });
      } else if (error instanceof DivisionRuleError) {
        setServerError(error.message);
      } else {
        setServerError("Không thể lưu ngành. Vui lòng thử lại.");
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
  const busy = isSubmitting;

  return (
    <>
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        title={division ? "Chỉnh sửa ngành" : "Thêm ngành"}
        description="Nhập tên ngành sinh hoạt."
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
        <FormField id={nameId} label="Tên ngành" error={errors.name?.message}>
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
