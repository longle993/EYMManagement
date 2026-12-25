import { AlertDialog } from "radix-ui";
import type { ComponentProps } from "react";

export function AlertDialogContent(
  props: ComponentProps<typeof AlertDialog.Content>,
) {
  return (
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="eym-backdrop fixed inset-0 z-60 bg-foreground/40" />
      <AlertDialog.Content
        {...props}
        className="eym-backdrop fixed inset-x-4 top-1/2 z-60 mx-auto max-w-md -translate-y-1/2 space-y-4 rounded-dialog border border-border bg-surface p-5 shadow-xl outline-none"
      />
    </AlertDialog.Portal>
  );
}

export { AlertDialog };
