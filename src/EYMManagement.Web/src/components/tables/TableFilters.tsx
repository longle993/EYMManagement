import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function TableFilters({
  label,
  search,
  onSearch,
  filters,
  advanced,
}: {
  label: string;
  search: string;
  onSearch: (value: string) => void;
  filters?: ReactNode;
  advanced?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <label className="relative block min-w-0 grow sm:grow-0 sm:basis-72">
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
        <details className="relative">
          <summary className="flex min-h-11 items-center rounded-field border border-border px-3 text-sm font-medium hover:bg-accent">
            Bộ lọc nâng cao
          </summary>
          <div className="panel absolute right-0 top-full z-30 mt-1 grid w-max max-w-[calc(100vw-2rem)] gap-3 p-3 sm:left-0 sm:right-auto">
            {advanced}
          </div>
        </details>
      )}
    </div>
  );
}
