import { useQuery } from "@tanstack/react-query";
import { useId, useMemo } from "react";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import {
  useAccessSession,
  YEAR_SCOPE_MISMATCH_MESSAGE,
  type YearReadQueryScope,
} from "@/features/access";
import { createClassroomsLiveService } from "@/features/classrooms/classroomsLiveService";
import type { Division } from "./divisionTypes";

export function DivisionDetailDialog({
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
}: {
  open: boolean;
  close: () => void;
  onExited: () => void;
  restoreFocus: () => void;
  record?: Division;
  pending: boolean;
  failed: boolean;
  retry: () => void;
  scope: YearReadQueryScope;
  showCount: boolean;
}) {
  const id = useId();
  const session = useAccessSession();
  const service = useMemo(
    () => createClassroomsLiveService(session),
    [session],
  );
  const count = useQuery({
    queryKey: ["live", "divisions", "classroom-counts", scope, record?.id],
    queryFn: ({ signal }) => service.count!({ divisionId: record!.id }, signal),
    enabled: open && Boolean(record) && showCount && !pending && !failed,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    retry: false,
    refetchOnReconnect: "always",
  });
  const marker = count.data?.scopeMarker;
  const validScope =
    marker !== undefined &&
    (marker === "all") === (scope.yearScopeMode === "all-years");

  return (
    <FormDialog
      id={id}
      title="Chi tiết ngành"
      description="Thông tin ngành đã chọn."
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
          message="Không thể tải thông tin ngành."
          retry={retry}
        />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt>Tên ngành</dt>
            <dd className="font-medium">{record.name}</dd>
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
