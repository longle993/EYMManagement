import { useQuery } from "@tanstack/react-query";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { DivisionDetailDialog } from "./DivisionDetailDialog";
import { DivisionEditorDialog } from "./DivisionEditorDialog";
import {
  DivisionRuleError,
  divisionSortColumns,
  divisionSortKey,
  divisionSortKeys,
  type DivisionsLiveService,
  type DivisionTableRow,
} from "./divisionTypes";
import { useDivisionsController } from "./useDivisionsController";

type DivisionDialog =
  | { kind: "editor"; division?: DivisionTableRow }
  | { kind: "view"; division: DivisionTableRow }
  | { kind: "delete"; division: DivisionTableRow };

export function DivisionsWorkspace({
  service,
}: {
  service?: DivisionsLiveService;
} = {}) {
  const access = useAccessState();
  const canView = access.permissions.has("DIVISION:VIEW");
  const canCreate = access.permissions.has("DIVISION:CREATE");
  const canUpdate = access.permissions.has("DIVISION:UPDATE");
  const canDelete = access.permissions.has("DIVISION:DELETE");
  const controller = useDivisionsController(service);
  const {
    isLive,
    query,
    list,
    selection,
    selectedDivisions,
    pages,
    changeQuery,
    canSortByClassroomCount,
  } = controller;
  const [dialog, setDialog] = useState<DivisionDialog | null>(null);
  const target = dialog?.kind === "editor" || dialog?.kind === "view" ? dialog.division : undefined;
  const detail = useQuery({
    queryKey: ["live", "divisions", "detail", controller.queryScope, target?.id, dialog?.kind],
    queryFn: ({ signal }) => service!.get(target!.id, signal),
    enabled: Boolean(service && target && canView),
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchOnReconnect: "always",
  });
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

  useEffect(() => {
    if (!dialog) return;
    if (
      dialog.kind === "editor" &&
      ((dialog.division && !canUpdate) || (!dialog.division && !canCreate))
    ) {
      setDialog(null);
      setClosing(false);
      return;
    }
    if (dialog.kind === "view" && !canView) setDialog(null);
    if (dialog.kind === "delete" && !canDelete) {
      setDialog(null);
      setClosing(false);
      controller.remove.reset();
    }
  }, [dialog, canView, canCreate, canUpdate, canDelete, controller.remove]);

  const allowedSortColumns = useMemo(
    () =>
      canSortByClassroomCount
        ? Object.values(divisionSortColumns)
        : [divisionSortColumns.name],
    [canSortByClassroomCount],
  );

  function open(next: DivisionDialog) {
    if (next.kind === "editor" && next.division && !canUpdate) return;
    if (next.kind === "editor" && !next.division && !canCreate) return;
    if (next.kind === "view" && !canView) return;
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

  const columns: ColumnDef<DivisionTableRow>[] = [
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
    ...(!isLive ? [({
      accessorKey: "classroomCount",
      header: "Số lớp học",
      cell: ({ row }) =>
        row.original.classroomCount === null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="tabular-nums">{row.original.classroomCount}</span>
        ),
    } satisfies ColumnDef<DivisionTableRow>)] : []),  ];

  function openSelected(kind: "editor" | "delete" | "view") {
    if (selectedDivisions.length !== 1) return;
    const [division] = selectedDivisions;
    open({ kind, division });
  }

  async function confirmDelete(division: DivisionTableRow) {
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
                count={selectedDivisions.length}
                bulkDelete={false}
                onCreate={() => open({ kind: "editor" })}
                onView={canView ? () => openSelected("view") : undefined}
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
                {canView && (
                  <ActionButton action="view" display="responsive" disabled={selectedDivisions.length !== 1} onClick={() => openSelected("view")} />
                )}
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
            {!isLive && <TableFilters
              compact
              label="Tìm kiếm ngành"
              search={controller.search}
              onSearch={controller.setSearch}
            />}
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
          list.data &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách ngành"
              data={list.data.items}
              columns={columns}
              rowId={(division) => division.id}
              fillHeight
              optionalColumns={
                isLive ? undefined : { classroomCount: "Số lớp học" }
              }
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={isLive ? undefined : {
                columns: allowedSortColumns,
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
      {(dialog?.kind === "view" || (dialog?.kind === "editor" && !(!isLive || !dialog.division || (detail.isSuccess && !detail.isFetching)))) && (
        <DivisionDetailDialog
          open={!closing}
          close={() => {
            if (dialog.kind === "view") controller.setSelection({});
            close();
          }}
          onExited={finishClose}
          restoreFocus={restoreFocus}
          record={isLive ? detail.data : dialog.division}
          pending={isLive && (detail.isFetching || detail.isPending)}
          failed={isLive && detail.isError}
          retry={() => void detail.refetch()}
          scope={controller.queryScope}
          showCount={dialog.kind === "view" && isLive && access.permissions.has("CLASS:VIEW")}
        />
      )}
      {dialog?.kind === "editor" && (!isLive || !dialog.division || (detail.isSuccess && !detail.isFetching)) && (
        <DivisionEditorDialog
          open={!closing}
          onExited={finishClose}
          division={isLive && dialog.division ? detail.data : dialog.division}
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
