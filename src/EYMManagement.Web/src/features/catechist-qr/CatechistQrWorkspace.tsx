import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Check,
  Download,
  Eye,
  FileDown,
  LoaderCircle,
  Minus,
  QrCode,
  RefreshCw,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable } from "@/components/tables/DataTable";
import { TableFilters } from "@/components/tables/TableFilters";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/select-field";
import { Tooltip } from "@/components/ui/tooltip";
import { useAccessSession, useAccessState } from "@/features/access";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  catechistQrRosterKey,
  catechistQrRosterRootKey,
  createCatechistQrService,
  mapCatechistQrError,
  mapExportSkipReasonLabel,
  mapIssueReasonLabel,
  MAX_QR_BATCH_SIZE,
  parseCatechistQrListQuery,
  serializeCatechistQrListQuery,
  triggerBlobDownload,
  type CatechistQrRosterItem,
  type CatechistQrService,
  type CatechistQrStatusFilter,
} from "./catechistQrService";

const statusOptions: readonly {
  value: CatechistQrStatusFilter;
  label: string;
}[] = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "issued", label: "Đã cấp mã QR" },
  { value: "unissued", label: "Chưa cấp mã QR" },
];

type ActiveDialog =
  | { kind: "view"; item: CatechistQrRosterItem }
  | {
      kind: "reissue";
      item: CatechistQrRosterItem;
      sessionGeneration: number;
    };

interface ActionReportItem {
  readonly catechistId: string;
  readonly displayName: string;
  readonly statusLabel: string;
  readonly reasonLabel: string;
  readonly tone: "success" | "warning" | "danger";
}

interface ActionReport {
  readonly title: string;
  readonly summary: string;
  readonly tone: "success" | "warning" | "danger";
  readonly items: readonly ActionReportItem[];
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

function ViewQrDialog({
  open,
  item,
  service,
  canView,
  canExport,
  sessionGeneration,
  onClose,
  onExited,
  restoreFocus,
  onExportPng,
  exporting,
}: {
  open: boolean;
  item: CatechistQrRosterItem;
  service: CatechistQrService;
  canView: boolean;
  canExport: boolean;
  sessionGeneration: number;
  onClose: () => void;
  onExited: () => void;
  restoreFocus: () => void;
  onExportPng: (item: CatechistQrRosterItem) => void;
  exporting: boolean;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const activeUrlRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const revokeActiveUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    setImageUrl(null);
  }, []);

  useEffect(() => {
    if (!open || !canView) {
      revokeActiveUrl();
      return;
    }

    const controller = new AbortController();
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setErrorMessage(null);

    void service
      .getCatechistImage(item.catechistId, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted || requestIdRef.current !== requestId) {
          return;
        }
        const nextUrl = URL.createObjectURL(blob);
        if (activeUrlRef.current) {
          URL.revokeObjectURL(activeUrlRef.current);
        }
        activeUrlRef.current = nextUrl;
        setImageUrl(nextUrl);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || requestIdRef.current !== requestId) {
          return;
        }
        revokeActiveUrl();
        setErrorMessage(
          mapCatechistQrError(
            error,
            "Không thể tải hình ảnh mã QR. Vui lòng thử lại.",
          ),
        );
        setLoading(false);
      });

    return () => {
      controller.abort();
      revokeActiveUrl();
    };
  }, [
    open,
    canView,
    item.catechistId,
    service,
    sessionGeneration,
    reloadNonce,
    revokeActiveUrl,
  ]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        width="sm"
        inert={!open}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
          if (!open) onExited();
        }}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          onClose();
        }}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <Dialog.Title className="text-xl font-semibold">
              Mã QR giáo lý viên
            </Dialog.Title>
            <Dialog.Description className="mt-1 truncate text-sm text-muted">
              {item.displayName}
            </Dialog.Description>
          </div>
          <Tooltip label="Đóng">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Đóng"
              onClick={onClose}
            >
              <X aria-hidden className="size-5" />
            </Button>
          </Tooltip>
        </header>
        <div className="flex min-h-64 flex-col items-center justify-center gap-4 px-5 py-6">
          {loading ? (
            <div
              role="status"
              className="flex flex-col items-center gap-2 text-sm text-muted"
            >
              <LoaderCircle aria-hidden className="size-6 animate-spin" />
              <span>Đang tải mã QR...</span>
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="w-full space-y-3 rounded-field bg-danger-surface p-4 text-center text-sm text-danger"
            >
              <p>{errorMessage}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReloadNonce((n) => n + 1)}
              >
                Thử lại
              </Button>
            </div>
          ) : imageUrl ? (
            <>
              <div className="rounded-card border border-border bg-white p-4 shadow-xs">
                <img
                  src={imageUrl}
                  alt={`Mã QR của ${item.displayName}`}
                  className="size-56 object-contain"
                />
              </div>
              <p className="text-center text-sm font-medium text-foreground">
                {item.displayName}
              </p>
            </>
          ) : null}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-border bg-surface px-5 py-3">
          {canExport && (
            <Button
              variant="outline"
              loading={exporting}
              onClick={() => onExportPng(item)}
            >
              <Download aria-hidden className="size-4" />
              Tải PNG
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Đóng
          </Button>
        </footer>
      </DialogContent>
    </Dialog.Root>
  );
}

export function CatechistQrWorkspace({
  service: injectedService,
}: {
  service?: CatechistQrService;
} = {}) {
  const session = useAccessSession();
  const access = useAccessState();
  const service = useMemo(
    () => injectedService ?? createCatechistQrService(session),
    [injectedService, session],
  );
  const queryClient = useQueryClient();
  const statusFilterId = useId();

  const canView = access.permissions.has("CATECHIST_QR:VIEW");
  const canIssue = access.permissions.has("CATECHIST_QR:ISSUE");
  const canExport = access.permissions.has("CATECHIST_QR:EXPORT");
  const canReissue = access.permissions.has("CATECHIST_QR:REISSUE");
  const hasAnyRowAction = canView || canIssue || canReissue || canExport;

  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseCatechistQrListQuery,
      serialize: serializeCatechistQrListQuery,
    });

  const rosterScope = useMemo(
    () => ({
      generation: access.generation,
      accessRevision: access.accessRevision,
    }),
    [access.generation, access.accessRevision],
  );

  const list = useQuery({
    queryKey: catechistQrRosterKey(query, rosterScope),
    queryFn: ({ signal }) => service.listRoster(query, signal),
    enabled: access.status === "verified",
  });

  const clampPage = useCallback(
    (page: number) => changeQuery({ page }, true),
    [changeQuery],
  );
  const pages = useClampListPage(
    query.page,
    query.pageSize,
    list.data?.totalCount,
    clampPage,
  );

  const selectedItems = useMemo(
    () =>
      (list.data?.items ?? []).filter((item) => selection[item.catechistId]),
    [list.data?.items, selection],
  );

  const singleSelected = selectedItems.length === 1 ? selectedItems[0] : null;

  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const [closing, setClosing] = useState(false);
  const [report, setReport] = useState<ActionReport | null>(null);
  const [reissueError, setReissueError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setDialog(null);
    setClosing(false);
    setReport(null);
    setReissueError(null);
  }, [access.generation]);

  useEffect(() => {
    if (dialog?.kind === "view" && !canView) {
      setDialog(null);
      setClosing(false);
    }
    if (dialog?.kind === "reissue" && !canReissue) {
      setDialog(null);
      setClosing(false);
      setReissueError(null);
    }
  }, [dialog, canView, canReissue]);

  const refreshRoster = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: catechistQrRosterRootKey });
  }, [queryClient]);

  const openDialog = useCallback((next: ActiveDialog) => {
    triggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setReissueError(null);
    setClosing(false);
    setDialog(next);
  }, []);

  const closeDialog = useCallback(() => {
    setClosing(true);
  }, []);

  const finishClose = useCallback(() => {
    if (closing) {
      setDialog(null);
      setReissueError(null);
    }
  }, [closing]);

  const restoreFocus = useCallback(() => {
    const previous = triggerRef.current;
    if (previous?.isConnected && !previous.matches(":disabled")) {
      previous.focus();
    } else {
      titleRef.current?.focus();
    }
  }, []);

  const issueMutation = useMutation({
    retry: false,
    mutationFn: (items: readonly CatechistQrRosterItem[]) =>
      service.issue(items.map((item) => item.catechistId)),
    onSettled: async () => {
      await refreshRoster();
    },
  });

  const reissueMutation = useMutation({
    retry: false,
    mutationFn: (catechistId: string) => service.reissue(catechistId),
    onSettled: async () => {
      await refreshRoster();
    },
  });

  const exportSingleMutation = useMutation({
    retry: false,
    mutationFn: (catechistId: string) => service.exportSinglePng(catechistId),
  });

  const exportGroupMutation = useMutation({
    retry: false,
    mutationFn: (items: readonly CatechistQrRosterItem[]) =>
      service.exportGroupPdf(items.map((item) => item.catechistId)),
  });

  const isMutating = issueMutation.isPending || reissueMutation.isPending;
  const isExporting =
    exportSingleMutation.isPending || exportGroupMutation.isPending;

  const handleIssue = useCallback(
    async (items: readonly CatechistQrRosterItem[]) => {
      if (!canIssue || items.length === 0 || issueMutation.isPending) return;
      if (items.length > MAX_QR_BATCH_SIZE) {
        toast.error(
          `Chỉ có thể cấp mã tối đa ${MAX_QR_BATCH_SIZE} giáo lý viên mỗi lần.`,
        );
        return;
      }

      const nameById = new Map(
        items.map((item) => [item.catechistId, item.displayName]),
      );

      try {
        const response = await issueMutation.mutateAsync(items);
        let issuedCount = 0;
        let skippedCount = 0;
        let failedCount = 0;

        const reportItems: ActionReportItem[] = response.results.map(
          (entry) => {
            if (entry.outcome === "issued") issuedCount += 1;
            else if (entry.outcome === "skipped") skippedCount += 1;
            else failedCount += 1;

            return {
              catechistId: entry.catechistId,
              displayName:
                nameById.get(entry.catechistId) ??
                "Giáo lý viên không xác định",
              statusLabel:
                entry.outcome === "issued"
                  ? "Đã cấp"
                  : entry.outcome === "skipped"
                    ? "Bỏ qua"
                    : "Thất bại",
              reasonLabel: mapIssueReasonLabel(entry.reason),
              tone:
                entry.outcome === "issued"
                  ? "success"
                  : entry.outcome === "skipped"
                    ? "warning"
                    : "danger",
            };
          },
        );

        const summary = `Đã cấp ${issuedCount}, bỏ qua ${skippedCount}, thất bại ${failedCount}.`;
        if (failedCount > 0) {
          toast.error(`Cấp mã QR hoàn tất: ${summary}`);
        } else if (skippedCount > 0) {
          toast.info(`Cấp mã QR hoàn tất: ${summary}`);
        } else {
          toast.success(
            issuedCount === 1
              ? "Cấp mã QR thành công."
              : `Đã cấp mã QR cho ${issuedCount} giáo lý viên.`,
          );
        }

        if (items.length > 1 || skippedCount > 0 || failedCount > 0) {
          setReport({
            title: "Kết quả cấp mã QR",
            summary,
            tone:
              failedCount > 0
                ? "danger"
                : skippedCount > 0
                  ? "warning"
                  : "success",
            items: reportItems,
          });
        } else {
          setReport(null);
        }
        setSelection({});
      } catch (error) {
        toast.error(
          mapCatechistQrError(
            error,
            "Không thể cấp mã QR. Danh sách đang được tải lại để đối chiếu.",
          ),
        );
      }
    },
    [canIssue, issueMutation, setSelection],
  );

  const handleConfirmReissue = useCallback(
    async (target: Extract<ActiveDialog, { kind: "reissue" }>) => {
      if (
        !canReissue ||
        reissueMutation.isPending ||
        target.sessionGeneration !== access.generation
      ) {
        return;
      }
      setReissueError(null);
      try {
        await reissueMutation.mutateAsync(target.item.catechistId);
        closeDialog();
        setReport(null);
        toast.success(`Đã cấp lại mã QR cho ${target.item.displayName}.`);
      } catch (error) {
        setReissueError(
          mapCatechistQrError(
            error,
            "Không thể cấp lại mã QR. Vui lòng thử lại.",
          ),
        );
      }
    },
    [canReissue, reissueMutation, access.generation, closeDialog],
  );

  const handleExportSinglePng = useCallback(
    async (item: CatechistQrRosterItem) => {
      if (!canExport || !item.issued || exportSingleMutation.isPending) return;
      try {
        const result = await exportSingleMutation.mutateAsync(item.catechistId);
        triggerBlobDownload(result.blob, result.filename);
        toast.success(`Đã tải mã QR PNG của ${item.displayName}.`);
      } catch (error) {
        toast.error(
          mapCatechistQrError(
            error,
            "Không thể xuất mã QR PNG. Vui lòng thử lại.",
          ),
        );
      }
    },
    [canExport, exportSingleMutation],
  );

  const handleExportGroupPdf = useCallback(
    async (items: readonly CatechistQrRosterItem[]) => {
      if (!canExport || items.length === 0 || exportGroupMutation.isPending) {
        return;
      }
      if (items.length > MAX_QR_BATCH_SIZE) {
        toast.error(
          `Chỉ có thể xuất tối đa ${MAX_QR_BATCH_SIZE} giáo lý viên trong một tệp PDF.`,
        );
        return;
      }

      const nameById = new Map(
        items.map((item) => [item.catechistId, item.displayName]),
      );

      try {
        const result = await exportGroupMutation.mutateAsync(items);
        const skippedItems: ActionReportItem[] = result.skipped.map((skip) => ({
          catechistId: skip.catechistId,
          displayName:
            skip.displayName ??
            nameById.get(skip.catechistId) ??
            "Giáo lý viên không xác định",
          statusLabel: "Bỏ qua",
          reasonLabel: mapExportSkipReasonLabel(skip.reason),
          tone: "warning",
        }));

        if (result.pdfBlob) {
          triggerBlobDownload(result.pdfBlob, result.filename);
          const exportedCount = Math.max(
            0,
            items.length - result.skipped.length,
          );
          if (skippedItems.length === 0) {
            setReport(null);
            toast.success(
              `Đã xuất tệp PDF mã QR cho ${exportedCount} giáo lý viên.`,
            );
          } else {
            const summary = `Đã xuất ${exportedCount} mã QR vào tệp PDF và bỏ qua ${skippedItems.length} người.`;
            toast.info(summary);
            setReport({
              title: "Danh sách bỏ qua khi xuất PDF",
              summary,
              tone: "warning",
              items: skippedItems,
            });
          }
        } else {
          const summary =
            "Không tạo tệp PDF vì tất cả giáo lý viên đã chọn đều chưa có mã QR hoặc không hợp lệ.";
          toast.warning(summary);
          setReport({
            title: "Không thể xuất tệp PDF",
            summary,
            tone: "warning",
            items: skippedItems,
          });
        }
      } catch (error) {
        toast.error(
          mapCatechistQrError(
            error,
            "Không thể xuất tệp PDF mã QR. Vui lòng thử lại.",
          ),
        );
      }
    },
    [canExport, exportGroupMutation],
  );

  const columns = useMemo<ColumnDef<CatechistQrRosterItem>[]>(() => {
    const base: ColumnDef<CatechistQrRosterItem>[] = [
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
            aria-label={`Chọn ${row.original.displayName}`}
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
          />
        ),
      },
      {
        accessorKey: "displayName",
        header: "Giáo lý viên",
        enableHiding: false,
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {row.original.displayName}
          </span>
        ),
      },
      {
        accessorKey: "issued",
        header: "Trạng thái mã QR",
        enableHiding: false,
        cell: ({ row }) =>
          row.original.issued ? (
            <span className="inline-flex items-center rounded-full bg-success-surface px-2.5 py-0.5 text-xs font-medium text-success">
              Đã cấp mã
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted">
              Chưa cấp mã
            </span>
          ),
      },
    ];

    if (hasAnyRowAction) {
      base.push({
        id: "actions",
        header: "Thao tác",
        enableHiding: false,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-1">
              {canView && item.issued && (
                <Tooltip label="Xem mã QR">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Xem mã QR của ${item.displayName}`}
                    onClick={() => openDialog({ kind: "view", item })}
                  >
                    <Eye aria-hidden className="size-4" />
                  </Button>
                </Tooltip>
              )}
              {canIssue && !item.issued && (
                <Tooltip label="Cấp mã QR">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Cấp mã QR cho ${item.displayName}`}
                    disabled={isMutating}
                    onClick={() => {
                      void handleIssue([item]);
                    }}
                  >
                    <QrCode aria-hidden className="size-4" />
                  </Button>
                </Tooltip>
              )}
              {canReissue && item.issued && (
                <Tooltip label="Cấp lại mã QR">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Cấp lại mã QR cho ${item.displayName}`}
                    disabled={isMutating}
                    onClick={() =>
                      openDialog({
                        kind: "reissue",
                        item,
                        sessionGeneration: access.generation,
                      })
                    }
                  >
                    <RefreshCw aria-hidden className="size-4" />
                  </Button>
                </Tooltip>
              )}
              {canExport && item.issued && (
                <Tooltip label="Tải PNG">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Tải PNG mã QR của ${item.displayName}`}
                    disabled={isExporting}
                    onClick={() => {
                      void handleExportSinglePng(item);
                    }}
                  >
                    <Download aria-hidden className="size-4" />
                  </Button>
                </Tooltip>
              )}
            </div>
          );
        },
      });
    }

    return base;
  }, [
    hasAnyRowAction,
    canView,
    canIssue,
    canReissue,
    canExport,
    isMutating,
    isExporting,
    access.generation,
    openDialog,
    handleIssue,
    handleExportSinglePng,
  ]);

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Điểm danh" },
          { label: "Quản lý mã QR giáo lý viên" },
        ]}
      />
      <section className="panel md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="shrink-0 border-b border-border">
          <div className="flex items-center gap-2 px-4 pt-3">
            <h1
              ref={titleRef}
              tabIndex={-1}
              className="text-xl font-bold sm:text-2xl"
            >
              Quản lý mã QR giáo lý viên
            </h1>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-2 pb-2 lg:flex-nowrap">
            <div
              role="toolbar"
              aria-label="Thao tác danh sách"
              className="flex flex-wrap items-center gap-1"
              data-compact
            >
              {canIssue && (
                <Button
                  variant="primary"
                  loading={issueMutation.isPending}
                  disabled={
                    selectedItems.length < 1 ||
                    selectedItems.length > MAX_QR_BATCH_SIZE ||
                    reissueMutation.isPending
                  }
                  onClick={() => {
                    void handleIssue(selectedItems);
                  }}
                >
                  <QrCode aria-hidden className="size-4" />
                  Cấp mã QR
                </Button>
              )}
              {canView && (
                <Button
                  variant="outline"
                  disabled={!singleSelected || !singleSelected.issued}
                  onClick={() => {
                    if (singleSelected && singleSelected.issued) {
                      openDialog({ kind: "view", item: singleSelected });
                    }
                  }}
                >
                  <Eye aria-hidden className="size-4" />
                  Xem mã QR
                </Button>
              )}
              {canReissue && (
                <Button
                  variant="outline"
                  disabled={
                    !singleSelected || !singleSelected.issued || isMutating
                  }
                  onClick={() => {
                    if (singleSelected && singleSelected.issued) {
                      openDialog({
                        kind: "reissue",
                        item: singleSelected,
                        sessionGeneration: access.generation,
                      });
                    }
                  }}
                >
                  <RefreshCw aria-hidden className="size-4" />
                  Cấp lại mã QR
                </Button>
              )}
              {canExport && (
                <>
                  <Button
                    variant="outline"
                    loading={exportSingleMutation.isPending}
                    disabled={
                      !singleSelected ||
                      !singleSelected.issued ||
                      exportGroupMutation.isPending
                    }
                    onClick={() => {
                      if (singleSelected && singleSelected.issued) {
                        void handleExportSinglePng(singleSelected);
                      }
                    }}
                  >
                    <Download aria-hidden className="size-4" />
                    Xuất PNG
                  </Button>
                  <Button
                    variant="outline"
                    loading={exportGroupMutation.isPending}
                    disabled={
                      selectedItems.length < 1 ||
                      selectedItems.length > MAX_QR_BATCH_SIZE ||
                      exportSingleMutation.isPending
                    }
                    onClick={() => {
                      void handleExportGroupPdf(selectedItems);
                    }}
                  >
                    <FileDown aria-hidden className="size-4" />
                    Xuất PDF
                  </Button>
                </>
              )}
              {selectedItems.length > 0 && (
                <span className="ml-1 text-sm text-muted" role="status">
                  Đã chọn {selectedItems.length}
                </span>
              )}
            </div>
            <TableFilters
              compact
              label="Tìm kiếm giáo lý viên"
              search={search}
              onSearch={setSearch}
              filters={
                <div className="w-44 shrink-0">
                  <label htmlFor={statusFilterId} className="sr-only">
                    Lọc theo trạng thái mã QR
                  </label>
                  <SelectField
                    id={statusFilterId}
                    options={statusOptions}
                    value={query.status}
                    onValueChange={(status) => changeQuery({ status })}
                  />
                </div>
              }
            />
          </div>
          <TablePagination
            label="Phân trang mã QR giáo lý viên"
            page={query.page}
            pages={pages}
            pageSize={query.pageSize}
            totalCount={list.data?.totalCount}
            onPageChange={(page) => changeQuery({ page })}
            onPageSizeChange={(pageSize) => changeQuery({ pageSize })}
          />
        </div>

        {report && (
          <div
            role="status"
            aria-live="polite"
            className={
              report.tone === "danger"
                ? "shrink-0 border-b border-border bg-danger-surface px-4 py-3 text-sm text-danger"
                : report.tone === "warning"
                  ? "shrink-0 border-b border-border bg-warning-surface px-4 py-3 text-sm text-warning"
                  : "shrink-0 border-b border-border bg-success-surface px-4 py-3 text-sm text-success"
            }
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">{report.title}</p>
                <p>{report.summary}</p>
                {report.items.length > 0 && (
                  <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-xs">
                    {report.items.map((entry) => (
                      <li
                        key={`${entry.catechistId}-${entry.statusLabel}`}
                        className="flex flex-wrap items-center gap-x-2 gap-y-0.5"
                      >
                        <span className="font-medium">{entry.displayName}</span>
                        <span>—</span>
                        <span>
                          {entry.statusLabel} ({entry.reasonLabel})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Đóng thông báo kết quả"
                onClick={() => setReport(null)}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </div>
          </div>
        )}

        {list.isPending && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState state="loading" />
          </div>
        )}
        {list.isError && (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center md:overflow-auto">
            <AsyncState
              state="error"
              message={mapCatechistQrError(
                list.error,
                "Không thể tải danh sách mã QR giáo lý viên.",
              )}
              retry={() => {
                void list.refetch();
              }}
            />
          </div>
        )}
        {list.isSuccess &&
          (list.data.items.length > 0 ? (
            <DataTable
              label="Danh sách mã QR giáo lý viên"
              data={list.data.items}
              columns={columns}
              rowId={(item) => item.catechistId}
              fillHeight
              selection={{
                value: selection,
                onChange: setSelection,
              }}
              rowClickSelection
            />
          ) : (
            <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto">
              <AsyncState state="empty" />
            </div>
          ))}
      </section>

      {dialog?.kind === "view" && canView && (
        <ViewQrDialog
          open={!closing}
          item={dialog.item}
          service={service}
          canView={canView}
          canExport={canExport}
          sessionGeneration={access.generation}
          onClose={closeDialog}
          onExited={finishClose}
          restoreFocus={restoreFocus}
          onExportPng={(item) => {
            void handleExportSinglePng(item);
          }}
          exporting={exportSingleMutation.isPending}
        />
      )}

      {dialog?.kind === "reissue" && canReissue && (
        <ConfirmationDialog
          open={!closing}
          onExited={finishClose}
          title="Cấp lại mã QR?"
          text={
            <>
              Bạn có chắc chắn muốn cấp lại mã QR cho{" "}
              <strong className="font-semibold text-foreground">
                {dialog.item.displayName}
              </strong>
              ? Mã QR mới sẽ thay thế mã hiện tại và tất cả bản in hoặc ảnh mã
              QR đã tải trước đây sẽ ngừng hoạt động ngay lập tức.
            </>
          }
          safeLabel="Hủy"
          actionLabel="Cấp lại mã QR"
          destructive
          pending={reissueMutation.isPending}
          error={reissueError ?? undefined}
          onCancel={closeDialog}
          onConfirm={() => {
            void handleConfirmReissue(dialog);
          }}
          restoreFocus={restoreFocus}
        />
      )}
    </div>
  );
}
