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
import { ArrowDown, ArrowDownUp, ArrowUp, Columns3 } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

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
  const visibility = columnVisibility?.value ?? localVisibility;
  const [showColumns, setShowColumns] = useState(false);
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
        <div className="flex shrink-0 justify-end border-b border-border px-3 py-1">
          <Popover.Root open={showColumns} onOpenChange={setShowColumns}>
            <Popover.Trigger asChild>
              <Button variant="ghost" aria-expanded={showColumns}>
                <Columns3 aria-hidden className="size-4" />
                Hiển thị cột
              </Button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                inert={!showColumns}
                aria-label="Hiển thị cột"
                align="end"
                sideOffset={4}
                collisionPadding={8}
                className="eym-popup panel z-50 grid min-w-40 gap-1 p-2 shadow-md"
              >
                {Object.entries(optionalColumns).map(([columnId, name]) => {
                  const column = table.getColumn(columnId);
                  return (
                    column && (
                      <label
                        key={columnId}
                        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-field px-2 text-sm hover:bg-accent"
                      >
                        <input
                          type="checkbox"
                          checked={column.getIsVisible()}
                          onChange={(event) => {
                            const checked = event.currentTarget.checked;
                            column.toggleVisibility(checked);
                            if (!checked && sort?.column === columnId)
                              sort.onHideActive();
                          }}
                          className="accent-primary"
                        />
                        {name}
                      </label>
                    )
                  );
                })}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      )}
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className={cn(
          "relative min-w-0 overflow-auto rounded-b-card",
          fillHeight
            ? "max-h-[29rem] md:max-h-none md:min-h-0 md:flex-1"
            : "max-h-[29rem]",
        )}
      >
        <table className="w-full min-w-max table-auto border-separate border-spacing-0 text-left text-sm">
          <thead className="sticky top-0 z-20 bg-secondary">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={
                      sort?.column === header.column.id
                        ? sort.direction
                        : undefined
                    }
                    className={cn(
                      "border-b border-border bg-secondary px-3 py-3 text-left font-semibold",
                      header.column.id === pinnedColumn && "sticky right-0",
                    )}
                  >
                    {sort?.columns.includes(header.column.id) &&
                    !header.isPlaceholder ? (
                      <button
                        type="button"
                        onClick={() => sort.onChange(header.column.id)}
                        className="flex min-h-11 items-center gap-2 rounded-field hover:text-primary"
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                        {sort.column !== header.column.id ? (
                          <ArrowDownUp
                            aria-hidden
                            className="size-4 text-muted"
                          />
                        ) : sort.direction === "ascending" ? (
                          <ArrowUp
                            aria-hidden
                            className="size-4 text-primary"
                          />
                        ) : (
                          <ArrowDown
                            aria-hidden
                            className="size-4 text-primary"
                          />
                        )}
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
                  "group/row bg-surface transition-colors hover:bg-secondary",
                  rowClickSelection && "cursor-pointer",
                  row.getIsSelected() && "bg-accent hover:bg-accent",
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={cn(
                      "border-b border-border px-3 py-1.5",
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
      <ActionButton action="create" display="responsive" onClick={onCreate} />
      {onView && (
        <ActionButton
          action="view"
          display="responsive"
          variant="outline"
          disabled={!(viewEnabled ?? enabled.view)}
          onClick={onView}
        />
      )}
      {onEdit && (
        <ActionButton
          action="edit"
          display="responsive"
          disabled={!(editEnabled ?? enabled.edit)}
          onClick={onEdit}
        />
      )}
      {onDelete && (
        <ActionButton
          action="delete"
          display="responsive"
          variant="outline"
          disabled={!(deleteEnabled ?? enabled.delete)}
          onClick={onDelete}
        />
      )}
      {extraActions}
      {onImport && (
        <ActionButton action="import" display="responsive" onClick={onImport} />
      )}
      {onExport && (
        <ActionButton action="export" display="responsive" onClick={onExport} />
      )}
      {count > 0 && (
        <span className="ml-1 text-sm text-muted" role="status">
          Đã chọn {count}
        </span>
      )}
    </div>
  );
}
