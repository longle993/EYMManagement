import { Fragment } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/cn";

export interface CheckMatrixItem {
  readonly key: string;
  readonly label: string;
  readonly ariaLabel?: string;
}

export interface CheckMatrixRow {
  readonly id: string;
  readonly label: string;
  readonly items: readonly CheckMatrixItem[];
}

export interface CheckMatrixGroup {
  readonly id: string;
  readonly label: string;
  readonly rows: readonly CheckMatrixRow[];
}

export function GroupedCheckMatrix({
  groups,
  selectedKeys,
  disabled = false,
  rowColumnLabel = "Chức năng",
  itemColumnLabel = "Quyền thao tác",
  onToggleItem,
  onToggleMany,
}: {
  groups: readonly CheckMatrixGroup[];
  selectedKeys: ReadonlySet<string>;
  disabled?: boolean;
  rowColumnLabel?: string;
  itemColumnLabel?: string;
  onToggleItem: (key: string, nextChecked: boolean) => void;
  onToggleMany: (keys: readonly string[], nextChecked: boolean) => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-field border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 z-10 border-b border-border bg-surface">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              {rowColumnLabel}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {itemColumnLabel}
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => {
            const groupKeys = group.rows.flatMap((row) =>
              row.items.map((item) => item.key),
            );
            const selectedCount = groupKeys.filter((key) =>
              selectedKeys.has(key),
            ).length;
            const allSelected =
              groupKeys.length > 0 && selectedCount === groupKeys.length;
            const someSelected = selectedCount > 0 && !allSelected;

            return (
              <Fragment key={group.id}>
                <tr className="border-b border-border bg-secondary/55">
                  <th colSpan={2} scope="colgroup" className="px-4 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-2.5 font-semibold text-foreground has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                        <Checkbox
                          aria-label={`Chọn tất cả nhóm ${group.label}`}
                          checked={allSelected}
                          mixed={someSelected}
                          disabled={disabled || groupKeys.length === 0}
                          onChange={(event) => {
                            onToggleMany(groupKeys, event.target.checked);
                          }}
                        />
                        <span>{group.label}</span>
                      </label>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted border border-border/80">
                        {selectedCount}/{groupKeys.length}
                      </span>
                    </div>
                  </th>
                </tr>

                {group.rows.map((row) => {
                  const rowKeys = row.items.map((item) => item.key);
                  const rowSelectedCount = rowKeys.filter((key) =>
                    selectedKeys.has(key),
                  ).length;
                  const rowAllSelected =
                    rowKeys.length > 0 && rowSelectedCount === rowKeys.length;
                  const rowSomeSelected =
                    rowSelectedCount > 0 && !rowAllSelected;

                  return (
                    <tr
                      key={row.id}
                      className="border-b border-border last:border-0"
                    >
                      <th
                        scope="row"
                        className="whitespace-nowrap py-3 pr-4 pl-7 font-medium text-foreground"
                      >
                        <label className="inline-flex cursor-pointer items-center gap-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                          <Checkbox
                            aria-label={`Chọn tất cả ${row.label}`}
                            checked={rowAllSelected}
                            mixed={rowSomeSelected}
                            disabled={disabled || rowKeys.length === 0}
                            onChange={(event) => {
                              onToggleMany(rowKeys, event.target.checked);
                            }}
                          />
                          <span>{row.label}</span>
                        </label>
                      </th>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2.5">
                          {row.items.map((item) => {
                            const checked = selectedKeys.has(item.key);
                            return (
                              <label
                                key={item.key}
                                className={cn(
                                  "inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-field border px-2.5 py-1 text-xs font-medium transition-colors has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
                                  checked
                                    ? "border-primary/40 bg-accent/60 text-primary"
                                    : "border-border bg-surface text-foreground hover:bg-secondary/50",
                                )}
                              >
                                <input
                                  type="checkbox"
                                  aria-label={item.ariaLabel ?? item.label}
                                  checked={checked}
                                  disabled={disabled}
                                  onChange={(event) => {
                                    onToggleItem(
                                      item.key,
                                      event.target.checked,
                                    );
                                  }}
                                  className="size-4 accent-primary"
                                />
                                <span>{item.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
