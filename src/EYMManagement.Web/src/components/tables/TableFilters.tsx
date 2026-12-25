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
        "flex min-w-0 flex-wrap items-end gap-3",
        compact && "lg:flex-nowrap lg:justify-end",
      )}
    >
      <label
        className={cn(
          "relative block min-w-0 grow sm:grow-0",
          compact ? "basis-44 xl:basis-64" : "sm:basis-72",
        )}
      >
        <Search
          aria-hidden
          className="absolute left-3 top-3.5 size-4 text-muted"
        />
        <span className="sr-only">{label}</span>
        <Input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={label}
          className="pl-9"
        />
      </label>
      {filters}
      {advanced && (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger className="flex min-h-11 shrink-0 items-center rounded-field border border-border px-3 text-sm font-medium whitespace-nowrap transition-colors hover:bg-accent">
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
