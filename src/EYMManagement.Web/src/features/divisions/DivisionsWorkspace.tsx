import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Checkbox } from "@/components/ui/checkbox";
import { useAccessState } from "@/features/access";
import { DivisionEditorDialog } from "./DivisionEditorDialog";
import {
  DivisionRuleError,
  divisionSortColumns,
  divisionSortKey,
  divisionSortKeys,
  type DivisionRow,
} from "./divisionTypes";
import { useDivisionsController } from "./useDivisionsController";

type DivisionDialog =
  | { kind: "editor"; division?: DivisionRow }
  | { kind: "delete"; division: DivisionRow };

export function DivisionsWorkspace() {
  const access = useAccessState();
  const canCreate = access.permissions.has("DIVISION:CREATE");
  const canUpdate = access.permissions.has("DIVISION:UPDATE");
  const canDelete = access.permissions.has("DIVISION:DELETE");
  const controller = useDivisionsController();
  const { query, list, selection, selectedDivisions, pages, changeQuery } =
    controller;
  const [dialog, setDialog] = useState<DivisionDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

  function open(next: DivisionDialog) {
    if (next.kind === "editor" && next.division && !canUpdate) return;
    if (next.kind === "editor" && !next.division && !canCreate) return;
    if (next.kind === "delete" && !canDelete) return;
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    controller.remove.reset();
    setClosing(false);
    setDialog(next);
  }

  function close() {
    setClosing(true);
  }
  function finishClose() {
    if (closing) setDialog(null);
  }
  function restoreFocus() {
    const previous = trigger.current;
    if (previous?.isConnected && !previous.matches(":disabled"))
      previous.focus();
    else title.current?.focus();
  }

  const columns: ColumnDef<DivisionRow>[] = [
    {
      id: "selection",
      enableHiding: false,
      header: ({ table }) => (
        <Checkbox
          aria-label="Chọn tất cả trên trang"
          checked={table.getIsAllRowsSelected()}
          mixed={table.getIsSomeRowsSelected()}
          onChange={table.getToggleAllRowsSelectedHandler()}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Chọn ${row.original.name}`}
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
        />
      ),
    },
    {
      accessorKey: "name",
      header: "Tên ngành",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.name}</span>
      ),
    },
    {
      accessorKey: "classroomCount",
      header: "Số lớp học",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.classroomCount}</span>
      ),
    },
  ];

  function openSelected(kind: "editor" | "delete") {
    if (selectedDivisions.length !== 1) return;
    const [division] = selectedDivisions;
    open({ kind, division });
  }

  async function confirmDelete(division: DivisionRow) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(division.id);
      close();
      toast.success("Xóa ngành thành công.");
    } catch {
      // Keep confirmation open so the user sees the refusal message.
    } finally {
      deleting.current = false;
    }
  }

  const deleteError =
    controller.remove.error instanceof DivisionRuleError
      ? controller.remove.error.message
      : controller.remove.isError
        ? "Không thể xóa ngành. Vui lòng thử lại."
        : undefined;

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Danh mục" },
          { label: "Ngành" },
        ]}
      />
      <section className="panel md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="shrink-0 border-b border-border">
          <div className="flex items-center gap-2 px-4 pt-3">
            <h1
              ref={title}
              tabIndex={-1}
              className="text-xl font-bold sm:text-2xl"
            >
              Ngành
            </h1>
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
              Dữ liệu mẫu
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedDivisions.length}
                bulkDelete={false}
                onCreate={() => open({ kind: "editor" })}
                onEdit={canUpdate ? () => openSelected("editor") : undefined}
                onDelete={canDelete ? () => openSelected("delete") : undefined}
              />
            ) : (
              <div
                role="toolbar"
                aria-label="Thao tác danh sách"
                className="flex flex-wrap items-center gap-1"
                data-compact
              >
                {canUpdate && (
                  <ActionButton
                    action="edit"
                    display="responsive"
                    disabled={selectedDivisions.length !== 1}
                    onClick={() => openSelected("editor")}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedDivisions.length !== 1}
                    onClick={() => openSelected("delete")}
                  />
                )}
              </div>
            )}
            <TableFilters
              compact
              label="Tìm kiếm ngành"
              search={controller.search}
              onSearch={controller.setSearch}
            />
          </div>
          <TablePagination
            label="Phân trang ngành"
            page={query.page}
            pages={pages}
            pageSize={query.pageSize}
            totalCount={list.data?.totalCount}
            onPageChange={(page) => changeQuery({ page })}
            onPageSizeChange={(pageSize) => changeQuery({ pageSize })}
          />
        </div>
        {list.isPending && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState state="loading" />
          </div>
        )}
        {list.isError && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState
              state="error"
              message="Không thể tải danh sách ngành."
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách ngành"
              data={list.data.items}
              columns={columns}
              rowId={(division) => division.id}
              fillHeight
              optionalColumns={{
                classroomCount: "Số lớp học",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(divisionSortColumns),
                column: divisionSortColumns[divisionSortKey(query.sort)],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = divisionSortKeys.find(
                    (item) => divisionSortColumns[item] === column,
                  );
                  if (key)
                    changeQuery({
                      sort: `${key}-${query.sort === `${key}-asc` ? "desc" : "asc"}`,
                    });
                },
                onHideActive: () => changeQuery({ sort: "name-asc" }),
              }}
            />
          ) : (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState state="empty" />
            </div>
          ))}
      </section>
      {dialog?.kind === "editor" && (
        <DivisionEditorDialog
          open={!closing}
          onExited={finishClose}
          division={dialog.division}
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft) => {
            await controller.write.mutateAsync({
              id: dialog.division?.id,
              draft,
            });
            close();
            toast.success(
              dialog.division
                ? "Cập nhật ngành thành công."
                : "Thêm ngành thành công.",
            );
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Xóa ngành?"
          text={
            <>
              Bạn có muốn xóa ngành <strong>{dialog.division.name}</strong> khỏi
              danh sách?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={controller.remove.isPending}
          error={deleteError}
          onCancel={close}
          onConfirm={() => {
            void confirmDelete(dialog.division);
          }}
          restoreFocus={restoreFocus}
        />
      )}
    </div>
  );
}
