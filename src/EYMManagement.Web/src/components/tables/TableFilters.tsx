import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Popover } from "radix-ui";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

export function TableFilters({
  label,
  search,
  onSearch,
  filters,
  advanced,
  compact = false,
}: {
  label: string;
  search: string;
  onSearch: (value: string) => void;
  filters?: ReactNode;
  advanced?: ReactNode;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-end gap-2.5",
        compact && "table-filters-compact lg:flex-nowrap lg:justify-end",
      )}
    >
      <label
        className={cn(
          "relative flex min-w-0 grow items-center sm:grow-0",
          compact ? "min-h-8 basis-44 xl:basis-60" : "min-h-10 sm:basis-72",
        )}
      >
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted"
        />
        <span className="sr-only">{label}</span>
        <Input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={label}
          className="pl-8"
        />
      </label>
      {filters}
      {advanced && (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger
            className={cn(
              "flex shrink-0 items-center rounded-field border border-border bg-surface px-2.5 font-medium whitespace-nowrap transition-colors hover:bg-accent",
              compact ? "min-h-8 text-[11px]" : "min-h-10 text-xs",
            )}
          >
            Bộ lọc nâng cao
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              inert={!open}
              aria-label="Bộ lọc nâng cao"
              align="end"
              sideOffset={5}
              collisionPadding={8}
              className="eym-popup panel z-50 grid w-72 max-w-[var(--radix-popover-content-available-width)] gap-3 p-3"
            >
              {advanced}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}
