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
import { DataTable } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { ColumnVisibilityControl } from "@/components/tables/ColumnVisibilityControl";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { divisionBadgeClass } from "@/lib/tones";
import {
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  useAccessState,
  YEAR_SCOPE_MISMATCH_MESSAGE,
  type YearScopeMarker,
} from "@/features/access";
import { ClassroomDetailDialog } from "./ClassroomDetailDialog";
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
  | { kind: "detail"; classroom: ClassroomRow }
  | {
      kind: "editor";
      classroom?: ClassroomRow;
      listIdentity: string;
      scopeKey: string;
      scopeMarker: YearScopeMarker | null;
      currentAcademicYearId: string | null;
    }
  | {
      kind: "delete";
      ids: SelectedClassroomIds;
      count: number;
      singleLabel?: string;
      listIdentity: string;
      sessionGeneration: number;
      scopeKey: string;
      scopeMarker: YearScopeMarker | null;
      currentAcademicYearId: string | null;
    }
  | { kind: "import" };

function SelectionCheckbox({
  mixed = false,
  checked,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { mixed?: boolean }) {
  const Mark = mixed ? Minus : Check;
  return (
    <label className="relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-field align-middle hover:bg-accent">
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
    dialogScopeKey,
    activeScopeMarker,
    academicYears,
    currentAcademicYear,
    divisions,
    yearNameById,
    divisionNameById,
    hasMoreYears,
    loadingMoreYears,
    loadMoreYears,
    hasMoreDivisions,
    loadingMoreDivisions,
    loadMoreDivisions,
    loadDetail,
    canViewClassrooms,
    canViewAcademicYears,
    canViewDivisions,
    isRestrictedYearScope,
    canSelectYearFilter,
    scopeInconsistent,
    isRecoveringScope,
    isWaitingForScopedGroup,
    hasScopedDependencyError,
    hasReliableListScope,
    displayedTotalCount,
    canExportWorkbook,
    isMissingCurrentYear,
    retryScopeRecovery,
    retryScopedList,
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
    if (!dialog) return;
    const currentYearId = currentAcademicYear?.id ?? null;
    if (dialog.kind === "delete") {
      const markerChanged =
        dialog.scopeMarker !== null &&
        activeScopeMarker !== null &&
        dialog.scopeMarker !== activeScopeMarker;
      const yearChanged =
        dialog.currentAcademicYearId !== null &&
        currentYearId !== null &&
        dialog.currentAcademicYearId !== currentYearId;
      if (
        !canDelete ||
        scopeInconsistent ||
        isMissingCurrentYear ||
        isRecoveringScope ||
        dialog.listIdentity !== listIdentity ||
        dialog.sessionGeneration !== access.generation ||
        dialog.scopeKey !== dialogScopeKey ||
        markerChanged ||
        yearChanged
      ) {
        setDialog(null);
        setClosing(false);
        controller.remove.reset();
      }
      return;
    }
    if (dialog.kind === "editor") {
      const markerChanged =
        dialog.scopeMarker !== null &&
        activeScopeMarker !== null &&
        dialog.scopeMarker !== activeScopeMarker;
      const yearChanged =
        dialog.currentAcademicYearId !== null &&
        currentYearId !== null &&
        dialog.currentAcademicYearId !== currentYearId;
      const editTargetVanished =
        Boolean(dialog.classroom) &&
        canViewClassrooms &&
        hasReliableListScope &&
        dialog.listIdentity === listIdentity &&
        !rows.some((item) => item.id === dialog.classroom!.id);
      if (
        (dialog.classroom && !canUpdate) ||
        (!dialog.classroom && !canCreate) ||
        scopeInconsistent ||
        isMissingCurrentYear ||
        isRecoveringScope ||
        dialog.scopeKey !== dialogScopeKey ||
        markerChanged ||
        yearChanged ||
        editTargetVanished
      ) {
        if (dialog.scopeKey !== dialogScopeKey && dialog.classroom) {
          toast.error("Không có quyền tải thông tin lớp học.");
        }
        setDialog(null);
        setClosing(false);
      }
      return;
    }
    if (dialog.kind === "import" && !canImport) {
      setDialog(null);
      setClosing(false);
    }
  }, [
    dialog,
    listIdentity,
    access.generation,
    dialogScopeKey,
    activeScopeMarker,
    currentAcademicYear?.id,
    scopeInconsistent,
    isMissingCurrentYear,
    isRecoveringScope,
    canViewClassrooms,
    hasReliableListScope,
    rows,
    canCreate,
    canUpdate,
    canDelete,
    canImport,
    controller.remove,
  ]);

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
    if (canViewAcademicYears)
      allowed.push(classroomSortColumns["academic-year"]);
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
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${divisionBadgeClass(row.original.division)}`}
            >
              {row.original.division}
            </span>
          ),
      },
    ],
    [],
  );

  function openCreate() {
    open({
      kind: "editor",
      listIdentity,
      scopeKey: dialogScopeKey,
      scopeMarker: activeScopeMarker,
      currentAcademicYearId: currentAcademicYear?.id ?? null,
    });
  }

  function openEditSelected() {
    if (selectedClassrooms.length !== 1) return;
    open({
      kind: "editor",
      classroom: selectedClassrooms[0],
      listIdentity,
      scopeKey: dialogScopeKey,
      scopeMarker: activeScopeMarker,
      currentAcademicYearId: currentAcademicYear?.id ?? null,
    });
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
      scopeKey: dialogScopeKey,
      scopeMarker: activeScopeMarker,
      currentAcademicYearId: currentAcademicYear?.id ?? null,
    });
  }

  async function confirmDelete(
    target: Extract<ClassroomDialog, { kind: "delete" }>,
  ) {
    if (deleting.current) return;
    const currentYearId = currentAcademicYear?.id ?? null;
    if (
      !canDelete ||
      scopeInconsistent ||
      isMissingCurrentYear ||
      isRecoveringScope ||
      target.listIdentity !== listIdentity ||
      target.sessionGeneration !== access.generation ||
      target.scopeKey !== dialogScopeKey ||
      (target.scopeMarker !== null &&
        activeScopeMarker !== null &&
        target.scopeMarker !== activeScopeMarker) ||
      (target.currentAcademicYearId !== null &&
        currentYearId !== null &&
        target.currentAcademicYearId !== currentYearId)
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
    if (!canExportWorkbook || controller.exportWorkbook.isPending) return;
    try {
      await controller.exportWorkbook.mutateAsync(
        isRestrictedYearScope ? null : query.academicYearId,
      );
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
      <section className="panel overflow-hidden md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] border-b border-border">
          <div className="col-start-1 row-start-1 flex items-center px-4 pt-2">
            <h1
              ref={title}
              tabIndex={-1}
              className="text-xl leading-7 font-bold"
            >
              Lớp học
            </h1>
            {list.isFetching && hasReliableListScope && (
              <p role="status" className="ml-3 text-xs text-muted">
                Đang cập nhật
              </p>
            )}
          </div>
          {(academicYearLookupMessage || divisionLookupMessage) && (
            <div
              role="status"
              className="col-span-2 row-start-2 mx-4 mt-2 rounded-field bg-secondary px-3 py-2 text-xs text-muted"
            >
              {[academicYearLookupMessage, divisionLookupMessage]
                .filter(Boolean)
                .join(" ")}
            </div>
          )}
          <div className="classroom-toolbar col-span-2 row-start-3 flex min-w-0 flex-wrap items-end justify-between gap-x-3 gap-y-2 px-4 pt-2.5 pb-2.5 xl:flex-nowrap">
            <div
              role="toolbar"
              aria-label="Thao tác danh sách"
              className="flex flex-wrap items-center gap-1"
              data-compact
            >
              {canCreate && (
                <ActionButton
                  action="create"
                  display="responsive"
                  size="sm"
                  onClick={openCreate}
                />
              )}
              {canUpdate && (
                <ActionButton
                  action="edit"
                  display="responsive"
                  size="sm"
                  disabled={selectedClassrooms.length !== 1}
                  onClick={openEditSelected}
                />
              )}
              {canViewClassrooms && (
                <ActionButton
                  action="view"
                  display="responsive"
                  size="sm"
                  disabled={selectedClassrooms.length !== 1}
                  onClick={() => {
                    if (selectedClassrooms.length === 1) {
                      open({
                        kind: "detail",
                        classroom: selectedClassrooms[0],
                      });
                    }
                  }}
                />
              )}
              {canDelete && (
                <ActionButton
                  action="delete"
                  display="responsive"
                  size="sm"
                  variant="outline"
                  disabled={selectedClassrooms.length < 1}
                  onClick={openDeleteSelected}
                />
              )}
              {canImport && (
                <ActionButton
                  action="import"
                  display="responsive"
                  size="sm"
                  onClick={() => open({ kind: "import" })}
                />
              )}
              {canExport && (
                <ActionButton
                  action="export"
                  display="responsive"
                  size="sm"
                  disabled={!canExportWorkbook}
                  loading={controller.exportWorkbook.isPending}
                  onClick={() => {
                    void handleExport();
                  }}
                />
              )}
              {selectedClassrooms.length > 0 && (
                <span className="ml-1 text-xs text-muted" role="status">
                  Đã chọn {selectedClassrooms.length}
                </span>
              )}
            </div>
            <TableFilters
              compact
              label="Tìm kiếm lớp học"
              search={controller.search}
              onSearch={controller.setSearch}
              filters={
                <>
                  {canSelectYearFilter ? (
                    <FormField id={`${id}-year`} label="Năm học">
                      <SelectField
                        id={`${id}-year`}
                        options={yearOptions}
                        selectedOption={
                          query.academicYearId &&
                          yearNameById.has(query.academicYearId)
                            ? {
                                value: query.academicYearId,
                                label: yearNameById.get(query.academicYearId)!,
                              }
                            : undefined
                        }
                        value={
                          academicYearLookupUnavailable
                            ? ""
                            : (query.academicYearId ?? "")
                        }
                        onValueChange={(value) =>
                          changeQuery({ academicYearId: value || null })
                        }
                        onLoadMore={hasMoreYears ? loadMoreYears : undefined}
                        loadingMore={loadingMoreYears}
                        disabled={academicYearLookupUnavailable}
                        searchable
                      />
                    </FormField>
                  ) : isRestrictedYearScope && canViewAcademicYears ? (
                    <FormField id={`${id}-year`} label="Năm học">
                      <div
                        id={`${id}-year`}
                        className="flex h-9 items-center rounded-field border border-border bg-secondary px-3 text-[13px] text-foreground"
                      >
                        {currentAcademicYear
                          ? currentAcademicYear.name
                          : academicYearLookupUnavailable
                            ? "Không khả dụng"
                            : "Đang tải..."}
                      </div>
                    </FormField>
                  ) : null}
                  <FormField id={`${id}-division`} label="Ngành">
                    <SelectField
                      id={`${id}-division`}
                      options={divisionOptions}
                      selectedOption={
                        query.divisionId &&
                        divisionNameById.has(query.divisionId)
                          ? {
                              value: query.divisionId,
                              label: divisionNameById.get(query.divisionId)!,
                            }
                          : undefined
                      }
                      value={
                        divisionLookupUnavailable
                          ? ""
                          : (query.divisionId ?? "")
                      }
                      onValueChange={(value) =>
                        changeQuery({ divisionId: value || null })
                      }
                      onLoadMore={
                        hasMoreDivisions ? loadMoreDivisions : undefined
                      }
                      loadingMore={loadingMoreDivisions}
                      disabled={divisionLookupUnavailable}
                      searchable
                    />
                  </FormField>
                </>
              }
            />
          </div>
          {hasReliableListScope && rows.length > 0 && (
            <div className="col-start-2 row-start-1 self-center pr-3">
              <ColumnVisibilityControl
                columns={Object.entries({
                  academicYearName: "Năm học",
                  division: "Ngành",
                }).map(([id, label]) => ({
                  id,
                  label,
                  visible:
                    id === classroomSortColumns[classroomSortKey(query.sort)] ||
                    visibility[id] !== false,
                }))}
                onVisibilityChange={(id, visible) => {
                  setVisibility((previous) => ({ ...previous, [id]: visible }));
                  if (
                    !visible &&
                    id === classroomSortColumns[classroomSortKey(query.sort)]
                  ) {
                    changeQuery({ sort: "code-asc" });
                  }
                }}
              />
            </div>
          )}
        </div>
        {(isWaitingForScopedGroup || (canViewClassrooms && list.isPending)) && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState state="loading" />
          </div>
        )}
        {!isWaitingForScopedGroup && isMissingCurrentYear && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState
              state="error"
              message={MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE}
              retry={() => {
                void retryScopeRecovery();
              }}
            />
          </div>
        )}
        {!isWaitingForScopedGroup &&
          !isMissingCurrentYear &&
          scopeInconsistent && (
            <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
              <AsyncState
                state="error"
                message={YEAR_SCOPE_MISMATCH_MESSAGE}
                retry={() => {
                  void retryScopeRecovery();
                }}
              />
            </div>
          )}
        {!isWaitingForScopedGroup &&
          !isMissingCurrentYear &&
          !scopeInconsistent &&
          canViewClassrooms &&
          (list.isError || hasScopedDependencyError) && (
            <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
              <AsyncState
                state="error"
                message="Không thể tải danh sách lớp học."
                retry={() => {
                  void retryScopedList();
                }}
              />
            </div>
          )}
        {!isWaitingForScopedGroup &&
          !isMissingCurrentYear &&
          !scopeInconsistent &&
          !canViewClassrooms && (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState
                state="empty"
                message="Bạn không có quyền xem danh sách lớp học."
              />
            </div>
          )}
        {hasReliableListScope &&
          (rows.length ? (
            <DataTable
              label="Danh sách lớp học"
              data={rows}
              columns={columns}
              rowId={(classroom) => classroom.id}
              fillHeight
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
        <TablePagination
          label="Phân trang lớp học"
          page={query.page}
          pages={pages}
          pageSize={query.pageSize}
          totalCount={displayedTotalCount}
          onPageChange={(page) => changeQuery({ page })}
          onPageSizeChange={(pageSize) => changeQuery({ pageSize })}
        />
      </section>
      {dialog?.kind === "detail" && (
        <ClassroomDetailDialog
          open={!closing}
          onExited={finishClose}
          classroom={dialog.classroom}
          loadDetail={loadDetail}
          resolveYearName={(yearId, fallback) =>
            yearNameById.get(yearId) ?? fallback
          }
          resolveDivisionName={(divisionId, fallback) =>
            divisionNameById.get(divisionId) ?? fallback
          }
          onEnrollmentMutated={() => controller.setSelection({})}
          close={close}
          restoreFocus={restoreFocus}
        />
      )}
      {dialog?.kind === "editor" && (
        <ClassroomEditorDialog
          open={!closing}
          onExited={finishClose}
          classroom={dialog.classroom}
          loadDetail={dialog.classroom ? loadDetail : undefined}
          academicYears={academicYears}
          currentAcademicYear={currentAcademicYear}
          isRestrictedYearScope={isRestrictedYearScope}
          divisions={divisions}
          yearNameById={yearNameById}
          divisionNameById={divisionNameById}
          onLoadMoreYears={hasMoreYears ? loadMoreYears : undefined}
          loadingMoreYears={loadingMoreYears}
          onLoadMoreDivisions={hasMoreDivisions ? loadMoreDivisions : undefined}
          loadingMoreDivisions={loadingMoreDivisions}
          academicYearLookupUnavailable={academicYearLookupUnavailable}
          divisionLookupUnavailable={divisionLookupUnavailable}
          academicYearLookupMessage={academicYearLookupMessage}
          divisionLookupMessage={divisionLookupMessage}
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft) => {
            if (dialog.classroom) {
              if (
                canViewClassrooms &&
                hasReliableListScope &&
                dialog.listIdentity === listIdentity &&
                !rows.some((item) => item.id === dialog.classroom!.id)
              ) {
                setDialog(null);
                setClosing(false);
                throw new ClassroomRuleError(
                  "Lớp học đang chỉnh sửa không còn tồn tại trong danh sách hiện tại.",
                );
              }
            } else {
              const allowedYears = isRestrictedYearScope
                ? currentAcademicYear
                  ? [currentAcademicYear]
                  : []
                : academicYears;
              if (
                academicYearLookupUnavailable ||
                !allowedYears.some((year) => year.id === draft.academicYearId)
              ) {
                throw new ClassroomRuleError(
                  "Năm học đã chọn không còn khả dụng. Vui lòng chọn lại.",
                  "academicYearId",
                );
              }
            }
            if (
              divisionLookupUnavailable ||
              (!divisions.some((division) => division.id === draft.division) &&
                !divisionNameById.has(draft.division))
            ) {
              throw new ClassroomRuleError(
                "Ngành đã chọn không còn khả dụng. Vui lòng chọn lại.",
                "division",
              );
            }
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
