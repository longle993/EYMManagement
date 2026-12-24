import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { actionPresets, type Action } from "@/components/buttons/actionPresets";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { AsyncState } from "@/components/feedback/AsyncState";
import { RouteFeedback } from "@/components/feedback/RouteFeedback";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { WidgetFrame } from "@/components/widgets/WidgetFrame";
import { WidgetGrid } from "@/components/widgets/WidgetGrid";

const exampleRows = [
  { id: "a", name: "Nguyễn Hồng An", division: "Thiếu nhi" },
  { id: "b", name: "Trần Gia Bảo", division: "Ấu nhi" },
];
const exampleColumns: ColumnDef<(typeof exampleRows)[number]>[] = [
  {
    id: "selection",
    enableHiding: false,
    header: "Chọn",
    cell: ({ row }) => (
      <input
        type="checkbox"
        aria-label={`Chọn ${row.original.name}`}
        checked={row.getIsSelected()}
        onChange={row.getToggleSelectedHandler()}
        className="size-4 accent-primary"
      />
    ),
  },
  { accessorKey: "name", header: "Họ và tên", enableHiding: false },
  { accessorKey: "division", header: "Ngành" },
];

const presetGroups = [
  { label: "Quản lý bản ghi", actions: ["create", "edit", "view", "delete"] },
  { label: "Lưu biểu mẫu", actions: ["save", "cancel"] },
  { label: "Cập nhật bản ghi", actions: ["update", "back"] },
  {
    label: "Tra cứu và trao đổi dữ liệu",
    actions: ["search", "refresh", "import", "export"],
  },
] satisfies { label: string; actions: Action[] }[];

function showAction(action: Action) {
  toast.info(actionPresets[action].label);
}

function Example({ name, children }: { name: string; children: ReactNode }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="panel space-y-3 p-4">
      <h2 id={heading}>{name}</h2>
      {children}
    </section>
  );
}

export function DesignSystemPage() {
  const formId = useId();
  const [dialog, setDialog] = useState<"form" | "confirmation" | null>(null);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [widget, setWidget] = useState(true);
  const trigger = useRef<HTMLElement | null>(null);
  function showDialog(kind: "form" | "confirmation") {
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setDialog(kind);
  }
  const restore = () => trigger.current?.focus();
  const close = () => setDialog(null);

  return (
    <div className="space-y-4">
      <h1>Hệ thống thiết kế</h1>
      <Example name="Biến thể nút">
        <div className="flex flex-wrap gap-2">
          {buttonVariants.map((variant) => (
            <Button
              key={variant}
              variant={variant}
              onClick={() => toast.success(variant)}
            >
              {variant}
            </Button>
          ))}
        </div>
      </Example>
      <Example name="Hành động mẫu">
        <div className="grid gap-3 sm:grid-cols-2">
          {presetGroups.map(({ label, actions }) => (
            <div
              key={label}
              role="group"
              aria-label={label}
              className="rounded-field border border-border p-3"
            >
              <h3 className="text-sm">{label}</h3>
              <div className="mt-1 flex flex-wrap gap-2">
                {actions.map((action) => (
                  <ActionButton
                    key={action}
                    action={action}
                    variant={action === "delete" ? "outline" : undefined}
                    onClick={() => showAction(action)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Example>
      <Example name="Cách hiển thị">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => toast.info("Chỉ chữ")}>Chỉ chữ</Button>
          <Button
            variant="secondary"
            onClick={() => toast.info("Biểu tượng và chữ")}
          >
            <Eye aria-hidden className="size-4" />
            Biểu tượng và chữ
          </Button>
          <Tooltip label="Chỉ biểu tượng">
            <Button
              variant="outline"
              size="icon"
              aria-label="Chỉ biểu tượng"
              onClick={() => toast.info("Chỉ biểu tượng")}
            >
              <Eye aria-hidden className="size-4" />
            </Button>
          </Tooltip>
          <Button disabled>Vô hiệu hóa</Button>
          <Button loading>Đang xử lý</Button>
        </div>
      </Example>
      <Example name="Bảng dữ liệu">
        <TableFilters
          label="Tìm kiếm mẫu"
          search={search}
          onSearch={(value) => {
            setSearch(value);
            setSelection({});
          }}
        />
        <TableActions
          count={Object.values(selection).filter(Boolean).length}
          bulkDelete
          onCreate={() => showDialog("form")}
          onEdit={() => showDialog("form")}
          onDelete={() => showDialog("confirmation")}
          onImport={() => showAction("import")}
          onExport={() => showAction("export")}
        />
        <DataTable
          label="Danh sách mẫu"
          data={exampleRows.filter((row) =>
            row.name.toLowerCase().includes(search.toLowerCase()),
          )}
          columns={exampleColumns}
          rowId={(row) => row.id}
          optionalColumns={{ division: "Ngành" }}
          selection={{ value: selection, onChange: setSelection }}
        />
      </Example>
      <Example name="Phản hồi định tuyến">
        <div className="grid gap-3 lg:grid-cols-3">
          {([403, 404, 500] as const).map((status) => (
            <RouteFeedback key={status} status={status} embedded />
          ))}
        </div>
      </Example>
      <Example name="Hộp thoại">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => showDialog("form")}>Mở biểu mẫu</Button>
          <Button variant="outline" onClick={() => showDialog("confirmation")}>
            Mở xác nhận
          </Button>
        </div>
      </Example>
      <Example name="Phản hồi">
        <AsyncState state="loading" />
        <AsyncState state="empty" />
        <AsyncState state="error" retry={() => toast.info("Đang thử lại")} />
      </Example>
      <Example name="Tiện ích">
        <WidgetGrid>
          {widget ? (
            <WidgetFrame name="Tiện ích mẫu" hide={() => setWidget(false)}>
              <p className="text-sm text-muted">
                Nội dung trong khung tiện ích.
              </p>
            </WidgetFrame>
          ) : (
            <Button variant="outline" onClick={() => setWidget(true)}>
              Hiện tiện ích mẫu
            </Button>
          )}
        </WidgetGrid>
      </Example>
      {dialog === "form" && (
        <FormDialog
          id={formId}
          title="Biểu mẫu mẫu"
          description="Nhập thông tin để xem hành vi lưu."
          close={close}
          restoreFocus={restore}
          onSubmit={(event) => {
            event.preventDefault();
            close();
            toast.success("Lưu thành công.");
          }}
          footer={
            <>
              <ActionButton action="cancel" onClick={close} />
              <ActionButton action="save" type="submit" />
            </>
          }
        >
          <FormField id={`${formId}-name`} label="Họ và tên">
            <Input id={`${formId}-name`} />
          </FormField>
        </FormDialog>
      )}
      {dialog === "confirmation" && (
        <ConfirmationDialog
          title="Xác nhận thao tác"
          text="Bạn có muốn tiếp tục?"
          safeLabel="Hủy"
          actionLabel="Xác nhận"
          onCancel={close}
          restoreFocus={restore}
          onConfirm={() => {
            close();
            toast.success("Đã xác nhận.");
          }}
        />
      )}
    </div>
  );
}
