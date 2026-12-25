import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { SelectField } from "@/components/ui/select-field";
import { Tooltip } from "@/components/ui/tooltip";

export const standardPageSizes = [10, 25, 50, 100] as const;
export type StandardPageSize = (typeof standardPageSizes)[number];

const pageSizeOptions = standardPageSizes.map((value) => ({
  value,
  label: String(value),
}));

export function TablePagination({
  label,
  page,
  pages,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
}: {
  label: string;
  page: number;
  pages: number;
  pageSize: StandardPageSize;
  totalCount?: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: StandardPageSize) => void;
}) {
  const id = useId();
  const [pageDraft, setPageDraft] = useState<string | null>(null);
  const shownCount =
    totalCount === undefined
      ? 0
      : totalCount === 0
        ? 0
        : Math.min(page * pageSize, totalCount);
  const multiDigitPages = String(pages).length >= 3;

  return (
    <nav
      aria-label={label}
      className="flex items-center gap-0.5 overflow-x-auto px-1 py-1.5 text-[11px] whitespace-nowrap sm:gap-2 sm:px-4 sm:text-xs"
    >
      <label
        htmlFor={`${id}-page-size`}
        className="shrink-0 font-medium text-muted"
      >
        Số dòng
      </label>
      <div className="w-11 shrink-0 sm:w-16">
        <SelectField
          id={`${id}-page-size`}
          size="sm"
          options={pageSizeOptions}
          value={pageSize}
          onValueChange={onPageSizeChange}
        />
      </div>
      <Tooltip label="Trang trước">
        <button
          type="button"
          aria-label="Trang trước"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-field border border-border bg-surface text-foreground transition-colors duration-150 ease-interaction hover:bg-accent disabled:opacity-55"
        >
          <ChevronLeft aria-hidden className="size-3.5" />
        </button>
      </Tooltip>
      <form
        aria-label="Chuyển trang"
        className="flex shrink-0 items-center gap-0.5 text-muted tabular-nums sm:gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          const target = Number(pageDraft);
          if (
            pageDraft &&
            /^\d+$/.test(pageDraft) &&
            target >= 1 &&
            target <= pages &&
            target !== page
          ) {
            onPageChange(target);
          }
          setPageDraft(null);
        }}
      >
        <span>Trang</span>
        <input
          type="text"
          aria-label="Đến trang"
          title="Nhập số trang rồi nhấn Enter"
          inputMode="numeric"
          enterKeyHint="go"
          value={pageDraft ?? page}
          onChange={(event) => setPageDraft(event.currentTarget.value)}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => setPageDraft(null)}
          style={
            multiDigitPages
              ? { width: `calc(${String(pages).length}ch + 0.75rem)` }
              : undefined
          }
          className={
            multiDigitPages
              ? "h-8 min-w-8 rounded-field border border-border bg-surface px-1 text-center text-xs font-medium text-foreground tabular-nums"
              : "size-8 rounded-field border border-border bg-surface text-center text-xs font-medium text-foreground tabular-nums"
          }
        />
        <span>/{pages}</span>
      </form>
      <Tooltip label="Trang sau">
        <button
          type="button"
          aria-label="Trang sau"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-field border border-border bg-surface text-foreground transition-colors duration-150 ease-interaction hover:bg-accent disabled:opacity-55"
        >
          <ChevronRight aria-hidden className="size-3.5" />
        </button>
      </Tooltip>
      {totalCount !== undefined && (
        <span className="shrink-0 text-muted tabular-nums">
          {shownCount}/{totalCount} Bản ghi
        </span>
      )}
    </nav>
  );
}
