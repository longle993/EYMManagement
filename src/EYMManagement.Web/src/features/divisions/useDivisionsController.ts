import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useDemoDivisions } from "@/context/DemoDataContext";
import {
  childListKey,
  childSummaryKey,
} from "@/features/children/childrenQueryKeys";
import {
  classroomListKey,
  classroomSummaryKey,
} from "@/features/classrooms/classroomsQueryKeys";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseDivisionListQuery,
  serializeDivisionListQuery,
} from "./divisionListQuery";
import {
  divisionListKey,
  divisionsListKey,
  divisionSummaryKey,
} from "./divisionQueryKeys";
import type { DivisionDraft, DivisionId } from "./divisionTypes";

export function useDivisionsController() {
  const service = useDemoDivisions();
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseDivisionListQuery,
      serialize: serializeDivisionListQuery,
    });

  const list = useQuery({
    queryKey: divisionsListKey(query),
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
  const selectedDivisions = (list.data?.items ?? []).filter(
    (division) => selection[division.id],
  );

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: divisionListKey }),
      client.invalidateQueries({ queryKey: divisionSummaryKey }),
      client.invalidateQueries({ queryKey: classroomListKey }),
      client.invalidateQueries({ queryKey: classroomSummaryKey }),
      client.invalidateQueries({ queryKey: childListKey }),
      client.invalidateQueries({ queryKey: childSummaryKey }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
    ]);
  }

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: DivisionId; draft: DivisionDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: DivisionId) => service.remove(id),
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
    selectedDivisions,
    write,
    remove,
  };
}
