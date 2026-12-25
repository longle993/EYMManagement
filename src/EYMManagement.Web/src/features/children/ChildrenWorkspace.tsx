import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { BirthDateFilters } from "@/components/tables/BirthDateFilters";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { formatDisplayDate } from "@/lib/date-only";
import { useAccessState } from "@/features/access";
import { SelectField } from "@/components/ui/select-field";
import { ChildEditorDialog } from "./ChildEditorDialog";
import { ChildImportDialog } from "./ChildImportDialog";
import {
  type Child,
  childSortColumns,
  childSortKey,
  childSortKeys,
} from "./childrenTypes";
import { useChildrenController } from "./useChildrenController";

type ChildDialog =
  | { kind: "editor"; child?: Child }
  | { kind: "delete"; child: Child }
  | { kind: "import" };

export function ChildrenWorkspace() {
  const id = useId();
  const access = useAccessState();
  const canCreate = access.permissions.has("CHILD:CREATE");
  const canUpdate = access.permissions.has("CHILD:UPDATE");
  const canDelete = access.permissions.has("CHILD:DELETE");
  const canImport = access.permissions.has("CHILD:IMPORT");
  const canExport = access.permissions.has("CHILD:EXPORT");
  const controller = useChildrenController();
  const {
    query,
    divisions,
    list,
    selection,
    selectedChildren,
    pages,
    changeQuery,
  } = controller;
  const divisionOptions = [
    { value: "", label: "Tất cả các ngành" },
    ...divisions.map((division) => ({
      value: division.id,
      label: division.name,
    })),
  ];
  const selectedDivisionFilter = query.division
    ? (divisions.find(
        (division) =>
          division.id === query.division || division.name === query.division,
      )?.id ?? "")
    : "";
  const [dialog, setDialog] = useState<ChildDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

  function open(next: ChildDialog) {
    if (next.kind === "editor" && next.child && !canUpdate) return;
    if (next.kind === "editor" && !next.child && !canCreate) return;
    if (next.kind === "delete" && !canDelete) return;
    if (next.kind === "import" && !canImport) return;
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

  const columns: ColumnDef<Child>[] = [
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
      header: "Họ và tên",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.name}</span>
      ),
    },
    {
      accessorKey: "birthDate",
      header: "Ngày sinh",
      cell: ({ row }) => formatDisplayDate(row.original.birthDate),
    },
    {
      accessorKey: "division",
      header: "Ngành",
      cell: ({ row }) => (
        <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary">
          {row.original.division}
        </span>
      ),
    },
    { accessorKey: "classroom", header: "Lớp" },
  ];

  function openSelected(kind: "editor" | "delete") {
    if (selectedChildren.length !== 1) return;
    const [child] = selectedChildren;
    open({ kind, child });
  }

  async function confirmDelete(child: Child) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(child.id);
      close();
      toast.success("Xóa thiếu nhi thành công.");
    } catch {
      // The confirmation remains open so the user can retry.
    } finally {
      deleting.current = false;
    }
  }

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Quản lý" },
          { label: "Thiếu nhi" },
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
              Thiếu nhi
            </h1>
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
              Dữ liệu mẫu
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedChildren.length}
                bulkDelete={false}
                onCreate={() => open({ kind: "editor" })}
                onEdit={canUpdate ? () => openSelected("editor") : undefined}
                onDelete={canDelete ? () => openSelected("delete") : undefined}
                onImport={
                  canImport ? () => open({ kind: "import" }) : undefined
                }
                onExport={
                  canExport
                    ? () =>
                        toast.success(
                          `Mô phỏng xuất Excel cho ${list.data?.totalCount ?? 0} thiếu nhi.`,
                        )
                    : undefined
                }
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
                    disabled={selectedChildren.length !== 1}
                    onClick={() => openSelected("editor")}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedChildren.length !== 1}
                    onClick={() => openSelected("delete")}
                  />
                )}
                {canImport && (
                  <ActionButton
                    action="import"
                    display="responsive"
                    onClick={() => open({ kind: "import" })}
                  />
                )}
                {canExport && (
                  <ActionButton
                    action="export"
                    display="responsive"
                    onClick={() =>
                      toast.success(
                        `Mô phỏng xuất Excel cho ${list.data?.totalCount ?? 0} thiếu nhi.`,
                      )
                    }
                  />
                )}
              </div>
            )}
            <TableFilters
              compact
              label="Tìm kiếm thiếu nhi"
              search={controller.search}
              onSearch={controller.setSearch}
              filters={
                <>
                  <FormField id={`${id}-division`} label="Ngành">
                    <SelectField
                      id={`${id}-division`}
                      options={divisionOptions}
                      value={selectedDivisionFilter}
                      onValueChange={(value) =>
                        changeQuery({ division: value || null })
                      }
                      searchable
                    />
                  </FormField>
                </>
              }
              advanced={
                <BirthDateFilters
                  bornFrom={query.bornFrom}
                  bornTo={query.bornTo}
                  onChange={changeQuery}
                />
              }
            />
          </div>
          <TablePagination
            label="Phân trang thiếu nhi"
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
              message="Không thể tải danh sách thiếu nhi."
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách thiếu nhi"
              data={list.data.items}
              columns={columns}
              rowId={(child) => child.id}
              fillHeight
              optionalColumns={{
                birthDate: "Ngày sinh",
                division: "Ngành",
                classroom: "Lớp",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(childSortColumns),
                column: childSortColumns[childSortKey(query.sort)],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = childSortKeys.find(
                    (item) => childSortColumns[item] === column,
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
        <ChildEditorDialog
          open={!closing}
          onExited={finishClose}
          child={dialog.child}
          divisions={divisions}
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft) => {
            await controller.write.mutateAsync({ id: dialog.child?.id, draft });
            close();
            toast.success(
              dialog.child
                ? "Cập nhật thiếu nhi thành công."
                : "Thêm thiếu nhi thành công.",
            );
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Xóa thiếu nhi?"
          text={
            <>
              Bạn có muốn xóa <strong>{dialog.child.name}</strong> khỏi danh
              sách?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={controller.remove.isPending}
          error={
            controller.remove.isError
              ? "Không thể xóa thiếu nhi. Vui lòng thử lại."
              : undefined
          }
          onCancel={close}
          onConfirm={() => {
            void confirmDelete(dialog.child);
          }}
          restoreFocus={restoreFocus}
        />
      )}
      {dialog?.kind === "import" && (
        <ChildImportDialog
          open={!closing}
          onExited={finishClose}
          close={close}
          restoreFocus={restoreFocus}
          apply={async (preview) => {
            const { added } = await controller.applyImport.mutateAsync(preview);
            close();
            toast.success(`Nhập thành công ${added} thiếu nhi.`);
          }}
        />
      )}
    </div>
  );
}
