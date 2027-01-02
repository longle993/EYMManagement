import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { cn } from "@/lib/cn";

const MONTHS = Array.from({ length: 12 }, (_, index) => ({
  month: index + 1,
  label: `Tháng ${index + 1}`,
}));

function parseViewMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value.trim());
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) };
}

function formatViewMonth(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

export function MonthFilterField({
  id,
  value,
  currentMonth,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  currentMonth: string;
  onChange: (month: string) => void;
  disabled?: boolean;
}) {
  const parsed = parseViewMonth(value) ?? parseViewMonth(currentMonth) ?? {
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  };
  const currentParsed = parseViewMonth(currentMonth);
  const [open, setOpen] = useState(false);
  const [displayYear, setDisplayYear] = useState(parsed.year);

  function handleOpenChange(next: boolean) {
    if (next) {
      setDisplayYear(parsed.year);
    }
    setOpen(next);
  }

  function selectMonth(year: number, month: number) {
    onChange(formatViewMonth(year, month));
    setOpen(false);
  }

  const displayLabel = `Tháng ${String(parsed.month).padStart(2, "0")}/${String(parsed.year).padStart(4, "0")}`;

  return (
    <Popover.Root open={open && !disabled} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-8 w-36 items-center justify-between gap-2 rounded-field border border-border bg-card px-2.5 text-xs font-medium text-ink tabular-nums transition-colors",
            "hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            "disabled:cursor-not-allowed disabled:opacity-50",
          )}
        >
          <span>{displayLabel}</span>
          <CalendarDays aria-hidden className="size-3.5 shrink-0 text-muted" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-64 rounded-card border border-border bg-card p-3 shadow-lg"
        >
          <div className="mb-2.5 flex items-center justify-between gap-1">
            <button
              type="button"
              aria-label="Năm trước"
              disabled={displayYear <= 1900}
              onClick={() => setDisplayYear((y) => Math.max(1900, y - 1))}
              className="grid size-8 place-items-center rounded-field text-ink hover:bg-accent disabled:opacity-40"
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>
            <span className="text-sm font-semibold text-ink tabular-nums">
              Năm {displayYear}
            </span>
            <button
              type="button"
              aria-label="Năm sau"
              disabled={displayYear >= 9999}
              onClick={() => setDisplayYear((y) => Math.min(9999, y + 1))}
              className="grid size-8 place-items-center rounded-field text-ink hover:bg-accent disabled:opacity-40"
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map(({ month, label }) => {
              const isSelected =
                parsed.year === displayYear && parsed.month === month;
              const isCurrent =
                currentParsed?.year === displayYear &&
                currentParsed?.month === month;
              return (
                <button
                  key={month}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectMonth(displayYear, month)}
                  className={cn(
                    "h-8 rounded-field px-2 text-xs font-medium transition-colors",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : isCurrent
                        ? "border border-primary/50 bg-accent/60 text-primary hover:bg-accent"
                        : "text-ink hover:bg-accent",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex justify-end border-t border-border pt-2">
            <button
              type="button"
              onClick={() => {
                if (currentParsed) {
                  selectMonth(currentParsed.year, currentParsed.month);
                }
              }}
              className="rounded-field px-2 py-1 text-xs font-medium text-primary hover:bg-accent"
            >
              Tháng hiện tại
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
