import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { Check, Minus } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { BirthDateFilters } from "@/components/tables/BirthDateFilters";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { useAccessState } from "@/features/access";
import { formatDisplayDate } from "@/lib/date-only";
import { ChildDetailDialog } from "./ChildDetailDialog";
import { ChildEditorDialog } from "./ChildEditorDialog";
import { ChildImportDialog } from "./ChildImportDialog";
import { mapChildWorkbookError } from "./childrenLiveService";
import {
  ChildBulkDeleteError,
  liveChildSortColumns,
  liveChildSortKey,
  liveChildSortKeys,
  type ChildrenLiveService,
  type LiveChild,
  type SelectedChildIds,
} from "./childrenTypes";
import { useChildrenController } from "./useChildrenController";

type ChildDialog =
  | { kind: "detail"; child: LiveChild }
  | { kind: "editor"; child?: LiveChild }
  | {
      kind: "delete";
      ids: SelectedChildIds;
      count: number;
      singleName?: string;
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

export function ChildrenWorkspace({
  service,
}: {
  service?: ChildrenLiveService;
} = {}) {
  const access = useAccessState();
  const canCreate = access.permissions.has("CHILD:CREATE");
  const canUpdate = access.permissions.has("CHILD:UPDATE");
  const canDelete = access.permissions.has("CHILD:DELETE");
  const canImport = access.permissions.has("CHILD:IMPORT");
  const canExport = access.permissions.has("CHILD:EXPORT");
  const controller = useChildrenController(service);
  const {
    query,
    listIdentity,
    list,
    selection,
    selectedChildren,
    pages,
    changeQuery,
  } = controller;
  const [dialog, setDialog] = useState<ChildDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleteCancelContainer = useRef<HTMLSpanElement>(null);
  const deleting = useRef(false);

  // Invalidate delete confirmation if list navigation, URL query, or session changes.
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

  useEffect(() => {
    if (dialog?.kind !== "delete" || closing) return;
    const focusCancel = () => {
      const button =
        deleteCancelContainer.current?.querySelector<HTMLButtonElement>(
          "button",
        );
      if (button && !button.disabled) {
        button.focus();
      }
    };
    focusCancel();
    const frame = requestAnimationFrame(focusCancel);
    return () => cancelAnimationFrame(frame);
  }, [dialog, closing]);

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

  const columns = useMemo<ColumnDef<LiveChild>[]>(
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
            aria-label={`Chọn ${row.original.fullName}`}
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
          />
        ),
      },
      {
        accessorKey: "saintName",
        header: "Tên thánh",
        cell: ({ row }) =>
          row.original.saintName || <span className="text-muted">—</span>,
      },
      {
        accessorKey: "fullName",
        header: "Họ và tên",
        enableHiding: false,
        cell: ({ row }) => (
          <span className="font-medium">{row.original.fullName}</span>
        ),
      },
      {
        accessorKey: "dateOfBirth",
        header: "Ngày sinh",
        cell: ({ row }) => formatDisplayDate(row.original.dateOfBirth),
      },
      {
        accessorKey: "parentPhone",
        header: "SĐT phụ huynh",
        cell: ({ row }) =>
          row.original.parentPhone || <span className="text-muted">—</span>,
      },
    ],
    [],
  );

  function openEditSelected() {
    if (selectedChildren.length !== 1) return;
    open({ kind: "editor", child: selectedChildren[0] });
  }

  function openDeleteSelected() {
    if (selectedChildren.length < 1) return;
    const ids = selectedChildren.map((item) => item.id) as [
      string,
      ...string[],
    ];
    open({
      kind: "delete",
      ids,
      count: ids.length,
      singleName:
        selectedChildren.length === 1
          ? selectedChildren[0].fullName
          : undefined,
      listIdentity,
      sessionGeneration: access.generation,
    });
  }

  async function confirmDelete(
    target: Extract<ChildDialog, { kind: "delete" }>,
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
    const visibleIds = new Set((list.data?.items ?? []).map((item) => item.id));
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
          ? "Xóa thiếu nhi thành công."
          : `Đã xóa ${target.count} thiếu nhi thành công.`,
      );
    } catch (error) {
      if (
        error instanceof ChildBulkDeleteError &&
        (error.kind === "uncertain" || error.kind === "not-found")
      ) {
        close();
        toast.error(error.message);
      }
      // For confirmed rolled-back or in-use/validation errors, keep dialog open with alert so user can retry or cancel.
    } finally {
      deleting.current = false;
    }
  }

  async function handleExport() {
    if (controller.exportWorkbook.isPending) return;
    try {
      await controller.exportWorkbook.mutateAsync();
      toast.success("Xuất tệp Excel thiếu nhi thành công.");
    } catch (error) {
      toast.error(mapChildWorkbookError(error));
    }
  }

  function openDetailSelected() {
    if (selectedChildren.length === 1) {
      open({ kind: "detail", child: selectedChildren[0] });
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
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedChildren.length}
                bulkDelete
                onView={openDetailSelected}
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
                <ActionButton
                  action="view"
                  display="responsive"
                  disabled={selectedChildren.length !== 1}
                  onClick={openDetailSelected}
                />
                {canUpdate && (
                  <ActionButton
                    action="edit"
                    display="responsive"
                    disabled={selectedChildren.length !== 1}
                    onClick={openEditSelected}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedChildren.length < 1}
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
              label="Tìm kiếm thiếu nhi"
              search={controller.search}
              onSearch={controller.setSearch}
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
                saintName: "Tên thánh",
                dateOfBirth: "Ngày sinh",
                parentPhone: "SĐT phụ huynh",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(liveChildSortColumns),
                column: liveChildSortColumns[liveChildSortKey(query.sort)],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = liveChildSortKeys.find(
                    (item) => liveChildSortColumns[item] === column,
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
      {dialog?.kind === "detail" && (
        <ChildDetailDialog
          open={!closing}
          onExited={finishClose}
          child={dialog.child}
          loadDetail={controller.loadDetail}
          close={close}
          restoreFocus={restoreFocus}
        />
      )}
      {dialog?.kind === "editor" && (
        <ChildEditorDialog
          open={!closing}
          onExited={finishClose}
          child={dialog.child}
          loadDetail={dialog.child ? controller.loadDetail : undefined}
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
        <FormDialog
          open={!closing}
          onExited={finishClose}
          id="children-delete-confirm"
          title="Xóa thiếu nhi?"
          description={
            dialog.count === 1
              ? "Bạn có muốn xóa 1 thiếu nhi đã chọn khỏi danh sách?"
              : `Bạn có muốn xóa ${dialog.count} thiếu nhi đã chọn khỏi danh sách?`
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
              <span ref={deleteCancelContainer} className="contents">
                <ActionButton
                  action="cancel"
                  label="Hủy"
                  disabled={controller.remove.isPending}
                  onClick={close}
                />
              </span>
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
            {dialog.count === 1 && dialog.singleName ? (
              <>
                Xác nhận xóa thiếu nhi <strong>{dialog.singleName}</strong>. Dữ
                liệu đã xóa sẽ mất vĩnh viễn.
              </>
            ) : (
              <>
                Xác nhận xóa <strong>{dialog.count}</strong> thiếu nhi đã chọn.
                Dữ liệu đã xóa sẽ mất vĩnh viễn.
              </>
            )}
          </p>
          {controller.remove.isError && (
            <p
              role="alert"
              className="rounded-field bg-danger-surface p-3 text-sm text-danger"
            >
              {controller.remove.error instanceof ChildBulkDeleteError
                ? controller.remove.error.message
                : "Không thể xóa thiếu nhi. Vui lòng thử lại."}
            </p>
          )}
        </FormDialog>
      )}
      {dialog?.kind === "import" && (
        <ChildImportDialog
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
