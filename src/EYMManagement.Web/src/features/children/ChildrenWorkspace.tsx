import type { ColumnDef } from "@tanstack/react-table";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { DataTable, TableActions } from "@/components/tables/DataTable";

import { TableFilters } from "@/components/tables/TableFilters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChildEditorDialog } from "./ChildEditorDialog";
import { ChildImportDialog } from "./ChildImportDialog";
import {
  divisions,
  pageSizes,
  type Child,
  type ChildSort,
  type PageSize,
} from "./childrenTypes";
import { useChildrenController } from "./useChildrenController";

type ChildDialog =
  | { kind: "editor"; child?: Child }
  | { kind: "delete"; child: Child }
  | { kind: "import" };

function displayDate(date: string) {
  return date.split("-").reverse().join("/");
}

export function ChildrenWorkspace() {
  const controller = useChildrenController();
  const { query, list, selection, selectedChildren, pages, changeQuery } =
    controller;
  const [dialog, setDialog] = useState<ChildDialog | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const deleting = useRef(false);

  function open(next: ChildDialog) {
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    controller.remove.reset();
    setDialog(next);
  }

  function close() {
    setDialog(null);
  }
  function restoreFocus() {
    const previous = trigger.current;
    if (previous?.isConnected && !previous.matches(":disabled"))
      previous.focus();
    else title.current?.focus();
  }

  const columns: ColumnDef<Child>[] = [
    {
      id: "selection",
      enableHiding: false,
      header: ({ table }) => (
        <input
          type="checkbox"
          aria-label="Chọn tất cả trên trang"
          className="size-4 accent-primary"
          checked={table.getIsAllRowsSelected()}
          onChange={table.getToggleAllRowsSelectedHandler()}
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label={`Chọn ${row.original.name}`}
          className="size-4 accent-primary"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
        />
      ),
    },
    {
      accessorKey: "name",
      header: "Họ và tên",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.name}</span>
      ),
    },
    {
      accessorKey: "birthDate",
      header: "Ngày sinh",
      cell: ({ row }) => displayDate(row.original.birthDate),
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
    { accessorKey: "classroom", header: "Lớp" },
    {
      id: "actions",
      header: "Thao tác",
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex gap-1">
          <ActionButton
            action="edit"
            display="responsive"
            onClick={() => open({ kind: "editor", child: row.original })}
          />
          <ActionButton
            action="delete"
            display="responsive"
            variant="ghost"
            onClick={() => open({ kind: "delete", child: row.original })}
          />
        </div>
      ),
    },
  ];

  function openSelected(kind: "editor" | "delete") {
    if (selectedChildren.length !== 1) return;
    const [child] = selectedChildren;
    open({ kind, child });
  }

  async function confirmDelete(child: Child) {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await controller.remove.mutateAsync(child.id);
      close();
      toast.success("Xóa thiếu nhi thành công.");
    } catch {
      // The confirmation remains open so the user can retry.
    } finally {
      deleting.current = false;
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 ref={title} tabIndex={-1}>
            Thiếu nhi
          </h1>
          <p className="mt-1 text-sm text-muted">
            Danh sách và thông tin thiếu nhi.
          </p>
        </div>
      </div>
      <section className="panel">
        <div className="space-y-4 border-b border-border p-4">
          <TableFilters
            label="Tìm kiếm thiếu nhi"
            search={controller.search}
            onSearch={controller.setSearch}
            filters={
              <>
                <label className="grid gap-1 text-sm font-medium">
                  Ngành
                  <select
                    className="field"
                    value={query.division ?? ""}
                    onChange={(event) =>
                      changeQuery({ division: event.target.value || null })
                    }
                  >
                    <option value="">Tất cả các ngành</option>
                    {divisions.map((division) => (
                      <option key={division}>{division}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Sắp xếp
                  <select
                    className="field"
                    value={query.sort}
                    onChange={(event) =>
                      changeQuery({ sort: event.target.value as ChildSort })
                    }
                  >
                    <option value="name-asc">Tên A–Z</option>
                    <option value="name-desc">Tên Z–A</option>
                  </select>
                </label>
              </>
            }
            advanced={
              <>
                <label className="grid gap-1 text-sm font-medium">
                  Sinh từ ngày
                  <Input
                    type="date"
                    value={query.bornFrom ?? ""}
                    onChange={(event) =>
                      changeQuery({ bornFrom: event.target.value || null })
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Sinh đến ngày
                  <Input
                    type="date"
                    value={query.bornTo ?? ""}
                    onChange={(event) =>
                      changeQuery({ bornTo: event.target.value || null })
                    }
                  />
                </label>
              </>
            }
          />
          <TableActions
            count={selectedChildren.length}
            bulkDelete={false}
            onCreate={() => open({ kind: "editor" })}
            onEdit={() => openSelected("editor")}
            onDelete={() => openSelected("delete")}
            onImport={() => open({ kind: "import" })}
            onExport={() =>
              toast.success(
                `Mô phỏng xuất Excel cho ${list.data?.totalCount ?? 0} thiếu nhi.`,
              )
            }
          />
        </div>
        {list.isPending && <AsyncState state="loading" />}
        {list.isError && (
          <AsyncState
            state="error"
            message="Không thể tải danh sách thiếu nhi."
            retry={() => {
              void list.refetch();
            }}
          />
        )}
        {list.isSuccess &&
          (list.data.items.length ? (
            <DataTable
              label="Danh sách thiếu nhi"
              data={list.data.items}
              columns={columns}
              rowId={(child) => child.id}
              optionalColumns={{
                birthDate: "Ngày sinh",
                division: "Ngành",
                classroom: "Lớp",
              }}
              selection={{
                value: selection,
                onChange: controller.setSelection,
              }}
              pinnedColumn="actions"
            />
          ) : (
            <AsyncState state="empty" />
          ))}
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border p-4">
          <p className="self-center text-sm text-muted">
            {list.data?.totalCount ?? 0} thiếu nhi
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-sm font-medium">
              Số dòng mỗi trang
              <select
                className="field"
                value={query.pageSize}
                onChange={(event) =>
                  changeQuery({
                    pageSize: Number(event.target.value) as PageSize,
                  })
                }
              >
                {pageSizes.map((size) => (
                  <option key={size}>{size}</option>
                ))}
              </select>
            </label>
            <Button
              variant="outline"
              disabled={query.page <= 1}
              onClick={() => changeQuery({ page: query.page - 1 })}
            >
              Trang trước
            </Button>
            <span className="self-center px-1 text-sm text-muted">
              Trang {query.page}/{pages}
            </span>
            <Button
              variant="outline"
              disabled={query.page >= pages}
              onClick={() => changeQuery({ page: query.page + 1 })}
            >
              Trang sau
            </Button>
          </div>
        </div>
      </section>
      {dialog?.kind === "editor" && (
        <ChildEditorDialog
          child={dialog.child}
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
        <ConfirmationDialog
          title="Xóa thiếu nhi?"
          text={
            <>
              Bạn có muốn xóa <strong>{dialog.child.name}</strong> khỏi danh
              sách?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={controller.remove.isPending}
          error={
            controller.remove.isError
              ? "Không thể xóa thiếu nhi. Vui lòng thử lại."
              : undefined
          }
          onCancel={close}
          onConfirm={() => {
            void confirmDelete(dialog.child);
          }}
          restoreFocus={restoreFocus}
        />
      )}
      {dialog?.kind === "import" && (
        <ChildImportDialog
          close={close}
          restoreFocus={restoreFocus}
          apply={async (preview) => {
            const { added } = await controller.applyImport.mutateAsync(preview);
            close();
            toast.success(`Nhập thành công ${added} thiếu nhi.`);
          }}
        />
      )}
    </div>
  );
}
