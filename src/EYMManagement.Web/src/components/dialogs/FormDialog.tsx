import { X } from "lucide-react";
import type { FormEventHandler, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export function FormDialog({
  id,
  title,
  description,
  children,
  footer,
  close,
  onSubmit,
  restoreFocus,
  pending = false,
  open = true,
  onExited,
  width = "md",
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
  footer: ReactNode;
  close: () => void;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  restoreFocus: () => void;
  pending?: boolean;
  open?: boolean;
  onExited?: () => void;
  width?: "sm" | "md" | "lg" | "xl";
}) {
  const hasDescription = Boolean(description?.trim());
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <DialogContent
        width={width}
        inert={!open}
        fullscreenMobile
        aria-describedby={hasDescription ? undefined : undefined}
        className="grid-rows-[auto_minmax(0,1fr)]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
          if (!open) onExited?.();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          if (!pending) close();
        }}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <Dialog.Title className="text-xl font-semibold">
              {title}
            </Dialog.Title>
            {hasDescription && (
              <Dialog.Description className="mt-1 text-sm text-muted">
                {description}
              </Dialog.Description>
            )}
          </div>
          <Tooltip label="Đóng">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Đóng"
              disabled={pending}
              onClick={close}
            >
              <X aria-hidden className="size-5" />
            </Button>
          </Tooltip>
        </header>
        <form
          id={id}
          onSubmit={onSubmit}
          noValidate
          className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto]"
        >
          <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-5">
            {children}
          </div>
          <footer className="flex flex-wrap justify-end gap-2 border-t border-border bg-surface px-5 py-3">
            {footer}
          </footer>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
