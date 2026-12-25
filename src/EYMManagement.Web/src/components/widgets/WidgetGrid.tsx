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
          ? "shrink-0 items-start sm:grid-cols-2 md:grid-cols-4"
          : fillHeight
            ? "md:min-h-0 md:flex-1 md:grid-cols-2 md:auto-rows-fr"
            : "items-start lg:grid-cols-2",
      )}
    >
      {children}
    </div>
  );
}
