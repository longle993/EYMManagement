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
import { useState } from "react";
import { Columns3 } from "lucide-react";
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
}

export function DataTable<T, V>({
  label,
  data,
  columns,
  rowId,
  optionalColumns,
  selection,
  pinnedColumn,
}: DataTableProps<T, V>) {
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const [showColumns, setShowColumns] = useState(false);
  const table = useReactTable({
    data,
    columns,
    getRowId: rowId,
    getCoreRowModel: getCoreRowModel(),
    enableRowSelection: Boolean(selection),
    state: {
      rowSelection: selection?.value ?? {},
      columnVisibility: visibility,
    },
    onRowSelectionChange: selection?.onChange,
    onColumnVisibilityChange: setVisibility,
  });

  return (
    <>
      {optionalColumns && (
        <div className="relative flex justify-end border-b border-border px-3 py-1">
          <Button
            variant="ghost"
            aria-expanded={showColumns}
            onClick={() => setShowColumns((open) => !open)}
          >
            <Columns3 aria-hidden className="size-4" />
            Hiển thị cột
          </Button>
          {showColumns && (
            <div className="panel absolute right-3 top-full z-30 grid min-w-40 gap-1 p-2 shadow-md">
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
                        onChange={column.getToggleVisibilityHandler()}
                        className="accent-primary"
                      />
                      {name}
                    </label>
                  )
                );
              })}
            </div>
          )}
        </div>
      )}
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className="max-h-[29rem] min-w-0 overflow-auto rounded-b-card"
      >
        <table className="w-full min-w-max table-auto border-separate border-spacing-0 text-left text-sm">
          <thead className="sticky top-0 z-20 bg-secondary">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    className={cn(
                      "border-b border-border bg-secondary px-3 py-3 text-left font-semibold",
                      header.column.id === pinnedColumn && "sticky right-0",
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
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
                className={cn(
                  "group/row bg-surface hover:bg-secondary",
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
  bulkDelete,
  onCreate,
  onEdit,
  onDelete,
  onImport,
  onExport,
}: {
  count: number;
  bulkDelete: boolean;
  onCreate: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onImport: () => void;
  onExport: () => void;
}) {
  const enabled = getTableActionEligibility(count, { bulkDelete });
  return (
    <div
      role="toolbar"
      aria-label="Thao tác danh sách"
      className="flex flex-wrap items-center gap-1"
    >
      <ActionButton action="create" display="responsive" onClick={onCreate} />
      <ActionButton
        action="edit"
        display="responsive"
        disabled={!enabled.edit}
        onClick={onEdit}
      />
      <ActionButton
        action="delete"
        display="responsive"
        variant="outline"
        disabled={!enabled.delete}
        onClick={onDelete}
      />
      <ActionButton action="import" display="responsive" onClick={onImport} />
      <ActionButton action="export" display="responsive" onClick={onExport} />
      {count > 0 && (
        <span className="ml-1 text-sm text-muted" role="status">
          Đã chọn {count}
        </span>
      )}
    </div>
  );
}
