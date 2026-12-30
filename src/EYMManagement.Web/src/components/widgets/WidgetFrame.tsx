import { EyeOff } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

export function WidgetFrame({
  name,
  hide,
  children,
  pending = false,
  compact = false,
}: {
  name: string;
  hide: () => void;
  children: ReactNode;
  pending?: boolean;
  compact?: boolean;
}) {
  const heading = useId();
  const label = `Ẩn ${name}`;
  return (
    <section
      aria-labelledby={pending ? undefined : heading}
      className={cn(
        "panel flex h-full min-h-0 flex-col",
        compact ? "px-3.5 py-2.5" : "p-3.5",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-between gap-2",
          !compact && "border-b border-border/60 pb-2",
        )}
      >
        <h2
          id={heading}
          className={cn(
            "font-semibold",
            compact ? "text-xs text-muted" : "text-sm text-foreground",
          )}
        >
          {name}
        </h2>
        <Tooltip label={label}>
          <Button size="icon" variant="ghost" aria-label={label} onClick={hide}>
            <EyeOff aria-hidden className="size-3.5 text-muted" />
          </Button>
        </Tooltip>
      </div>
      <div
        className={cn(
          "min-h-0 flex-1 md:overflow-y-auto",
          compact ? "mt-1" : "mt-2.5",
        )}
      >
        {children}
      </div>
    </section>
  );
}
