import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useEffect, useId, useRef, useState } from "react";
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
import {
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  useAccessState,
  YEAR_SCOPE_MISMATCH_MESSAGE,
  type YearScopeMarker,
} from "@/features/access";
import { formatCatechistFullName } from "@/features/catechists";
import { CatechistAssignmentEditorDialog } from "./CatechistAssignmentEditorDialog";
import {
  CatechistAssignmentRuleError,
  catechistAssignmentSortColumns,
  catechistAssignmentSortKey,
  catechistAssignmentSortKeys,
  type CatechistAssignmentRow,
  type CatechistAssignmentsLiveService,
} from "./catechistAssignmentTypes";
import { useCatechistAssignmentsController } from "./useCatechistAssignmentsController";

type AssignmentDialog =
  | {
      kind: "editor";
      scopeKey: string;
      scopeMarker: YearScopeMarker | null;
      currentAcademicYearId: string | null;
    }
  | {
      kind: "delete";
      assignment: CatechistAssignmentRow;
      listIdentity: string;
      sessionGeneration: number;
      scopeKey: string;
      scopeMarker: YearScopeMarker | null;
      currentAcademicYearId: string | null;
    };

export function CatechistAssignmentsWorkspace({
  service,
}: {
  service?: CatechistAssignmentsLiveService;
} = {}) {
  const id = useId();
  const access = useAccessState();
  const canCreate = access.permissions.has("CATECHIST_ASSIGNMENT:CREATE");
  const canDelete = access.permissions.has("CATECHIST_ASSIGNMENT:DELETE");
  const controller = useCatechistAssignmentsController(service);
  const {
    isLive,
    query,
    verifiedAcademicYearId,
    contextResolution,
    listIdentity,
    dialogScopeKey,
    activeScopeMarker,
    academicYears,
    currentAcademicYear,
    classrooms,
    catechists,
    hasMoreYears,
    loadingMoreYears,
    loadMoreYears,
    hasMoreClassrooms,
    loadingMoreClassrooms,
    loadMoreClassrooms,
    hasMoreCatechists,
    loadingMoreCatechists,
    loadMoreCatechists,
    catechistSearch,
    setCatechistSearch,
    canViewAssignments,
    canViewAcademicYears,
    isRestrictedYearScope,
    canSelectYearFilter,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    retryScopeRecovery,
    academicYearLookupUnavailable,
    classroomLookupUnavailable,
    catechistLookupUnavailable,
    academicYearLookupMessage,
    classroomLookupMessage,
    catechistLookupMessage,
    list,
    rows,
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

  useEffect(() => {
    if (!dialog) return;
    const currentYearId = currentAcademicYear?.id ?? null;
    const markerChanged =
      dialog.scopeMarker !== null &&
      activeScopeMarker !== null &&
      dialog.scopeMarker !== activeScopeMarker;
    const yearChanged =
      dialog.currentAcademicYearId !== null &&
      currentYearId !== null &&
      dialog.currentAcademicYearId !== currentYearId;
    if (
      dialog.kind === "delete" &&
      (!canDelete ||
        scopeInconsistent ||
        isMissingCurrentYear ||
        isRecoveringScope ||
        dialog.listIdentity !== listIdentity ||
        dialog.sessionGeneration !== access.generation ||
        dialog.scopeKey !== dialogScopeKey ||
        markerChanged ||
        yearChanged)
    ) {
      setDialog(null);
      setClosing(false);
      controller.remove.reset();
      return;
    }
    if (
      dialog.kind === "editor" &&
      (!canCreate ||
        scopeInconsistent ||
        isMissingCurrentYear ||
        isRecoveringScope ||
        dialog.scopeKey !== dialogScopeKey ||
        markerChanged ||
        yearChanged)
    ) {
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
    canCreate,
    canDelete,
    scopeInconsistent,
    isMissingCurrentYear,
    isRecoveringScope,
    controller.remove,
  ]);

  const yearOptions = isLive
    ? academicYears.map((year) => ({ value: year.id, label: year.name }))
    : [
        { value: "", label: "Tất cả các năm học" },
        ...academicYears.map((year) => ({ value: year.id, label: year.name })),
      ];
  const effectiveYearFilterId = isLive
    ? (verifiedAcademicYearId ?? query.academicYearId ?? "")
    : (query.academicYearId ?? "");
  const scopedClassrooms = effectiveYearFilterId
    ? classrooms.filter((item) => item.academicYearId === effectiveYearFilterId)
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
      cell: ({ row }) =>
        row.original.classroomName === "—" ? (
          <span className="text-muted">—</span>
        ) : (
          row.original.classroomName
        ),
    },
    {
      accessorKey: "divisionName",
      header: "Ngành",
      cell: ({ row }) =>
        row.original.divisionName === "—" ? (
          <span className="text-muted">—</span>
        ) : (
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

  function openCreate() {
    open({
      kind: "editor",
      scopeKey: dialogScopeKey,
      scopeMarker: activeScopeMarker,
      currentAcademicYearId: currentAcademicYear?.id ?? null,
    });
  }

  function openDelete() {
    if (selectedAssignments.length !== 1) return;
    open({
      kind: "delete",
      assignment: selectedAssignments[0],
      listIdentity,
      sessionGeneration: access.generation,
      scopeKey: dialogScopeKey,
      scopeMarker: activeScopeMarker,
      currentAcademicYearId: currentAcademicYear?.id ?? null,
    });
  }

  async function confirmDelete(
    target: Extract<AssignmentDialog, { kind: "delete" }>,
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
        target.currentAcademicYearId !== currentYearId) ||
      !rows.some((item) => item.id === target.assignment.id)
    ) {
      setDialog(null);
      setClosing(false);
      return;
    }
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(target.assignment);
      close();
      toast.success("Gỡ phân công giáo lý viên thành công.");
    } catch {
      // Keep confirmation open so user can retry or inspect the error.
    } finally {
      deleting.current = false;
    }
  }

  const deleteError =
    controller.remove.error instanceof CatechistAssignmentRuleError
      ? controller.remove.error.message
      : controller.remove.isError
        ? "Không thể gỡ phân công giáo lý viên. Vui lòng thử lại."
        : undefined;

  const lookupStatusMessages = [
    academicYearLookupMessage,
    classroomLookupMessage,
    catechistLookupMessage,
  ].filter(Boolean);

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
            {!isLive && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
                Dữ liệu mẫu
              </span>
            )}
          </div>
          {isLive && lookupStatusMessages.length > 0 && (
            <div
              role="status"
              className="mx-4 mt-2 rounded-field bg-secondary px-3 py-2 text-xs text-muted"
            >
              {lookupStatusMessages.join(" ")}
            </div>
          )}
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedAssignments.length}
                bulkDelete={false}
                onCreate={openCreate}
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
            {isLive ? (
              <div className="flex flex-wrap items-center gap-2">
                {canSelectYearFilter ? (
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`${id}-year`}
                      className="text-xs font-medium text-muted"
                    >
                      Năm học
                    </label>
                    <div className="w-36">
                      <SelectField
                        id={`${id}-year`}
                        size="sm"
                        options={yearOptions}
                        value={
                          academicYearLookupUnavailable
                            ? ""
                            : (query.academicYearId ?? "")
                        }
                        placeholder={
                          yearOptions.find(
                            (opt) => opt.value === effectiveYearFilterId,
                          )?.label ?? "Chọn năm học"
                        }
                        onValueChange={(nextYear) => {
                          const academicYearId = nextYear || null;
                          changeQuery({
                            academicYearId,
                            classroomId: null,
                            page: 1,
                          });
                        }}
                        onLoadMore={hasMoreYears ? loadMoreYears : undefined}
                        loadingMore={loadingMoreYears}
                        disabled={academicYearLookupUnavailable}
                        searchable
                      />
                    </div>
                  </div>
                ) : isRestrictedYearScope && canViewAcademicYears ? (
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`${id}-year`}
                      className="text-xs font-medium text-muted"
                    >
                      Năm học
                    </label>
                    <div
                      id={`${id}-year`}
                      className="flex h-8 items-center rounded-field border border-border bg-secondary px-2.5 text-xs text-foreground"
                    >
                      {currentAcademicYear
                        ? currentAcademicYear.name
                        : academicYearLookupUnavailable
                          ? "Không khả dụng"
                          : "Đang tải..."}
                    </div>
                  </div>
                ) : null}
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor={`${id}-classroom`}
                    className="text-xs font-medium text-muted"
                  >
                    Lớp học
                  </label>
                  <div className="w-44">
                    <SelectField
                      id={`${id}-classroom`}
                      size="sm"
                      options={classroomOptions}
                      value={
                        classroomLookupUnavailable
                          ? ""
                          : (classroomOptions.find(
                              (option) =>
                                option.value === (query.classroomId ?? ""),
                            )?.value ?? "")
                      }
                      onValueChange={(value) =>
                        changeQuery({ classroomId: value || null, page: 1 })
                      }
                      onLoadMore={
                        hasMoreClassrooms ? loadMoreClassrooms : undefined
                      }
                      loadingMore={loadingMoreClassrooms}
                      disabled={classroomLookupUnavailable}
                      searchable
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor={`${id}-catechist`}
                    className="text-xs font-medium text-muted"
                  >
                    Giáo lý viên
                  </label>
                  <div className="w-44">
                    <SelectField
                      id={`${id}-catechist`}
                      size="sm"
                      options={catechistOptions}
                      value={
                        catechistLookupUnavailable
                          ? ""
                          : (query.catechistId ?? "")
                      }
                      onValueChange={(value) =>
                        changeQuery({ catechistId: value || null, page: 1 })
                      }
                      onLoadMore={
                        hasMoreCatechists ? loadMoreCatechists : undefined
                      }
                      loadingMore={loadingMoreCatechists}
                      disabled={catechistLookupUnavailable}
                      searchable
                      searchQuery={catechistSearch}
                      onSearchQueryChange={setCatechistSearch}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <TableFilters
                compact
                label="Tìm kiếm phân công"
                search={controller.search}
                onSearch={controller.setSearch}
                filters={
                  canSelectYearFilter ? (
                    <FormField id={`${id}-year`} label="Năm học">
                      <SelectField
                        id={`${id}-year`}
                        options={yearOptions}
                        value={
                          academicYearLookupUnavailable
                            ? ""
                            : effectiveYearFilterId
                        }
                        onValueChange={(nextYear) => {
                          const academicYearId = nextYear || null;
                          changeQuery({
                            academicYearId,
                            classroomId: null,
                            page: 1,
                          });
                        }}
                        disabled={academicYearLookupUnavailable}
                        searchable
                      />
                    </FormField>
                  ) : undefined
                }
                advanced={
                  <div className="grid gap-3">
                    <FormField id={`${id}-classroom`} label="Lớp học">
                      <SelectField
                        id={`${id}-classroom`}
                        options={classroomOptions}
                        value={
                          classroomLookupUnavailable
                            ? ""
                            : (classroomOptions.find(
                                (option) =>
                                  option.value === (query.classroomId ?? ""),
                              )?.value ?? "")
                        }
                        onValueChange={(value) =>
                          changeQuery({ classroomId: value || null, page: 1 })
                        }
                        disabled={classroomLookupUnavailable}
                        searchable
                      />
                    </FormField>
                    <FormField id={`${id}-catechist`} label="Giáo lý viên">
                      <SelectField
                        id={`${id}-catechist`}
                        options={catechistOptions}
                        value={
                          catechistLookupUnavailable
                            ? ""
                            : (query.catechistId ?? "")
                        }
                        onValueChange={(value) =>
                          changeQuery({ catechistId: value || null, page: 1 })
                        }
                        disabled={catechistLookupUnavailable}
                        searchable
                      />
                    </FormField>
                  </div>
                }
              />
            )}
          </div>
          <TablePagination
            label="Phân trang phân công giáo lý viên"
            page={query.page}
            pages={pages}
            pageSize={query.pageSize}
            totalCount={
              scopeInconsistent || isRecoveringScope || isMissingCurrentYear
                ? undefined
                : list.data?.totalCount
            }
            onPageChange={(page) => changeQuery({ page })}
            onPageSizeChange={(pageSize) => changeQuery({ pageSize })}
          />
        </div>
        {(isRecoveringScope || list.isPending) && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState state="loading" />
          </div>
        )}
        {!isRecoveringScope && isMissingCurrentYear && (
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
        {!isRecoveringScope && !isMissingCurrentYear && scopeInconsistent && (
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
        {!isRecoveringScope &&
          !isMissingCurrentYear &&
          !scopeInconsistent &&
          !canViewAssignments && (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState
                state="empty"
                message="Bạn không có quyền xem danh sách phân công giáo lý viên."
              />
            </div>
          )}
        {!isRecoveringScope &&
          !isMissingCurrentYear &&
          !scopeInconsistent &&
          canViewAssignments &&
          (contextResolution.state === "invalid" ||
            contextResolution.state === "no-context") && (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState
                state="error"
                message={contextResolution.message}
              />
            </div>
          )}
        {!isRecoveringScope &&
          !isMissingCurrentYear &&
          !scopeInconsistent &&
          canViewAssignments &&
          list.isError && (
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
        {!isRecoveringScope &&
          !isMissingCurrentYear &&
          !scopeInconsistent &&
          canViewAssignments &&
          list.isSuccess &&
          (rows.length ? (
            <DataTable
              label="Danh sách phân công giáo lý viên"
              data={rows}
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
              sort={
                isLive
                  ? undefined
                  : {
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
                          (item) =>
                            catechistAssignmentSortColumns[item] === column,
                        );
                        if (key)
                          changeQuery({
                            sort: `${key}-${query.sort === `${key}-asc` ? "desc" : "asc"}`,
                          });
                      },
                      onHideActive: () =>
                        changeQuery({ sort: "class-code-asc" }),
                    }
              }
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
          currentAcademicYear={currentAcademicYear}
          isRestrictedYearScope={isRestrictedYearScope}
          classrooms={classrooms}
          catechists={catechists}
          academicYearLookupUnavailable={academicYearLookupUnavailable}
          classroomLookupUnavailable={classroomLookupUnavailable}
          catechistLookupUnavailable={catechistLookupUnavailable}
          academicYearLookupMessage={academicYearLookupMessage}
          classroomLookupMessage={classroomLookupMessage}
          catechistLookupMessage={catechistLookupMessage}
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
                {dialog.assignment.classroomName !== "—"
                  ? `${dialog.assignment.classCode} — ${dialog.assignment.classroomName}`
                  : dialog.assignment.classCode}
              </strong>
              ?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={controller.remove.isPending}
          error={deleteError}
          onCancel={close}
          onConfirm={() => {
            void confirmDelete(dialog);
          }}
          restoreFocus={restoreFocus}
        />
      )}
    </div>
  );
}
