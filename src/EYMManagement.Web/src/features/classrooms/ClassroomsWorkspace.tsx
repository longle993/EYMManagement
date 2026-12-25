import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";
import { useAccessState } from "@/features/access";
import { ClassroomEditorDialog } from "./ClassroomEditorDialog";
import { ClassroomImportDialog } from "./ClassroomImportDialog";
import {
  ClassroomRuleError,
  classroomSortColumns,
  classroomSortKey,
  classroomSortKeys,
  type ClassroomRow,
} from "./classroomsTypes";
import { useClassroomsController } from "./useClassroomsController";

type ClassroomDialog =
  | { kind: "editor"; classroom?: ClassroomRow }
  | { kind: "delete"; classroom: ClassroomRow }
  | { kind: "import" };

export function ClassroomsWorkspace() {
  const id = useId();
  const access = useAccessState();
  const canCreate = access.permissions.has("CLASS:CREATE");
  const canUpdate = access.permissions.has("CLASS:UPDATE");
  const canDelete = access.permissions.has("CLASS:DELETE");
  const canImport = access.permissions.has("CLASS:IMPORT");
  const canExport = access.permissions.has("CLASS:EXPORT");
  const controller = useClassroomsController();
  const {
    query,
    academicYears,
    divisions,
    list,
    selection,
    selectedClassrooms,
    pages,
    changeQuery,
  } = controller;
  const [dialog, setDialog] = useState<ClassroomDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

  const yearOptions = [
    { value: "", label: "Tất cả các năm học" },
    ...academicYears.map((year) => ({ value: year.id, label: year.name })),
  ];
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

  function open(next: ClassroomDialog) {
    if (next.kind === "editor" && next.classroom && !canUpdate) return;
    if (next.kind === "editor" && !next.classroom && !canCreate) return;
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

  const columns: ColumnDef<ClassroomRow>[] = [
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
          aria-label={`Chọn ${row.original.classCode} ${row.original.name}`}
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
        />
      ),
    },
    {
      accessorKey: "classCode",
      header: "Mã lớp",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {row.original.classCode}
        </span>
      ),
    },
    {
      accessorKey: "name",
      header: "Tên lớp",
      enableHiding: false,
    },
    {
      accessorKey: "academicYearName",
      header: "Năm học",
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
  ];

  function openSelected(kind: "editor" | "delete") {
    if (selectedClassrooms.length !== 1) return;
    const [classroom] = selectedClassrooms;
    open({ kind, classroom });
  }

  async function confirmDelete(classroom: ClassroomRow) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(classroom.id);
      close();
      toast.success("Xóa lớp học thành công.");
    } catch {
      // Keep confirmation open so user can retry.
    } finally {
      deleting.current = false;
    }
  }

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Danh mục" },
          { label: "Lớp học" },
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
              Lớp học
            </h1>
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
              Dữ liệu mẫu
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedClassrooms.length}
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
                          `Mô phỏng xuất Excel cho ${list.data?.totalCount ?? 0} lớp học.`,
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
                    disabled={selectedClassrooms.length !== 1}
                    onClick={() => openSelected("editor")}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedClassrooms.length !== 1}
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
                        `Mô phỏng xuất Excel cho ${list.data?.totalCount ?? 0} lớp học.`,
                      )
                    }
                  />
                )}
              </div>
            )}
            <TableFilters
              compact
              label="Tìm kiếm lớp học"
              search={controller.search}
              onSearch={controller.setSearch}
              filters={
                <>
                  <FormField id={`${id}-year`} label="Năm học">
                    <SelectField
                      id={`${id}-year`}
                      options={yearOptions}
                      value={query.academicYearId ?? ""}
                      onValueChange={(value) =>
                        changeQuery({ academicYearId: value || null })
                      }
                      searchable
                    />
                  </FormField>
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
            />
          </div>
          <TablePagination
            label="Phân trang lớp học"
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
              message="Không thể tải danh sách lớp học."
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách lớp học"
              data={list.data.items}
              columns={columns}
              rowId={(classroom) => classroom.id}
              fillHeight
              optionalColumns={{
                academicYearName: "Năm học",
                division: "Ngành",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(classroomSortColumns),
                column: classroomSortColumns[classroomSortKey(query.sort)],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = classroomSortKeys.find(
                    (item) => classroomSortColumns[item] === column,
                  );
                  if (key)
                    changeQuery({
                      sort: `${key}-${query.sort === `${key}-asc` ? "desc" : "asc"}`,
                    });
                },
                onHideActive: () => changeQuery({ sort: "code-asc" }),
              }}
            />
          ) : (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState state="empty" />
            </div>
          ))}
      </section>
      {dialog?.kind === "editor" && (
        <ClassroomEditorDialog
          open={!closing}
          onExited={finishClose}
          classroom={dialog.classroom}
          academicYears={academicYears}
          divisions={divisions}
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft) => {
            await controller.write.mutateAsync({
              id: dialog.classroom?.id,
              draft,
            });
            close();
            toast.success(
              dialog.classroom
                ? "Cập nhật lớp học thành công."
                : "Thêm lớp học thành công.",
            );
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Xóa lớp học?"
          text={
            <>
              Bạn có muốn xóa lớp{" "}
              <strong>
                {dialog.classroom.classCode} — {dialog.classroom.name}
              </strong>{" "}
              khỏi danh sách?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={controller.remove.isPending}
          error={
            controller.remove.error instanceof ClassroomRuleError
              ? controller.remove.error.message
              : controller.remove.isError
                ? "Không thể xóa lớp học. Vui lòng thử lại."
                : undefined
          }
          onCancel={close}
          onConfirm={() => {
            void confirmDelete(dialog.classroom);
          }}
          restoreFocus={restoreFocus}
        />
      )}
      {dialog?.kind === "import" && (
        <ClassroomImportDialog
          open={!closing}
          onExited={finishClose}
          divisions={divisions}
          close={close}
          restoreFocus={restoreFocus}
          apply={async (preview) => {
            const { added } = await controller.applyImport.mutateAsync(preview);
            close();
            toast.success(`Nhập thành công ${added} lớp học.`);
          }}
        />
      )}
    </div>
  );
}
