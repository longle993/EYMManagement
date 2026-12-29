import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Checkbox } from "@/components/ui/checkbox";
import {
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  useAccessState,
  YEAR_SCOPE_MISMATCH_MESSAGE,
} from "@/features/access";
import { formatDisplayDate } from "@/lib/date-only";
import { AcademicYearEditorDialog } from "./AcademicYearEditorDialog";
import {
  AcademicYearRuleError,
  academicYearSortColumns,
  academicYearSortKey,
  academicYearSortKeys,
  type AcademicYearRow,
  type AcademicYearsLiveService,
} from "./academicYearsTypes";
import { useAcademicYearsController } from "./useAcademicYearsController";

type AcademicYearDialog =
  | { kind: "editor"; year?: AcademicYearRow }
  | { kind: "delete"; year: AcademicYearRow };

export function AcademicYearsWorkspace({
  service,
}: {
  service?: AcademicYearsLiveService;
} = {}) {
  const access = useAccessState();
  const canCreate = access.permissions.has("ACADEMIC_YEAR:CREATE");
  const canUpdate = access.permissions.has("ACADEMIC_YEAR:UPDATE");
  const canDelete = access.permissions.has("ACADEMIC_YEAR:DELETE");
  const controller = useAcademicYearsController(service);
  const {
    isLive,
    query,
    list,
    selection,
    selectedYears,
    pages,
    changeQuery,
    isMissingCurrentYear,
    scopeInconsistent,
  } = controller;
  const [dialog, setDialog] = useState<AcademicYearDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

  useEffect(() => {
    if (!dialog) return;
    if (
      dialog.kind === "editor" &&
      ((dialog.year && !canUpdate) || (!dialog.year && !canCreate))
    ) {
      setDialog(null);
      setClosing(false);
      return;
    }
    if (dialog.kind === "delete" && !canDelete) {
      setDialog(null);
      setClosing(false);
      controller.remove.reset();
    }
  }, [dialog, canCreate, canUpdate, canDelete, controller.remove]);

  function open(next: AcademicYearDialog) {
    if (next.kind === "editor" && next.year && !canUpdate) return;
    if (next.kind === "editor" && !next.year && !canCreate) return;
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

  const columns: ColumnDef<AcademicYearRow>[] = [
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
      header: "Tên năm học",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-2 font-medium">
          <span>{row.original.name}</span>
          {row.original.isCurrent && (
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-primary">
              Hiện tại
            </span>
          )}
        </span>
      ),
    },
    {
      accessorKey: "startDate",
      header: "Ngày bắt đầu",
      cell: ({ row }) => formatDisplayDate(row.original.startDate),
    },
    {
      accessorKey: "endDate",
      header: "Ngày kết thúc",
      cell: ({ row }) => formatDisplayDate(row.original.endDate),
    },
    {
      accessorKey: "classroomCount",
      header: "Số lớp học",
      cell: ({ row }) =>
        row.original.classroomCount === null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="tabular-nums">{row.original.classroomCount}</span>
        ),
    },
  ];

  function openSelected(kind: "editor" | "delete") {
    if (selectedYears.length !== 1) return;
    const [year] = selectedYears;
    open({ kind, year });
  }

  async function confirmDelete(year: AcademicYearRow) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(year.id);
      close();
      toast.success("Xóa năm học thành công.");
    } catch {
      // Keep confirmation open so the user sees the refusal message.
    } finally {
      deleting.current = false;
    }
  }

  const deleteError =
    controller.remove.error instanceof AcademicYearRuleError
      ? controller.remove.error.message
      : controller.remove.isError
        ? "Không thể xóa năm học. Vui lòng thử lại."
        : undefined;

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Danh mục" },
          { label: "Năm học" },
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
              Năm học
            </h1>
            {!isLive && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
                Dữ liệu mẫu
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedYears.length}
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
                    disabled={selectedYears.length !== 1}
                    onClick={() => openSelected("editor")}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedYears.length !== 1}
                    onClick={() => openSelected("delete")}
                  />
                )}
              </div>
            )}
            <TableFilters
              compact
              label="Tìm kiếm năm học"
              search={controller.search}
              onSearch={controller.setSearch}
            />
          </div>
          <TablePagination
            label="Phân trang năm học"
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
              message={
                isMissingCurrentYear
                  ? MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE
                  : scopeInconsistent
                    ? YEAR_SCOPE_MISMATCH_MESSAGE
                    : "Không thể tải danh sách năm học."
              }
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          list.data &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách năm học"
              data={list.data.items}
              columns={columns}
              rowId={(year) => year.id}
              fillHeight
              optionalColumns={{
                startDate: "Ngày bắt đầu",
                endDate: "Ngày kết thúc",
                classroomCount: "Số lớp học",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(academicYearSortColumns),
                column:
                  academicYearSortColumns[academicYearSortKey(query.sort)],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = academicYearSortKeys.find(
                    (item) => academicYearSortColumns[item] === column,
                  );
                  if (key)
                    changeQuery({
                      sort: `${key}-${query.sort === `${key}-asc` ? "desc" : "asc"}`,
                    });
                },
                onHideActive: () => changeQuery({ sort: "start-date-desc" }),
              }}
            />
          ) : (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState state="empty" />
            </div>
          ))}
      </section>
      {dialog?.kind === "editor" && (
        <AcademicYearEditorDialog
          open={!closing}
          onExited={finishClose}
          year={dialog.year}
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft) => {
            await controller.write.mutateAsync({ id: dialog.year?.id, draft });
            close();
            toast.success(
              dialog.year
                ? "Cập nhật năm học thành công."
                : "Thêm năm học thành công.",
            );
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Xóa năm học?"
          text={
            <>
              Bạn có muốn xóa năm học <strong>{dialog.year.name}</strong> khỏi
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
            void confirmDelete(dialog.year);
          }}
          restoreFocus={restoreFocus}
        />
      )}
    </div>
  );
}
