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
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import {
  TablePagination,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { Checkbox } from "@/components/ui/checkbox";
import { parseDisplayDate } from "@/lib/date-only";
import { SelectField } from "@/components/ui/select-field";
import { Tooltip } from "@/components/ui/tooltip";
import {
  GroupedCheckMatrix,
  type CheckMatrixGroup,
} from "@/components/forms/GroupedCheckMatrix";
import {
  BentoCard,
  BentoCardSkeleton,
  BentoGrid,
  RadialProgress,
} from "@/components/widgets/BentoDashboard";
import { WidgetFrame } from "@/components/widgets/WidgetFrame";
import { WidgetGrid } from "@/components/widgets/WidgetGrid";

const exampleRows = [
  { id: "a", name: "Nguyễn Hồng An", division: "Thiếu nhi" },
  { id: "b", name: "Trần Gia Bảo", division: "Ấu nhi" },
];
const exampleDivisions = ["Ấu nhi", "Thiếu nhi", "Nghĩa sĩ", "Hiệp sĩ"].map(
  (value) => ({ value, label: value }),
);
const exampleOrders = ["Tên A–Z", "Tên Z–A"].map((value) => ({
  value,
  label: value,
}));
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
  const [closing, setClosing] = useState(false);
  const [sampleDate, setSampleDate] = useState("05/02/2026");
  const [sampleChecked, setSampleChecked] = useState(false);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [widget, setWidget] = useState(true);
  const [sampleDivision, setSampleDivision] = useState<string | null>(null);
  const [samplePagedCount, setSamplePagedCount] = useState(2);
  const [samplePagedOption, setSamplePagedOption] = useState<string | null>(
    null,
  );
  const [sampleOrder, setSampleOrder] = useState("Tên A–Z");
  const [samplePage, setSamplePage] = useState(1);
  const [samplePageSize, setSamplePageSize] = useState<StandardPageSize>(25);
  const [sampleMatrix, setSampleMatrix] = useState<ReadonlySet<string>>(
    () => new Set(["CLASS:VIEW", "CHILD:VIEW"]),
  );
  const trigger = useRef<HTMLElement | null>(null);

  const sampleMatrixGroups: CheckMatrixGroup[] = [
    {
      id: "catalog",
      label: "Danh mục",
      rows: [
        {
          id: "CLASS",
          label: "Lớp học",
          items: [
            { key: "CLASS:VIEW", label: "Xem" },
            { key: "CLASS:CREATE", label: "Thêm" },
          ],
        },
      ],
    },
    {
      id: "management",
      label: "Quản lý",
      rows: [
        {
          id: "CHILD",
          label: "Thiếu nhi",
          items: [
            { key: "CHILD:VIEW", label: "Xem" },
            { key: "CHILD:UPDATE", label: "Cập nhật" },
          ],
        },
      ],
    },
  ];
  function showDialog(kind: "form" | "confirmation") {
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setClosing(false);
    setDialog(kind);
  }
  const restore = () => trigger.current?.focus();
  const close = () => setClosing(true);
  const finishClose = () => {
    if (closing) setDialog(null);
  };

  return (
    <div className="space-y-4 md:h-full md:overflow-y-auto md:pr-1">
      <h1>Hệ thống thiết kế</h1>
      <Example name="Đường dẫn">
        <Breadcrumb
          items={[
            { label: "Tổng quan", to: "/" },
            { label: "Quản lý" },
            { label: "Thiếu nhi" },
          ]}
        />
      </Example>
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
      <Example name="Danh sách lựa chọn">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={`${formId}-division`} label="Ngành mẫu">
            <SelectField
              id={`${formId}-division`}
              options={exampleDivisions}
              value={sampleDivision}
              onValueChange={setSampleDivision}
              placeholder="Chọn ngành"
              searchable
            />
          </FormField>
          <FormField id={`${formId}-order`} label="Thứ tự mẫu">
            <SelectField
              id={`${formId}-order`}
              options={exampleOrders}
              value={sampleOrder}
              onValueChange={setSampleOrder}
            />
          </FormField>
          <FormField id={`${formId}-compact-order`} label="Lựa chọn gọn">
            <SelectField
              id={`${formId}-compact-order`}
              size="sm"
              options={exampleOrders}
              value={sampleOrder}
              onValueChange={setSampleOrder}
            />
          </FormField>
          <FormField id={`${formId}-locked`} label="Ngành bị khóa">
            <SelectField
              id={`${formId}-locked`}
              options={exampleDivisions}
              value="Ấu nhi"
              onValueChange={setSampleDivision}
              disabled
            />
          </FormField>
          <FormField
            id={`${formId}-required`}
            label="Ngành bắt buộc"
            error={sampleDivision === null ? "Chọn ngành." : undefined}
          >
            <SelectField
              id={`${formId}-required`}
              options={exampleDivisions}
              value={sampleDivision}
              onValueChange={setSampleDivision}
              placeholder="Chọn ngành"
              aria-invalid={sampleDivision === null || undefined}
              aria-describedby={
                sampleDivision === null ? `${formId}-required-error` : undefined
              }
            />
          </FormField>
          <FormField
            id={`${formId}-paged-options`}
            label="Lựa chọn tải thêm"
          >
            <SelectField
              id={`${formId}-paged-options`}
              options={exampleDivisions.slice(0, samplePagedCount)}
              value={samplePagedOption}
              onValueChange={setSamplePagedOption}
              placeholder="Chọn ngành (tải theo trang)"
              onLoadMore={
                samplePagedCount < exampleDivisions.length
                  ? () =>
                      setSamplePagedCount((count) =>
                        Math.min(exampleDivisions.length, count + 2),
                      )
                  : undefined
              }
            />
          </FormField>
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
        <TablePagination
          label="Phân trang mẫu"
          page={samplePage}
          pages={4}
          pageSize={samplePageSize}
          totalCount={100}
          onPageChange={setSamplePage}
          onPageSizeChange={(size) => {
            setSamplePageSize(size);
            setSamplePage(1);
          }}
        />
      </Example>
      <Example name="Ngày tháng và ô chọn">
        <div className="max-w-xs">
          <FormField
            id={`${formId}-example-date`}
            label="Ngày mẫu"
            error={
              sampleDate && !parseDisplayDate(sampleDate)
                ? "Nhập ngày hợp lệ theo dd/MM/yyyy."
                : undefined
            }
          >
            <DateField
              id={`${formId}-example-date`}
              value={sampleDate}
              onChange={setSampleDate}
              aria-invalid={
                Boolean(sampleDate && !parseDisplayDate(sampleDate)) ||
                undefined
              }
            />
          </FormField>
        </div>
        <Checkbox
          aria-label="Chọn mục mẫu"
          checked={sampleChecked}
          onChange={(event) => setSampleChecked(event.currentTarget.checked)}
        />
        <Checkbox
          aria-label="Đã chọn một phần"
          mixed
          checked={false}
          readOnly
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
        <div className="max-h-40 overflow-auto">
          <AsyncState state="loading" presentation="blocking" />
        </div>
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
        <BentoGrid>
          <BentoCard title="Tỷ lệ hoàn thành" span="sm">
            <RadialProgress
              value={75}
              label="Tỷ lệ điểm danh"
              sublabel="75% đúng giờ"
            />
          </BentoCard>
          <BentoCardSkeleton variant="chart" span="lg" />
        </BentoGrid>
      </Example>
      <Example name="Ma trận phân quyền theo nhóm">
        <GroupedCheckMatrix
          groups={sampleMatrixGroups}
          selectedKeys={sampleMatrix}
          onToggleItem={(key, nextChecked) => {
            setSampleMatrix((prev) => {
              const next = new Set(prev);
              if (nextChecked) next.add(key);
              else next.delete(key);
              return next;
            });
          }}
          onToggleMany={(keys, nextChecked) => {
            setSampleMatrix((prev) => {
              const next = new Set(prev);
              for (const key of keys) {
                if (nextChecked) next.add(key);
                else next.delete(key);
              }
              return next;
            });
          }}
        />
      </Example>
      {dialog === "form" && (
        <FormDialog
          open={!closing}
          onExited={finishClose}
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
          open={!closing}
          onExited={finishClose}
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
