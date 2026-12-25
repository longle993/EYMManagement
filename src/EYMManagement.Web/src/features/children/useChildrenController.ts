import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useDemoChildren, useDemoDivisions } from "@/context/DemoDataContext";
import { divisionSummaryKey } from "@/features/divisions/divisionQueryKeys";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseChildListQuery,
  serializeChildListQuery,
} from "./childrenListQuery";
import {
  childrenListKey,
  childListKey,
  childSummaryKey,
} from "./childrenQueryKeys";
import type {
  ChildDraft,
  ChildId,
  FictionalChildPreview,
} from "./childrenTypes";

export function useChildrenController() {
  const service = useDemoChildren();
  const divisionsService = useDemoDivisions();
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseChildListQuery,
      serialize: serializeChildListQuery,
    });

  const divisions = useQuery({
    queryKey: divisionSummaryKey,
    queryFn: () => divisionsService.snapshot(),
  });

  const list = useQuery({
    queryKey: childrenListKey(query),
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
  const selectedChildren = (list.data?.items ?? []).filter(
    (child) => selection[child.id],
  );

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: childListKey }),
      client.invalidateQueries({ queryKey: childSummaryKey }),
    ]);
  }
  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: ChildId; draft: ChildDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: ChildId) => service.remove(id),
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
    mutationFn: (preview: FictionalChildPreview) =>
      service.applyImport(preview),
    onSuccess: refresh,
  });

  return {
    query,
    changeQuery,
    search,
    setSearch,
    divisions: divisions.data ?? [],
    list,
    pages,
    selection,
    setSelection,
    selectedChildren,
    write,
    remove,
    applyImport,
  };
}
