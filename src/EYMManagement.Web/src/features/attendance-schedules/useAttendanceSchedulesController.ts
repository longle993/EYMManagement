import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useDemoAttendanceSchedules } from "@/context/DemoDataContext";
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
import type {
  AttendanceSchedule,
  AttendanceScheduleDraft,
  AttendanceScheduleId,
} from "./attendanceScheduleTypes";

export function useAttendanceSchedulesController() {
  const service = useDemoAttendanceSchedules();
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseAttendanceScheduleListQuery,
      serialize: serializeAttendanceScheduleListQuery,
    });

  const list = useQuery({
    queryKey: attendanceSchedulesListKey(query),
    queryFn: ({ signal }) => service.list(query, signal),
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

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: attendanceScheduleListKey }),
      client.invalidateQueries({ queryKey: attendanceScheduleSummaryKey }),
    ]);
  }

  const write = useMutation({
    mutationFn: ({
      id,
      draft,
    }: {
      id?: AttendanceScheduleId;
      draft: AttendanceScheduleDraft;
    }) => (id ? service.update(id, draft) : service.create(draft)),
    onSuccess: refresh,
  });

  const cancel = useMutation({
    mutationFn: (id: AttendanceScheduleId) => service.cancel(id),
    onSuccess: refresh,
  });

  const canModify = useCallback(
    (schedule: AttendanceSchedule, at?: Date) => service.canModify(schedule, at),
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
    canModify,
    now,
  };
}
