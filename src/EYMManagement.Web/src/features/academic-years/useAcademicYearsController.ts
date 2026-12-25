import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useDemoAcademicYears } from "@/context/DemoDataContext";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseAcademicYearListQuery,
  serializeAcademicYearListQuery,
} from "./academicYearsListQuery";
import {
  academicYearListKey,
  academicYearsListKey,
  academicYearSummaryKey,
} from "./academicYearsQueryKeys";
import type { AcademicYearDraft, AcademicYearId } from "./academicYearsTypes";

export function useAcademicYearsController() {
  const service = useDemoAcademicYears();
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseAcademicYearListQuery,
      serialize: serializeAcademicYearListQuery,
    });

  const list = useQuery({
    queryKey: academicYearsListKey(query),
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
  const selectedYears = (list.data?.items ?? []).filter(
    (year) => selection[year.id],
  );

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: academicYearListKey }),
      client.invalidateQueries({ queryKey: academicYearSummaryKey }),
      client.invalidateQueries({ queryKey: ["classrooms"] }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
    ]);
  }

  const write = useMutation({
    mutationFn: ({
      id,
      draft,
    }: {
      id?: AcademicYearId;
      draft: AcademicYearDraft;
    }) => (id ? service.update(id, draft) : service.create(draft)),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: AcademicYearId) => service.remove(id),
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
    list,
    pages,
    selection,
    setSelection,
    selectedYears,
    write,
    remove,
  };
}
