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
import { CatechistAssignmentEditorDialog } from "./CatechistAssignmentEditorDialog";
import { formatCatechistFullName } from "./catechistAssignmentsDemoService";
import {
  catechistAssignmentSortColumns,
  catechistAssignmentSortKey,
  catechistAssignmentSortKeys,
  type CatechistAssignmentRow,
} from "./catechistAssignmentTypes";
import { useCatechistAssignmentsController } from "./useCatechistAssignmentsController";

type AssignmentDialog =
  { kind: "editor" } | { kind: "delete"; assignment: CatechistAssignmentRow };

export function CatechistAssignmentsWorkspace() {
  const id = useId();
  const access = useAccessState();
  const canCreate = access.permissions.has("CATECHIST_ASSIGNMENT:CREATE");
  const canDelete = access.permissions.has("CATECHIST_ASSIGNMENT:DELETE");
  const controller = useCatechistAssignmentsController();
  const {
    query,
    academicYears,
    classrooms,
    catechists,
    list,
    selection,
    selectedAssignments,
    pages,
    changeQuery,
  } = controller;
  const [dialog, setDialog] = useState<AssignmentDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

  const yearOptions = [
    { value: "", label: "Tất cả các năm học" },
    ...academicYears.map((year) => ({ value: year.id, label: year.name })),
  ];
  const scopedClassrooms = query.academicYearId
    ? classrooms.filter((item) => item.academicYearId === query.academicYearId)
    : classrooms;
  const classroomOptions = [
    { value: "", label: "Tất cả các lớp học" },
    ...scopedClassrooms.map((item) => ({
      value: item.id,
      label: `${item.classCode} — ${item.name}`,
    })),
  ];
  const catechistOptions = [
    { value: "", label: "Tất cả giáo lý viên" },
    ...catechists.map((item) => ({
      value: item.id,
      label: formatCatechistFullName(item),
    })),
  ];

  function open(next: AssignmentDialog) {
    if (next.kind === "editor" && !canCreate) return;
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

  const columns: ColumnDef<CatechistAssignmentRow>[] = [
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
          aria-label={`Chọn ${row.original.classCode} ${row.original.catechistName}`}
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
        />
      ),
    },
    {
      accessorKey: "academicYearName",
      header: "Năm học",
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
      accessorKey: "classroomName",
      header: "Tên lớp",
    },
    {
      accessorKey: "divisionName",
      header: "Ngành",
      cell: ({ row }) => (
        <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary">
          {row.original.divisionName}
        </span>
      ),
    },
    {
      accessorKey: "catechistName",
      header: "Giáo lý viên",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.catechistName}</span>
      ),
    },
  ];

  function openDelete() {
    if (selectedAssignments.length !== 1) return;
    open({ kind: "delete", assignment: selectedAssignments[0] });
  }

  async function confirmDelete(assignment: CatechistAssignmentRow) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(assignment.id);
      close();
      toast.success("Gỡ phân công giáo lý viên thành công.");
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
          { label: "Quản lý" },
          { label: "Phân công giáo lý viên" },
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
              Phân công giáo lý viên
            </h1>
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
              Dữ liệu mẫu
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedAssignments.length}
                bulkDelete={false}
                onCreate={() => open({ kind: "editor" })}
                onDelete={canDelete ? openDelete : undefined}
              />
            ) : (
              <div
                role="toolbar"
                aria-label="Thao tác danh sách"
                className="flex flex-wrap items-center gap-1"
                data-compact
              >
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedAssignments.length !== 1}
                    onClick={openDelete}
                  />
                )}
              </div>
            )}
            <TableFilters
              compact
              label="Tìm kiếm phân công"
              search={controller.search}
              onSearch={controller.setSearch}
              filters={
                <FormField id={`${id}-year`} label="Năm học">
                  <SelectField
                    id={`${id}-year`}
                    options={yearOptions}
                    value={query.academicYearId ?? ""}
                    onValueChange={(nextYear) => {
                      const academicYearId = nextYear || null;
                      let classroomId = query.classroomId;
                      if (academicYearId && classroomId) {
                        const chosen = classrooms.find(
                          (item) => item.id === classroomId,
                        );
                        if (
                          !chosen ||
                          chosen.academicYearId !== academicYearId
                        ) {
                          classroomId = null;
                        }
                      }
                      changeQuery({ academicYearId, classroomId });
                    }}
                    searchable
                  />
                </FormField>
              }
              advanced={
                <div className="grid gap-3">
                  <FormField id={`${id}-classroom`} label="Lớp học">
                    <SelectField
                      id={`${id}-classroom`}
                      options={classroomOptions}
                      value={
                        classroomOptions.find(
                          (option) =>
                            option.value === (query.classroomId ?? ""),
                        )?.value ?? ""
                      }
                      onValueChange={(value) =>
                        changeQuery({ classroomId: value || null })
                      }
                      searchable
                    />
                  </FormField>
                  <FormField id={`${id}-catechist`} label="Giáo lý viên">
                    <SelectField
                      id={`${id}-catechist`}
                      options={catechistOptions}
                      value={query.catechistId ?? ""}
                      onValueChange={(value) =>
                        changeQuery({ catechistId: value || null })
                      }
                      searchable
                    />
                  </FormField>
                </div>
              }
            />
          </div>
          <TablePagination
            label="Phân trang phân công giáo lý viên"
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
              message="Không thể tải danh sách phân công giáo lý viên."
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách phân công giáo lý viên"
              data={list.data.items}
              columns={columns}
              rowId={(assignment) => assignment.id}
              fillHeight
              optionalColumns={{
                academicYearName: "Năm học",
                classroomName: "Tên lớp",
                divisionName: "Ngành",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(catechistAssignmentSortColumns),
                column:
                  catechistAssignmentSortColumns[
                    catechistAssignmentSortKey(query.sort)
                  ],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = catechistAssignmentSortKeys.find(
                    (item) => catechistAssignmentSortColumns[item] === column,
                  );
                  if (key)
                    changeQuery({
                      sort: `${key}-${query.sort === `${key}-asc` ? "desc" : "asc"}`,
                    });
                },
                onHideActive: () => changeQuery({ sort: "class-code-asc" }),
              }}
            />
          ) : (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState state="empty" />
            </div>
          ))}
      </section>
      {dialog?.kind === "editor" && (
        <CatechistAssignmentEditorDialog
          open={!closing}
          onExited={finishClose}
          academicYears={academicYears}
          classrooms={classrooms}
          catechists={catechists}
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft) => {
            await controller.create.mutateAsync(draft);
            close();
            toast.success("Phân công giáo lý viên thành công.");
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Gỡ phân công giáo lý viên?"
          text={
            <>
              Bạn có muốn gỡ phân công{" "}
              <strong>{dialog.assignment.catechistName}</strong> khỏi lớp{" "}
              <strong>
                {dialog.assignment.classCode} —{" "}
                {dialog.assignment.classroomName}
              </strong>
              ?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={controller.remove.isPending}
          error={
            controller.remove.isError
              ? "Không thể gỡ phân công giáo lý viên. Vui lòng thử lại."
              : undefined
          }
          onCancel={close}
          onConfirm={() => {
            void confirmDelete(dialog.assignment);
          }}
          restoreFocus={restoreFocus}
        />
      )}
    </div>
  );
}
