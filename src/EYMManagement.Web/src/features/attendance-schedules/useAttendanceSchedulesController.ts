import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useAccessSession, useAccessState } from "@/features/access";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseAttendanceScheduleListQuery,
  serializeAttendanceScheduleListQuery,
} from "./attendanceScheduleListQuery";
import {
  attendanceScheduleListKey,
  attendanceSchedulesListKey,
  attendanceScheduleSummaryKey,
} from "./attendanceScheduleQueryKeys";
import { createAttendanceSchedulesLiveService } from "./attendanceSchedulesLiveService";
import type {
  AttendanceScheduleId,
  AttendanceScheduleLiveDraft,
  AttendanceScheduleLiveSummary,
} from "./attendanceScheduleTypes";

const attendanceScheduleDetailRootKey = [
  "attendance-schedules",
  "detail",
] as const;

export function useAttendanceSchedulesController() {
  const session = useAccessSession();
  const access = useAccessState();
  const canView = access.permissions.has("LESSON_SCHEDULE:VIEW");
  const service = useMemo(
    () => createAttendanceSchedulesLiveService(session),
    [session],
  );
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseAttendanceScheduleListQuery,
      serialize: serializeAttendanceScheduleListQuery,
    });

  const previousGenerationRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      previousGenerationRef.current !== null &&
      previousGenerationRef.current !== access.generation
    ) {
      setSelection({});
    }
    previousGenerationRef.current = access.generation;
  }, [access.generation, setSelection]);

  const list = useQuery({
    queryKey: [...attendanceSchedulesListKey(query), access.generation],
    queryFn: ({ signal }) => service.list(query, signal),
    enabled: canView,
    retry: false,
  });

  const clamp = useCallback(
    (page: number) => changeQuery({ page }, true),
    [changeQuery],
  );
  const pages = useClampListPage(
    query.page,
    query.pageSize,
    list.data?.totalCount,
    clamp,
  );
  const selectedSchedules = (list.data?.items ?? []).filter(
    (schedule) => selection[schedule.id],
  );

  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: attendanceScheduleListKey }),
      client.invalidateQueries({ queryKey: attendanceScheduleSummaryKey }),
      client.invalidateQueries({ queryKey: attendanceScheduleDetailRootKey }),
      client.invalidateQueries({ queryKey: ["qr-attendance"] }),
    ]);
  }, [client]);

  const write = useMutation({
    mutationFn: ({
      id,
      draft,
    }: {
      id?: AttendanceScheduleId;
      draft: AttendanceScheduleLiveDraft;
    }) => (id ? service.update(id, draft) : service.create(draft)),
    onSuccess: refresh,
  });

  const cancel = useMutation({
    mutationFn: (id: AttendanceScheduleId) => service.cancel(id),
    onSuccess: refresh,
  });

  const loadDetail = useCallback(
    (id: AttendanceScheduleId, signal?: AbortSignal) => service.get(id, signal),
    [service],
  );

  const detailQueryKey = useCallback(
    (id: AttendanceScheduleId) =>
      [...attendanceScheduleDetailRootKey, id, access.generation] as const,
    [access.generation],
  );

  const canModify = useCallback(
    (
      schedule: Pick<AttendanceScheduleLiveSummary, "status" | "firstLesson">,
      at?: Date,
    ) => service.canModify(schedule, at),
    [service],
  );

  const now = useCallback(() => service.now(), [service]);

  return {
    query,
    changeQuery,
    search,
    setSearch,
    list,
    pages,
    selection,
    setSelection,
    selectedSchedules,
    write,
    cancel,
    loadDetail,
    detailQueryKey,
    canModify,
    now,
  };
}
