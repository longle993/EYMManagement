import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { SelectField } from "@/components/ui/select-field";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

export const standardPageSizes = [10, 25, 50, 100] as const;
export type StandardPageSize = (typeof standardPageSizes)[number];

const pageSizeOptions = standardPageSizes.map((value) => ({
  value,
  label: String(value),
}));

function getVisiblePages(page: number, pages: number): (number | "ellipsis")[] {
  if (pages <= 5) {
    return Array.from({ length: pages }, (_, i) => i + 1);
  }
  const result: (number | "ellipsis")[] = [1];
  if (page > 3) result.push("ellipsis");
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  for (let p = start; p <= end; p++) result.push(p);
  if (page < pages - 2) result.push("ellipsis");
  result.push(pages);
  return result;
}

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
  const visiblePages = getVisiblePages(page, pages);

  return (
    <nav
      aria-label={label}
      className="flex min-h-11 shrink-0 items-center justify-between gap-1.5 border-t border-border bg-surface px-2 py-1.5 text-[11px] whitespace-nowrap sm:gap-3 sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <label
          htmlFor={`${id}-page-size`}
          className="shrink-0 font-medium text-muted"
        >
          Số dòng
        </label>
        <div className="pager-size flex h-8 w-12 shrink-0 items-center sm:w-16">
          <SelectField
            id={`${id}-page-size`}
            size="sm"
            options={pageSizeOptions}
            value={pageSize}
            onValueChange={onPageSizeChange}
          />
        </div>
        {totalCount !== undefined && (
          <span className="min-w-0 text-muted tabular-nums whitespace-normal">
            {shownCount}/{totalCount} Bản ghi
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <Tooltip label="Trang trước">
          <button
            type="button"
            aria-label="Trang trước"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="pager-arrow relative inline-flex size-8 shrink-0 items-center justify-center rounded-field border border-border bg-background text-primary transition-colors duration-150 ease-interaction hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-45 disabled:hover:border-border disabled:hover:bg-background disabled:hover:text-primary"
          >
            <ChevronLeft aria-hidden className="size-3.5" />
          </button>
        </Tooltip>

        <div className="hidden items-center gap-1 md:flex">
          {visiblePages.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                aria-hidden
                className="px-1 text-muted select-none"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Trang ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => {
                  if (item !== page) onPageChange(item);
                }}
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-field text-[11px] font-semibold tabular-nums transition-colors duration-150 ease-interaction",
                  item === page
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-primary hover:bg-accent",
                )}
              >
                {item}
              </button>
            ),
          )}
        </div>

        <form
          aria-label="Chuyển trang"
          className="flex shrink-0 items-center gap-1 text-muted tabular-nums md:ml-1"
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
          <span className="md:hidden">Trang</span>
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
                ? "pager-jump h-8 min-w-8 rounded-field border border-border bg-surface px-1 text-center text-[11px] font-medium text-foreground tabular-nums"
                : "pager-jump size-8 rounded-field border border-border bg-surface text-center text-[11px] font-medium text-foreground tabular-nums"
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
            className="pager-arrow relative inline-flex size-8 shrink-0 items-center justify-center rounded-field border border-border bg-background text-primary transition-colors duration-150 ease-interaction hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-45 disabled:hover:border-border disabled:hover:bg-background disabled:hover:text-primary"
          >
            <ChevronRight aria-hidden className="size-3.5" />
          </button>
        </Tooltip>
      </div>
    </nav>
  );
}
