import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function WidgetGrid({
  compact = false,
  children,
}: {
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-1 items-start gap-4",
        compact ? "sm:grid-cols-2 xl:grid-cols-4" : "lg:grid-cols-2",
      )}
    >
      {children}
    </div>
  );
}
