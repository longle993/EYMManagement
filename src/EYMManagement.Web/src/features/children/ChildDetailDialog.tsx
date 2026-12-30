import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useId } from "react";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAccessState } from "@/features/access";
import { ChildEnrollmentsPanel } from "@/features/child-enrollments";
import { formatDisplayDate } from "@/lib/date-only";
import type { ChildId, LiveChild } from "./childrenTypes";

export function ChildDetailDialog({
  child,
  loadDetail,
  open = true,
  onExited,
  close,
  restoreFocus,
}: {
  child: LiveChild;
  loadDetail?: (id: ChildId, signal?: AbortSignal) => Promise<LiveChild>;
  open?: boolean;
  onExited?: () => void;
  close: () => void;
  restoreFocus: () => void;
}) {
  const id = useId();
  const access = useAccessState();
  const detailQuery = useQuery({
    queryKey: ["children", "detail", access.generation, child.id],
    queryFn: ({ signal }) => loadDetail!(child.id, signal),
    enabled: open && Boolean(loadDetail),
    retry: false,
  });

  const detail = loadDetail ? detailQuery.data : child;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
    >
      <DialogContent
        width="lg"
        aria-describedby={`${id}-description`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
          onExited?.();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <Dialog.Title className="text-lg font-bold">
              {detail?.fullName ?? child.fullName}
            </Dialog.Title>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Thông tin chi tiết hồ sơ thiếu nhi và lịch sử ghi danh.
            </Dialog.Description>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            onClick={close}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {loadDetail && detailQuery.isPending ? (
            <AsyncState state="loading" />
          ) : loadDetail && detailQuery.isError ? (
            <AsyncState
              state="error"
              message="Không thể tải thông tin thiếu nhi."
              retry={() => {
                void detailQuery.refetch();
              }}
            />
          ) : (
            detail && (
              <>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-muted">
                      Tên thánh
                    </dt>
                    <dd className="mt-0.5 font-medium">
                      {detail.saintName || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">
                      Họ và tên
                    </dt>
                    <dd className="mt-0.5 font-medium">{detail.fullName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">
                      Ngày sinh
                    </dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {formatDisplayDate(detail.dateOfBirth)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">
                      SĐT phụ huynh
                    </dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {detail.parentPhone || "—"}
                    </dd>
                  </div>
                </dl>

                <ChildEnrollmentsPanel
                  context={{ kind: "child", childId: detail.id }}
                />
              </>
            )
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="outline" onClick={close}>
            Đóng
          </Button>
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}
