import { Dialog } from "radix-ui";
import { cn } from "@/lib/cn";
import type { ComponentProps } from "react";

const dialogWidths = {
  sm: "sm:max-w-[400px]",
  md: "sm:max-w-[560px]",
  lg: "sm:max-w-[800px]",
  xl: "sm:max-w-[1024px]",
};

type DialogContentProps = ComponentProps<typeof Dialog.Content> & {
  width?: keyof typeof dialogWidths;
  fullscreenMobile?: boolean;
};

export function DialogContent({
  width = "md",
  fullscreenMobile,
  className,
  ...props
}: DialogContentProps) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="eym-backdrop fixed inset-0 z-50 bg-foreground/40" />
      <Dialog.Content
        {...props}
        className={cn(
          "eym-backdrop fixed inset-x-4 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] -translate-y-1/2 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-dialog border border-border bg-surface shadow-xl outline-none sm:inset-x-8 sm:mx-auto",
          dialogWidths[width],
          fullscreenMobile &&
            "max-sm:inset-0 max-sm:max-h-[100dvh] max-sm:translate-y-0 max-sm:rounded-none",
          className,
        )}
      />
    </Dialog.Portal>
  );
}

export { Dialog };
