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
import { CatechistEditorDialog } from "./CatechistEditorDialog";
import { CatechistImportDialog } from "./CatechistImportDialog";
import { CatechistRuleError } from "./catechistsDemoService";
import { mapCatechistWorkbookError } from "./catechistsLiveService";
import {
  CatechistBulkDeleteError,
  catechistSortColumns,
  catechistSortKey,
  catechistSortKeys,
  type Catechist,
  type CatechistsLiveService,
  type SelectedCatechistIds,
} from "./catechistsTypes";
import { useCatechistsController } from "./useCatechistsController";

type CatechistDialog =
  | { kind: "editor"; catechist?: Catechist }
  | {
      kind: "delete";
      ids: SelectedCatechistIds;
      count: number;
      singleName?: string;
      listIdentity: string;
      sessionGeneration: number;
    }
  | { kind: "import" };

function fullName(catechist: Catechist) {
  return [
    catechist.saintName,
    catechist.surnameAndMiddleName,
    catechist.givenName,
  ]
    .filter(Boolean)
    .join(" ");
}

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

export function CatechistsWorkspace({
  service,
}: {
  service?: CatechistsLiveService;
} = {}) {
  const access = useAccessState();
  const canCreate = access.permissions.has("CATECHIST:CREATE");
  const canUpdate = access.permissions.has("CATECHIST:UPDATE");
  const canDelete = access.permissions.has("CATECHIST:DELETE");
  const canImport = access.permissions.has("CATECHIST:IMPORT");
  const canExport = access.permissions.has("CATECHIST:EXPORT");
  const controller = useCatechistsController(service);
  const {
    query,
    listIdentity,
    list,
    selection,
    selectedCatechists,
    pages,
    changeQuery,
  } = controller;
  const [dialog, setDialog] = useState<CatechistDialog | null>(null);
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

  function open(next: CatechistDialog) {
    if (next.kind === "editor" && next.catechist && !canUpdate) return;
    if (next.kind === "editor" && !next.catechist && !canCreate) return;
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

  const columns = useMemo<ColumnDef<Catechist>[]>(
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
            aria-label={`Chọn ${fullName(row.original)}`}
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
        accessorKey: "surnameAndMiddleName",
        header: "Họ và tên đệm",
        enableHiding: false,
      },
      {
        accessorKey: "givenName",
        header: "Tên",
        enableHiding: false,
        cell: ({ row }) => (
          <span className="font-medium">{row.original.givenName}</span>
        ),
      },
      {
        accessorKey: "dateOfBirth",
        header: "Ngày sinh",
        cell: ({ row }) => formatDisplayDate(row.original.dateOfBirth),
      },
    ],
    [],
  );

  function openEditSelected() {
    if (selectedCatechists.length !== 1) return;
    open({ kind: "editor", catechist: selectedCatechists[0] });
  }

  function openDeleteSelected() {
    if (selectedCatechists.length < 1) return;
    const ids = selectedCatechists.map((item) => item.id) as [
      string,
      ...string[],
    ];
    open({
      kind: "delete",
      ids,
      count: ids.length,
      singleName:
        selectedCatechists.length === 1
          ? fullName(selectedCatechists[0])
          : undefined,
      listIdentity,
      sessionGeneration: access.generation,
    });
  }

  async function confirmDelete(
    target: Extract<CatechistDialog, { kind: "delete" }>,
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
          ? "Xóa giáo lý viên thành công."
          : `Đã xóa ${target.count} giáo lý viên thành công.`,
      );
    } catch (error) {
      if (
        error instanceof CatechistBulkDeleteError &&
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
      await controller.exportWorkbook.mutateAsync();
      toast.success("Xuất tệp Excel giáo lý viên thành công.");
    } catch (error) {
      toast.error(mapCatechistWorkbookError(error));
    }
  }

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Quản lý" },
          { label: "Giáo lý viên" },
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
              Giáo lý viên
            </h1>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedCatechists.length}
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
                    disabled={selectedCatechists.length !== 1}
                    onClick={openEditSelected}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedCatechists.length < 1}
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
              label="Tìm kiếm giáo lý viên"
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
            label="Phân trang giáo lý viên"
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
              message="Không thể tải danh sách giáo lý viên."
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách giáo lý viên"
              data={list.data.items}
              columns={columns}
              rowId={(catechist) => catechist.id}
              fillHeight
              optionalColumns={{
                saintName: "Tên thánh",
                dateOfBirth: "Ngày sinh",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              rowClickSelection
              columnVisibility={{ value: visibility, onChange: setVisibility }}
              sort={{
                columns: Object.values(catechistSortColumns),
                column: catechistSortColumns[catechistSortKey(query.sort)],
                direction: query.sort.endsWith("-desc")
                  ? "descending"
                  : "ascending",
                onChange: (column) => {
                  const key = catechistSortKeys.find(
                    (item) => catechistSortColumns[item] === column,
                  );
                  if (key)
                    changeQuery({
                      sort: `${key}-${query.sort === `${key}-asc` ? "desc" : "asc"}`,
                    });
                },
                onHideActive: () => changeQuery({ sort: "given-name-asc" }),
              }}
            />
          ) : (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState state="empty" />
            </div>
          ))}
      </section>
      {dialog?.kind === "editor" && (
        <CatechistEditorDialog
          open={!closing}
          onExited={finishClose}
          catechist={dialog.catechist}
          close={close}
          restoreFocus={restoreFocus}
          save={async (draft) => {
            await controller.write.mutateAsync({
              id: dialog.catechist?.id,
              draft,
            });
            close();
            toast.success(
              dialog.catechist
                ? "Cập nhật giáo lý viên thành công."
                : "Thêm giáo lý viên thành công.",
            );
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <FormDialog
          open={!closing}
          onExited={finishClose}
          id="catechists-delete-confirm"
          title="Xóa giáo lý viên?"
          description={
            dialog.count === 1
              ? "Bạn có muốn xóa 1 giáo lý viên đã chọn khỏi danh sách?"
              : `Bạn có muốn xóa ${dialog.count} giáo lý viên đã chọn khỏi danh sách?`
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
            Xác nhận xóa <strong>{dialog.count}</strong> giáo lý viên đã chọn.
            Thao tác này không thể hoàn tác.
          </p>
          {controller.remove.isError && (
            <p
              role="alert"
              className="rounded-field bg-danger-surface p-3 text-sm text-danger"
            >
              {controller.remove.error instanceof CatechistBulkDeleteError
                ? controller.remove.error.message
                : controller.remove.error instanceof CatechistRuleError
                  ? controller.remove.error.message
                  : "Không thể xóa giáo lý viên. Vui lòng thử lại."}
            </p>
          )}
        </FormDialog>
      )}
      {dialog?.kind === "import" && (
        <CatechistImportDialog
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
