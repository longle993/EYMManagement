import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { BirthDateFilters } from "@/components/tables/BirthDateFilters";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Checkbox } from "@/components/ui/checkbox";
import { useAccessState } from "@/features/access";
import { formatDisplayDate } from "@/lib/date-only";
import { CatechistEditorDialog } from "./CatechistEditorDialog";
import { CatechistImportDialog } from "./CatechistImportDialog";
import { CatechistRuleError } from "./catechistsDemoService";
import {
  catechistSortColumns,
  catechistSortKey,
  catechistSortKeys,
  type Catechist,
} from "./catechistsTypes";
import { useCatechistsController } from "./useCatechistsController";

type CatechistDialog =
  | { kind: "editor"; catechist?: Catechist }
  | { kind: "delete"; catechist: Catechist }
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

export function CatechistsWorkspace() {
  const access = useAccessState();
  const canCreate = access.permissions.has("CATECHIST:CREATE");
  const canUpdate = access.permissions.has("CATECHIST:UPDATE");
  const canDelete = access.permissions.has("CATECHIST:DELETE");
  const canImport = access.permissions.has("CATECHIST:IMPORT");
  const canExport = access.permissions.has("CATECHIST:EXPORT");
  const controller = useCatechistsController();
  const { query, list, selection, selectedCatechists, pages, changeQuery } =
    controller;
  const [dialog, setDialog] = useState<CatechistDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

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

  const columns: ColumnDef<Catechist>[] = [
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
  ];

  function openSelected(kind: "editor" | "delete") {
    if (selectedCatechists.length !== 1) return;
    const [catechist] = selectedCatechists;
    open({ kind, catechist });
  }

  async function confirmDelete(catechist: Catechist) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(catechist.id);
      close();
      toast.success("Xóa giáo lý viên thành công.");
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
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
              Dữ liệu mẫu
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            {canCreate ? (
              <TableActions
                compact
                count={selectedCatechists.length}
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
                          `Mô phỏng xuất Excel cho ${list.data?.totalCount ?? 0} giáo lý viên.`,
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
                    disabled={selectedCatechists.length !== 1}
                    onClick={() => openSelected("editor")}
                  />
                )}
                {canDelete && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedCatechists.length !== 1}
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
                        `Mô phỏng xuất Excel cho ${list.data?.totalCount ?? 0} giáo lý viên.`,
                      )
                    }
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
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Xóa giáo lý viên?"
          text={
            <>
              Bạn có muốn xóa <strong>{fullName(dialog.catechist)}</strong> khỏi
              danh sách?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={controller.remove.isPending}
          error={
            controller.remove.error instanceof CatechistRuleError
              ? controller.remove.error.message
              : controller.remove.isError
                ? "Không thể xóa giáo lý viên. Vui lòng thử lại."
                : undefined
          }
          onCancel={close}
          onConfirm={() => {
            void confirmDelete(dialog.catechist);
          }}
          restoreFocus={restoreFocus}
        />
      )}
      {dialog?.kind === "import" && (
        <CatechistImportDialog
          open={!closing}
          onExited={finishClose}
          close={close}
          restoreFocus={restoreFocus}
          apply={async (preview) => {
            const { added } = await controller.applyImport.mutateAsync(preview);
            close();
            toast.success(`Nhập thành công ${added} giáo lý viên.`);
          }}
        />
      )}
    </div>
  );
}
