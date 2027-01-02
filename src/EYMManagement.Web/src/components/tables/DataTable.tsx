import { ActionButton } from "@/components/buttons/ActionButton";
import { getTableActionEligibility } from "./tableActions";

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type Updater,
  type VisibilityState,
} from "@tanstack/react-table";
import { useState, type ReactNode } from "react";
import { ColumnVisibilityControl } from "./ColumnVisibilityControl";
import { cn } from "@/lib/cn";

function SortIndicator({
  direction,
}: {
  direction?: "ascending" | "descending";
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 10 14"
      className="h-3.5 w-2.5 shrink-0"
      fill="currentColor"
    >
      <path
        d="M5 1.2L8.6 5.5H1.4L5 1.2Z"
        className={
          direction === "ascending"
            ? "text-primary opacity-100"
            : direction === "descending"
              ? "text-muted opacity-25"
              : "text-muted opacity-40"
        }
      />
      <path
        d="M5 12.8L1.4 8.5H8.6L5 12.8Z"
        className={
          direction === "descending"
            ? "text-primary opacity-100"
            : direction === "ascending"
              ? "text-muted opacity-25"
              : "text-muted opacity-40"
        }
      />
    </svg>
  );
}

interface DataTableProps<T, V> {
  label: string;
  data: T[];
  columns: ColumnDef<T, V>[];
  rowId: (row: T) => string;
  optionalColumns?: Readonly<Record<string, string>>;
  selection?: {
    value: RowSelectionState;
    onChange: (updater: Updater<RowSelectionState>) => void;
  };
  pinnedColumn?: string;
  rowClickSelection?: boolean;
  fillHeight?: boolean;
  columnVisibility?: {
    value: VisibilityState;
    onChange: (updater: Updater<VisibilityState>) => void;
  };
  sort?: {
    columns: readonly string[];
    column: string;
    direction: "ascending" | "descending";
    onChange: (column: string) => void;
    onHideActive: () => void;
    onClear?: () => void;
  };
}

export function DataTable<T, V>({
  label,
  data,
  columns,
  rowId,
  optionalColumns,
  selection,
  pinnedColumn,
  rowClickSelection,
  fillHeight = false,
  columnVisibility,
  sort,
}: DataTableProps<T, V>) {
  const [localVisibility, setVisibility] = useState<VisibilityState>({});
  const [sortCleared, setSortCleared] = useState(false);
  const visibility = columnVisibility?.value ?? localVisibility;
  const activeSortColumn = sortCleared ? undefined : sort?.column;
  const activeSortDirection = sortCleared ? undefined : sort?.direction;

  function handleSortClick(columnId: string) {
    if (!sort) return;
    if (activeSortColumn === columnId && activeSortDirection === "descending") {
      setSortCleared(true);
      if (sort.onClear) sort.onClear();
      else sort.onHideActive();
      return;
    }
    setSortCleared(false);
    sort.onChange(columnId);
  }
  const table = useReactTable({
    data,
    columns,
    getRowId: rowId,
    getCoreRowModel: getCoreRowModel(),
    enableRowSelection: Boolean(selection),
    state: {
      rowSelection: selection?.value ?? {},
      columnVisibility: sort
        ? { ...visibility, [sort.column]: true }
        : visibility,
    },
    onRowSelectionChange: selection?.onChange,
    onColumnVisibilityChange: columnVisibility?.onChange ?? setVisibility,
  });

  return (
    <>
      {optionalColumns && (
        <div className="flex shrink-0 justify-end border-b border-border/70 bg-surface px-3 py-0.5">
          <ColumnVisibilityControl
            columns={Object.entries(optionalColumns).flatMap(([id, label]) => {
              const column = table.getColumn(id);
              return column
                ? [{ id, label, visible: column.getIsVisible() }]
                : [];
            })}
            onVisibilityChange={(id, visible) => {
              table.getColumn(id)?.toggleVisibility(visible);
              if (!visible && sort?.column === id) {
                setSortCleared(false);
                sort.onHideActive();
              }
            }}
          />
        </div>
      )}
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className={cn(
          "relative min-w-0 overflow-auto",
          fillHeight
            ? "max-h-[29rem] md:max-h-none md:min-h-0 md:flex-1"
            : "max-h-[29rem]",
        )}
      >
        <table className="w-full min-w-max table-auto border-separate border-spacing-0 text-left text-sm">
          <thead className="sticky top-0 z-20 bg-surface">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={
                      activeSortColumn === header.column.id
                        ? activeSortDirection
                        : undefined
                    }
                    className={cn(
                      "h-11 border-b-2 border-border bg-surface px-3 text-left text-[13px] font-semibold text-foreground whitespace-nowrap",
                      header.column.id === pinnedColumn && "sticky right-0",
                    )}
                  >
                    {sort?.columns.includes(header.column.id) &&
                    !header.isPlaceholder ? (
                      <button
                        type="button"
                        onClick={() => handleSortClick(header.column.id)}
                        className="flex min-h-9 w-full items-center justify-between gap-2 rounded-field font-semibold text-foreground transition-colors hover:text-primary"
                      >
                        <span>
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                        </span>
                        <SortIndicator
                          direction={
                            activeSortColumn === header.column.id
                              ? activeSortDirection
                              : undefined
                          }
                        />
                      </button>
                    ) : header.isPlaceholder ? null : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={
                  rowClickSelection
                    ? (event) => {
                        if (
                          event.target instanceof Element &&
                          event.target.closest(
                            "button,input,label,a,select,textarea,[role='button']",
                          )
                        )
                          return;
                        if (window.getSelection()?.type !== "Range")
                          row.toggleSelected();
                      }
                    : undefined
                }
                className={cn(
                  "group/row bg-surface transition-colors hover:bg-background",
                  rowClickSelection && "cursor-pointer",
                  row.getIsSelected() && "bg-accent hover:bg-accent",
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={cn(
                      "h-11 border-b border-border/60 px-3 text-[13.5px] text-foreground",
                      cell.column.id === pinnedColumn &&
                        "sticky right-0 bg-inherit",
                    )}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function TableActions({
  count,
  bulkDelete = false,
  onCreate,
  onView,
  onEdit,
  onDelete,
  onImport,
  onExport,
  viewEnabled,
  editEnabled,
  deleteEnabled,
  extraActions,
  compact = false,
}: {
  count: number;
  bulkDelete?: boolean;
  onCreate: () => void;
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onImport?: () => void;
  onExport?: () => void;
  viewEnabled?: boolean;
  editEnabled?: boolean;
  deleteEnabled?: boolean;
  extraActions?: ReactNode;
  compact?: boolean;
}) {
  const enabled = getTableActionEligibility(count, { bulkDelete });
  return (
    <div
      role="toolbar"
      aria-label="Thao tác danh sách"
      className="flex flex-wrap items-center gap-1"
      data-compact={compact || undefined}
    >
      <ActionButton
        action="create"
        display="responsive"
        size="sm"
        className="min-h-11 min-w-11"
        onClick={onCreate}
      />
      {onView && (
        <ActionButton
          action="view"
          display="responsive"
          size="sm"
          variant="outline"
          disabled={!(viewEnabled ?? enabled.view)}
          onClick={onView}
        />
      )}
      {onEdit && (
        <ActionButton
          action="edit"
          display="responsive"
          size="sm"
          disabled={!(editEnabled ?? enabled.edit)}
          onClick={onEdit}
        />
      )}
      {onDelete && (
        <ActionButton
          action="delete"
          display="responsive"
          size="sm"
          variant="outline"
          disabled={!(deleteEnabled ?? enabled.delete)}
          onClick={onDelete}
        />
      )}
      {extraActions}
      {onImport && (
        <ActionButton
          action="import"
          display="responsive"
          size="sm"
          onClick={onImport}
        />
      )}
      {onExport && (
        <ActionButton
          action="export"
          display="responsive"
          size="sm"
          onClick={onExport}
        />
      )}
      {count > 0 && (
        <span className="ml-1 text-xs text-muted" role="status">
          Đã chọn {count}
        </span>
      )}
    </div>
  );
}
