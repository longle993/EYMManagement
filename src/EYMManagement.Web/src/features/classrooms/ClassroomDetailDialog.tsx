import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router-dom";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAccessState } from "@/features/access";
import { ChildEnrollmentsPanel } from "@/features/child-enrollments";
import type {
  ClassroomId,
  ClassroomRow,
  LiveClassroomRecord,
} from "./classroomsTypes";

export function ClassroomDetailDialog({
  classroom,
  loadDetail,
  resolveYearName,
  resolveDivisionName,
  onEnrollmentMutated,
  open = true,
  onExited,
  close,
  restoreFocus,
}: {
  classroom: ClassroomRow;
  loadDetail?: (
    id: ClassroomId,
    signal?: AbortSignal,
  ) => Promise<LiveClassroomRecord>;
  resolveYearName: (academicYearId: string, fallback: string) => string;
  resolveDivisionName: (divisionId: string, fallback: string) => string;
  onEnrollmentMutated?: () => void;
  open?: boolean;
  onExited?: () => void;
  close: () => void;
  restoreFocus: () => void;
}) {
  const id = useId();
  const access = useAccessState();
  const canViewAssignments = access.permissions.has("CATECHIST_ASSIGNMENT:VIEW");

  const detailQuery = useQuery({
    queryKey: ["classrooms", "detail", access.generation, classroom.id],
    queryFn: ({ signal }) => loadDetail!(classroom.id, signal),
    enabled: open && Boolean(loadDetail),
    retry: false,
  });

  const detail = loadDetail ? detailQuery.data : classroom;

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
              {detail ? `${detail.classCode} — ${detail.name}` : classroom.name}
            </Dialog.Title>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Thông tin chi tiết lớp học và danh sách thiếu nhi ghi danh.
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
              message="Không thể tải thông tin lớp học."
              retry={() => {
                void detailQuery.refetch();
              }}
            />
          ) : (
            detail && (
              <>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-muted">Mã lớp</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {detail.classCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Tên lớp</dt>
                    <dd className="mt-0.5 font-medium">{detail.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Năm học</dt>
                    <dd className="mt-0.5 font-medium">
                      {resolveYearName(
                        detail.academicYearId,
                        classroom.academicYearName,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Ngành</dt>
                    <dd className="mt-0.5 font-medium">
                      {resolveDivisionName(
                        "divisionId" in detail && detail.divisionId
                          ? detail.divisionId
                          : classroom.divisionId ?? "",
                        classroom.division,
                      )}
                    </dd>
                  </div>
                </dl>

                {canViewAssignments && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      to={`/catechist-assignments?classroomId=${encodeURIComponent(detail.id)}`}
                      onClick={close}
                      className="inline-flex min-h-9 items-center rounded-field border border-border bg-surface px-3 text-sm font-medium text-primary hover:bg-accent"
                    >
                      Phân công giáo lý viên
                    </Link>
                  </div>
                )}

                <ChildEnrollmentsPanel
                  context={{
                    kind: "classroom",
                    classroomId: detail.id,
                    academicYearId: detail.academicYearId,
                  }}
                  onMutated={onEnrollmentMutated}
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
