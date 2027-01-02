import { EyeOff } from "lucide-react";
import { useId, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

export type BentoCardSpan = "sm" | "md" | "lg" | "full";

const spanClasses: Record<BentoCardSpan, string> = {
  sm: "md:col-span-3 xl:col-span-4",
  md: "md:col-span-3 xl:col-span-6",
  lg: "md:col-span-6 xl:col-span-8",
  full: "md:col-span-6 xl:col-span-12",
};

export function BentoGrid({
  children,
  className,
  framed = true,
}: {
  children: ReactNode;
  className?: string;
  framed?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-flow-dense grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12",
        framed && "eym-bento-canvas p-3 sm:p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function BentoCard({
  title,
  badge,
  action,
  hide,
  span = "md",
  compact = false,
  pending = false,
  staggerIndex,
  className,
  children,
}: {
  title?: string;
  badge?: ReactNode;
  action?: ReactNode;
  hide?: () => void;
  span?: BentoCardSpan;
  compact?: boolean;
  pending?: boolean;
  staggerIndex?: number;
  className?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  const hideLabel = title ? `Ẩn ${title}` : "Ẩn thẻ";
  const style: CSSProperties | undefined =
    staggerIndex !== undefined
      ? { animationDelay: `${Math.min(staggerIndex, 8) * 45}ms` }
      : undefined;

  return (
    <section
      aria-labelledby={title && !pending ? headingId : undefined}
      style={style}
      className={cn(
        "eym-bento-card eym-card-enter flex min-h-0 flex-col",
        compact ? "p-4" : "p-4 sm:p-5",
        spanClasses[span],
        className,
      )}
    >
      {(title || badge || action || hide) && (
        <div
          className={cn(
            "flex shrink-0 flex-wrap items-center justify-between gap-2",
            !compact && "mb-3.5",
            compact && "mb-2.5",
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            {title && (
              <h2
                id={headingId}
                className={cn(
                  "truncate font-semibold",
                  compact
                    ? "text-xs font-semibold uppercase tracking-wide text-muted"
                    : "text-base text-foreground",
                )}
              >
                {title}
              </h2>
            )}
            {badge}
          </div>
          {(action || hide) && (
            <div className="flex shrink-0 items-center gap-1.5">
              {action}
              {hide && (
                <Tooltip label={hideLabel}>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={hideLabel}
                    onClick={hide}
                  >
                    <EyeOff aria-hidden className="size-3.5 text-muted" />
                  </Button>
                </Tooltip>
              )}
            </div>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

const radialToneStroke = {
  primary: "var(--color-primary)",
  blue: "var(--color-widget-blue)",
  teal: "var(--color-widget-teal)",
  violet: "var(--color-widget-violet)",
  orange: "var(--color-widget-orange)",
} as const;

export function RadialProgress({
  value,
  label,
  sublabel,
  tone = "primary",
  size = 104,
}: {
  value: number | null;
  label?: string;
  sublabel?: string;
  tone?: keyof typeof radialToneStroke;
  size?: number;
}) {
  const clamped =
    value !== null && Number.isFinite(value)
      ? Math.max(0, Math.min(100, value))
      : 0;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const displayValue =
    value !== null && Number.isFinite(value)
      ? `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)}%`
      : "—";

  return (
    <div className="flex flex-col items-center justify-center gap-1.5">
      <div
        className="relative grid place-items-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          aria-hidden="true"
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-secondary)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={radialToneStroke[tone]}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>
        <span className="absolute text-lg font-bold tabular-nums text-foreground">
          {displayValue}
        </span>
      </div>
      {label && (
        <span className="text-xs font-semibold text-foreground">{label}</span>
      )}
      {sublabel && (
        <span className="text-[11px] text-muted">{sublabel}</span>
      )}
    </div>
  );
}

export type BentoSkeletonVariant = "kpi" | "chart" | "calendar" | "list" | "ring";

export function BentoCardSkeleton({
  variant = "chart",
  span = "md",
}: {
  variant?: BentoSkeletonVariant;
  span?: BentoCardSpan;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("eym-bento-card flex flex-col gap-4 p-4 sm:p-5", spanClasses[span])}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="eym-skeleton h-4 w-32" />
        <div className="eym-skeleton h-6 w-16 rounded-full" />
      </div>

      {variant === "kpi" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-border/60 p-3">
              <div className="eym-skeleton h-3 w-16" />
              <div className="eym-skeleton h-7 w-12" />
              <div className="eym-skeleton h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      )}

      {variant === "chart" && (
        <div className="flex h-44 items-end gap-2.5 pt-4">
          {[55, 82, 46, 92, 68, 76, 60].map((height, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2">
              <div
                className="eym-skeleton w-full rounded-t-md"
                style={{ height: `${height}%` }}
              />
              <div className="eym-skeleton h-2.5 w-8" />
            </div>
          ))}
        </div>
      )}

      {variant === "calendar" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="eym-skeleton size-7 rounded-full" />
            <div className="eym-skeleton h-4 w-24" />
            <div className="eym-skeleton size-7 rounded-full" />
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 28 }, (_, i) => (
              <div key={i} className="eym-skeleton mx-auto size-7 rounded-full" />
            ))}
          </div>
        </div>
      )}

      {variant === "ring" && (
        <div className="flex flex-col items-center gap-3 py-3">
          <div className="eym-skeleton size-28 rounded-full" />
          <div className="eym-skeleton h-3 w-28" />
          <div className="eym-skeleton h-8 w-32 rounded-full" />
        </div>
      )}

      {variant === "list" && (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/50 p-2.5"
            >
              <div className="space-y-1.5">
                <div className="eym-skeleton h-3.5 w-36" />
                <div className="eym-skeleton h-2.5 w-24" />
              </div>
              <div className="eym-skeleton h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function BentoDashboardSkeleton({
  label = "Đang tải dữ liệu bảng điều khiển...",
}: {
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-label={label}>
      <span className="sr-only">{label}</span>
      <BentoGrid>
        <BentoCardSkeleton variant="kpi" span="full" />
        <BentoCardSkeleton variant="chart" span="lg" />
        <BentoCardSkeleton variant="calendar" span="sm" />
        <BentoCardSkeleton variant="list" span="md" />
        <BentoCardSkeleton variant="chart" span="md" />
      </BentoGrid>
    </div>
  );
}
