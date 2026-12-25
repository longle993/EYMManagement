import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import {
  useDemoAcademicYears,
  useDemoCatechistAssignments,
  useDemoCatechists,
  useDemoClassrooms,
} from "@/context/DemoDataContext";
import { academicYearSummaryKey } from "@/features/academic-years/academicYearsQueryKeys";
import { catechistSummaryKey } from "@/features/catechists/catechistsQueryKeys";
import { classroomSummaryKey } from "@/features/classrooms/classroomsQueryKeys";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseCatechistAssignmentListQuery,
  serializeCatechistAssignmentListQuery,
} from "./catechistAssignmentListQuery";
import {
  catechistAssignmentListKey,
  catechistAssignmentsListKey,
  catechistAssignmentSummaryKey,
} from "./catechistAssignmentQueryKeys";
import type {
  CatechistAssignmentDraft,
  CatechistAssignmentId,
} from "./catechistAssignmentTypes";

export function useCatechistAssignmentsController() {
  const service = useDemoCatechistAssignments();
  const academicYearsService = useDemoAcademicYears();
  const classroomsService = useDemoClassrooms();
  const catechistsService = useDemoCatechists();
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseCatechistAssignmentListQuery,
      serialize: serializeCatechistAssignmentListQuery,
    });

  const academicYears = useQuery({
    queryKey: academicYearSummaryKey,
    queryFn: () => academicYearsService.snapshot(),
  });
  const classrooms = useQuery({
    queryKey: classroomSummaryKey,
    queryFn: () => classroomsService.snapshot(),
  });
  const catechists = useQuery({
    queryKey: catechistSummaryKey,
    queryFn: () => catechistsService.snapshot(),
  });

  const list = useQuery({
    queryKey: catechistAssignmentsListKey(query),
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
  const selectedAssignments = (list.data?.items ?? []).filter(
    (assignment) => selection[assignment.id],
  );

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: catechistAssignmentListKey }),
      client.invalidateQueries({ queryKey: catechistAssignmentSummaryKey }),
    ]);
  }

  const create = useMutation({
    mutationFn: (draft: CatechistAssignmentDraft) => service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: CatechistAssignmentId) => service.remove(id),
    onSuccess: async (_result, id) => {
      setSelection((current) => {
        const remaining = { ...current };
        delete remaining[id];
        return remaining;
      });
      await refresh();
    },
  });

  return {
    query,
    changeQuery,
    search,
    setSearch,
    academicYears: academicYears.data ?? [],
    classrooms: classrooms.data ?? [],
    catechists: catechists.data ?? [],
    list,
    pages,
    selection,
    setSelection,
    selectedAssignments,
    create,
    remove,
  };
}
