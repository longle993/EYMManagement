import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { Check, Minus } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { useAccessState } from "@/features/access";
import { ClassroomEditorDialog } from "./ClassroomEditorDialog";
import { ClassroomImportDialog } from "./ClassroomImportDialog";
import { mapClassroomWorkbookError } from "./classroomsLiveService";
import {
  ClassroomBulkDeleteError,
  ClassroomRuleError,
  classroomSortColumns,
  classroomSortKey,
  classroomSortKeys,
  type ClassroomRow,
  type ClassroomsLiveService,
  type SelectedClassroomIds,
} from "./classroomsTypes";
import { useClassroomsController } from "./useClassroomsController";

type ClassroomDialog =
  | { kind: "editor"; classroom?: ClassroomRow }
  | {
      kind: "delete";
      ids: SelectedClassroomIds;
      count: number;
      singleLabel?: string;
      listIdentity: string;
      sessionGeneration: number;
    }
  | { kind: "import" };

function SelectionCheckbox({
  mixed = false,
  checked,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { mixed?: boolean }) {
  const Mark = mixed ? Minus : Check;
  return (
    <label className="relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-field hover:bg-accent">
      <input
        {...props}
        type="checkbox"
        checked={checked}
        ref={(node) => {
          if (node) node.indeterminate = mixed;
        }}
        className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0"
      />
      <span className="pointer-events-none grid size-5 place-items-center rounded border border-muted bg-surface text-white transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-checked:border-primary peer-checked:bg-primary peer-indeterminate:border-primary peer-indeterminate:bg-primary">
        {(checked || mixed) && <Mark aria-hidden className="size-3.5" />}
      </span>
    </label>
  );
}

export function ClassroomsWorkspace({
  service,
}: {
  service?: ClassroomsLiveService;
} = {}) {
  const id = useId();
  const access = useAccessState();
  const canCreate = access.permissions.has("CLASS:CREATE");
  const canUpdate = access.permissions.has("CLASS:UPDATE");
  const canDelete = access.permissions.has("CLASS:DELETE");
  const canImport = access.permissions.has("CLASS:IMPORT");
  const canExport = access.permissions.has("CLASS:EXPORT");
  const controller = useClassroomsController(service);
  const {
    query,
    listIdentity,
    academicYears,
    divisions,
    canViewAcademicYears,
    canViewDivisions,
    academicYearLookupUnavailable,
    divisionLookupUnavailable,
    academicYearLookupMessage,
    divisionLookupMessage,
    list,
    rows,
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

  useEffect(() => {
    if (
      dialog?.kind === "delete" &&
      (dialog.listIdentity !== listIdentity ||
        dialog.sessionGeneration !== access.generation)
    ) {
      setDialog(null);
      setClosing(false);
      controller.remove.reset();
    }
  }, [dialog, listIdentity, access.generation, controller.remove]);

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

  const allowedSortColumns = useMemo(() => {
    const allowed: string[] = [
      classroomSortColumns.code,
      classroomSortColumns.name,
    ];
    if (canViewAcademicYears) allowed.push(classroomSortColumns["academic-year"]);
    if (canViewDivisions) allowed.push(classroomSortColumns.division);
    return allowed;
  }, [canViewAcademicYears, canViewDivisions]);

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

  const columns = useMemo<ColumnDef<ClassroomRow>[]>(
    () => [
      {
        id: "selection",
        enableHiding: false,
        header: ({ table }) => (
          <SelectionCheckbox
            aria-label="Chọn tất cả trên trang"
            checked={table.getIsAllRowsSelected()}
            mixed={table.getIsSomeRowsSelected()}
            onChange={table.getToggleAllRowsSelectedHandler()}
          />
        ),
        cell: ({ row }) => (
          <SelectionCheckbox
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
        cell: ({ row }) =>
          row.original.academicYearName === "—" ? (
            <span className="text-muted">—</span>
          ) : (
            row.original.academicYearName
          ),
      },
      {
        accessorKey: "division",
        header: "Ngành",
        cell: ({ row }) =>
          row.original.division === "—" ? (
            <span className="text-muted">—</span>
          ) : (
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary">
              {row.original.division}
            </span>
          ),
      },
    ],
    [],
  );

  function openEditSelected() {
    if (selectedClassrooms.length !== 1) return;
    open({ kind: "editor", classroom: selectedClassrooms[0] });
  }

  function openDeleteSelected() {
    if (selectedClassrooms.length < 1) return;
    const ids = selectedClassrooms.map((item) => item.id) as [
      string,
      ...string[],
    ];
    open({
      kind: "delete",
      ids,
      count: ids.length,
      singleLabel:
        selectedClassrooms.length === 1
          ? `${selectedClassrooms[0].classCode} — ${selectedClassrooms[0].name}`
          : undefined,
      listIdentity,
      sessionGeneration: access.generation,
    });
  }

  async function confirmDelete(
    target: Extract<ClassroomDialog, { kind: "delete" }>,
  ) {
    if (deleting.current) return;
    if (
      !canDelete ||
      target.listIdentity !== listIdentity ||
      target.sessionGeneration !== access.generation
    ) {
      setDialog(null);
      setClosing(false);
      return;
    }
    const visibleIds = new Set(rows.map((item) => item.id));
    if (!target.ids.every((id) => visibleIds.has(id))) {
      setDialog(null);
      setClosing(false);
      return;
    }
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(target.ids);
      close();
      toast.success(
        target.count === 1
          ? "Xóa lớp học thành công."
          : `Đã xóa ${target.count} lớp học thành công.`,
      );
    } catch (error) {
      if (
        error instanceof ClassroomBulkDeleteError &&
        (error.kind === "uncertain" || error.kind === "not-found")
      ) {
        close();
        toast.error(error.message);
      }
    } finally {
      deleting.current = false;
    }
  }

  async function handleExport() {
    if (controller.exportWorkbook.isPending) return;
    try {
      await controller.exportWorkbook.mutateAsync(query.academicYearId);
      toast.success("Xuất tệp Excel lớp học thành công.");
    } catch (error) {
      toast.error(mapClassroomWorkbookError(error));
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
          </div>
          {(academicYearLookupMessage || divisionLookupMessage) && (
            <div
              role="status"
              className="mx-4 mt-2 rounded-field bg-secondary px-3 py-2 text-xs text-muted"
            >
              {[academicYearLookupMessage, divisionLookupMessage]
                .filter(Boolean)
                .join(" ")}
            </div>
          )}
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedClassrooms.length}
                bulkDelete
                onCreate={() => open({ kind: "editor" })}
                onEdit={canUpdate ? openEditSelected : undefined}
                onDelete={canDelete ? openDeleteSelected : undefined}
                onImport={
                  canImport ? () => open({ kind: "import" }) : undefined
                }
                onExport={
                  canExport
                    ? () => {
                        void handleExport();
                      }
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
                    onClick={openEditSelected}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedClassrooms.length < 1}
                    onClick={openDeleteSelected}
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
                    loading={controller.exportWorkbook.isPending}
                    onClick={() => {
                      void handleExport();
                    }}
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
                      value={
                        academicYearLookupUnavailable
                          ? ""
                          : (query.academicYearId ?? "")
                      }
                      onValueChange={(value) =>
                        changeQuery({ academicYearId: value || null })
                      }
                      disabled={academicYearLookupUnavailable}
                      searchable
                    />
                  </FormField>
                  <FormField id={`${id}-division`} label="Ngành">
                    <SelectField
                      id={`${id}-division`}
                      options={divisionOptions}
                      value={
                        divisionLookupUnavailable
                          ? ""
                          : (query.divisionId ?? "")
                      }
                      onValueChange={(value) =>
                        changeQuery({ divisionId: value || null })
                      }
                      disabled={divisionLookupUnavailable}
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
          (rows.length ? (
            <DataTable
              label="Danh sách lớp học"
              data={rows}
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
                columns: allowedSortColumns,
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
          academicYearLookupUnavailable={academicYearLookupUnavailable}
          divisionLookupUnavailable={divisionLookupUnavailable}
          academicYearLookupMessage={academicYearLookupMessage}
          divisionLookupMessage={divisionLookupMessage}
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
        <FormDialog
          open={!closing}
          onExited={finishClose}
          id="classrooms-delete-confirm"
          title="Xóa lớp học?"
          description={
            dialog.count === 1
              ? "Bạn có muốn xóa 1 lớp học đã chọn khỏi danh sách?"
              : `Bạn có muốn xóa ${dialog.count} lớp học đã chọn khỏi danh sách?`
          }
          close={close}
          restoreFocus={restoreFocus}
          pending={controller.remove.isPending}
          onSubmit={(event) => {
            event.preventDefault();
            void confirmDelete(dialog);
          }}
          footer={
            <>
              <ActionButton
                action="cancel"
                label="Hủy"
                disabled={controller.remove.isPending}
                onClick={close}
              />
              <Button
                type="submit"
                variant="destructive"
                loading={controller.remove.isPending}
              >
                Xóa
              </Button>
            </>
          }
        >
          <p className="text-sm text-muted">
            Xác nhận xóa <strong>{dialog.count}</strong> lớp học đã chọn. Thao
            tác này không thể hoàn tác.
          </p>
          {controller.remove.isError && (
            <p
              role="alert"
              className="rounded-field bg-danger-surface p-3 text-sm text-danger"
            >
              {controller.remove.error instanceof ClassroomBulkDeleteError
                ? controller.remove.error.message
                : controller.remove.error instanceof ClassroomRuleError
                  ? controller.remove.error.message
                  : "Không thể xóa lớp học. Vui lòng thử lại."}
            </p>
          )}
        </FormDialog>
      )}
      {dialog?.kind === "import" && (
        <ClassroomImportDialog
          open={!closing}
          onExited={finishClose}
          templatesQueryKey={controller.importTemplatesQueryKey}
          listTemplates={controller.listImportTemplates}
          downloadBlank={controller.downloadBlankTemplate}
          previewFile={controller.previewImport}
          confirmImport={controller.confirmImport}
          close={close}
          restoreFocus={restoreFocus}
          onImported={(outcome) => {
            close();
            toast.success(
              `Nhập Excel hoàn tất: thêm ${outcome.created}, cập nhật ${outcome.updated}, bỏ qua ${outcome.skipped}.`,
            );
          }}
        />
      )}
    </div>
  );
}
