import { useRef, type ReactNode } from "react";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function ConfirmationDialog({
  title,
  text,
  safeLabel,
  actionLabel,
  destructive,
  pending = false,
  confirmDisabled = false,
  secondaryAction,
  error,
  onCancel,
  onConfirm,
  restoreFocus,
  open = true,
  onExited,
}: {
  title: string;
  text: ReactNode;
  safeLabel: string;
  actionLabel: string;
  destructive?: boolean;
  pending?: boolean;
  confirmDisabled?: boolean;
  secondaryAction?: ReactNode;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
  restoreFocus: () => void;
  open?: boolean;
  onExited?: () => void;
}) {
  const safe = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(open) => {
        if (!open && !pending) onCancel();
      }}
    >
      <AlertDialogContent
        inert={!open}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          safe.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
          if (!open) onExited?.();
        }}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          if (!pending) onCancel();
        }}
      >
        <div>
          <AlertDialog.Title className="text-xl font-semibold">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted">
            {text}
          </AlertDialog.Description>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-field bg-danger-surface p-3 text-sm text-danger"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialog.Cancel asChild>
            <button
              ref={safe}
              type="button"
              disabled={pending}
              className="field font-medium hover:bg-accent"
            >
              {safeLabel}
            </button>
          </AlertDialog.Cancel>
          {secondaryAction}
          <Button
            variant={destructive ? "destructive" : "primary"}
            loading={pending}
            disabled={confirmDisabled}
            onClick={onConfirm}
          >
            {actionLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog.Root>
  );
}
