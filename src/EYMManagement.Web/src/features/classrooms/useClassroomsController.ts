import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import {
  useDemoAcademicYears,
  useDemoClassrooms,
  useDemoDivisions,
} from "@/context/DemoDataContext";
import {
  academicYearListKey,
  academicYearSummaryKey,
} from "@/features/academic-years/academicYearsQueryKeys";
import {
  divisionListKey,
  divisionSummaryKey,
} from "@/features/divisions/divisionQueryKeys";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseClassroomListQuery,
  serializeClassroomListQuery,
} from "./classroomsListQuery";
import {
  classroomListKey,
  classroomsListKey,
  classroomSummaryKey,
} from "./classroomsQueryKeys";
import type {
  ClassroomDraft,
  ClassroomId,
  FictionalClassroomPreview,
} from "./classroomsTypes";

export function useClassroomsController() {
  const service = useDemoClassrooms();
  const academicYearsService = useDemoAcademicYears();
  const divisionsService = useDemoDivisions();
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseClassroomListQuery,
      serialize: serializeClassroomListQuery,
    });

  const academicYears = useQuery({
    queryKey: academicYearSummaryKey,
    queryFn: () => academicYearsService.snapshot(),
  });

  const divisions = useQuery({
    queryKey: divisionSummaryKey,
    queryFn: () => divisionsService.snapshot(),
  });

  const list = useQuery({
    queryKey: classroomsListKey(query),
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
  const selectedClassrooms = (list.data?.items ?? []).filter(
    (classroom) => selection[classroom.id],
  );

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: classroomListKey }),
      client.invalidateQueries({ queryKey: classroomSummaryKey }),
      client.invalidateQueries({ queryKey: academicYearListKey }),
      client.invalidateQueries({ queryKey: divisionListKey }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
    ]);
  }

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: ClassroomId; draft: ClassroomDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: ClassroomId) => service.remove(id),
    onSuccess: async (_result, id) => {
      setSelection((current) => {
        const remaining = { ...current };
        delete remaining[id];
        return remaining;
      });
      await refresh();
    },
  });

  const applyImport = useMutation({
    mutationFn: (preview: FictionalClassroomPreview) =>
      service.applyImport(preview),
    onSuccess: refresh,
  });

  return {
    query,
    changeQuery,
    search,
    setSearch,
    academicYears: academicYears.data ?? [],
    divisions: divisions.data ?? [],
    list,
    pages,
    selection,
    setSelection,
    selectedClassrooms,
    write,
    remove,
    applyImport,
  };
}
