import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function WidgetGrid({
  compact = false,
  fillHeight = false,
  children,
}: {
  compact?: boolean;
  fillHeight?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-1 gap-3",
        compact
          ? "shrink-0 md:grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))]"
          : fillHeight
            ? "md:min-h-0 md:flex-1 md:grid-cols-2 md:auto-rows-fr md:[&>*:only-child]:col-span-2"
            : "items-start lg:grid-cols-2",
      )}
    >
      {children}
    </div>
  );
}
