import { useQuery } from "@tanstack/react-query";
import { useId, useMemo } from "react";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import {
  useAccessSession,
  YEAR_SCOPE_MISMATCH_MESSAGE,
  type YearReadQueryScope,
  type YearScopeMarker,
} from "@/features/access";
import { createClassroomsLiveService } from "@/features/classrooms/classroomsLiveService";
import { formatDisplayDate } from "@/lib/date-only";
import type { AcademicYear } from "./academicYearsTypes";

export function AcademicYearDetailDialog({
  open,
  close,
  onExited,
  restoreFocus,
  record,
  pending,
  failed,
  retry,
  scope,
  showCount,
  pageMarker,
}: {
  open: boolean;
  close: () => void;
  onExited: () => void;
  restoreFocus: () => void;
  record?: AcademicYear;
  pending: boolean;
  failed: boolean;
  retry: () => void;
  scope: YearReadQueryScope;
  showCount: boolean;
  pageMarker?: YearScopeMarker;
}) {
  const id = useId();
  const session = useAccessSession();
  const service = useMemo(
    () => createClassroomsLiveService(session),
    [session],
  );
  const count = useQuery({
    queryKey: ["live", "academic-years", "classroom-counts", scope, record?.id],
    queryFn: ({ signal }) =>
      service.count!({ academicYearId: record!.id }, signal),
    enabled: open && Boolean(record) && showCount && !pending && !failed,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    retry: false,
    refetchOnReconnect: "always",
  });
  const marker = count.data?.scopeMarker;
  const validScope =
    marker !== undefined &&
    (marker === "all") === (scope.yearScopeMode === "all-years") &&
    marker === pageMarker;

  return (
    <FormDialog
      id={id}
      title="Chi tiết năm học"
      description="Thông tin năm học đã chọn."
      open={open}
      close={close}
      restoreFocus={restoreFocus}
      onExited={onExited}
      footer={null}
    >
      {pending ? (
        <AsyncState state="loading" />
      ) : failed || !record ? (
        <AsyncState
          state="error"
          message="Không thể tải thông tin năm học."
          retry={retry}
        />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt>Tên năm học</dt>
            <dd className="font-medium">{record.name}</dd>
            <dt>Ngày bắt đầu</dt>
            <dd>{formatDisplayDate(record.startDate)}</dd>
            <dt>Ngày kết thúc</dt>
            <dd>{formatDisplayDate(record.endDate)}</dd>
          </dl>
          {showCount &&
            (count.isFetching || count.isPending ? (
              <AsyncState state="loading" />
            ) : count.isError || !validScope ? (
              <AsyncState
                state="error"
                message={
                  count.isError
                    ? "Không thể tải số lớp học."
                    : YEAR_SCOPE_MISMATCH_MESSAGE
                }
                retry={() => void count.refetch()}
              />
            ) : (
              <p className="text-sm">
                Số lớp học <strong>{count.data.totalCount}</strong>
              </p>
            ))}
        </>
      )}
    </FormDialog>
  );
}
