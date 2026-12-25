import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useDemoCatechists } from "@/context/DemoDataContext";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseCatechistListQuery,
  serializeCatechistListQuery,
} from "./catechistsListQuery";
import {
  catechistListKey,
  catechistsListKey,
  catechistSummaryKey,
} from "./catechistsQueryKeys";
import type {
  CatechistDraft,
  CatechistId,
  FictionalCatechistPreview,
} from "./catechistsTypes";

export function useCatechistsController() {
  const service = useDemoCatechists();
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseCatechistListQuery,
      serialize: serializeCatechistListQuery,
    });

  const list = useQuery({
    queryKey: catechistsListKey(query),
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
  const selectedCatechists = (list.data?.items ?? []).filter(
    (catechist) => selection[catechist.id],
  );

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: catechistListKey }),
      client.invalidateQueries({ queryKey: catechistSummaryKey }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
    ]);
  }

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: CatechistId; draft: CatechistDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: CatechistId) => service.remove(id),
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
    mutationFn: (preview: FictionalCatechistPreview) =>
      service.applyImport(preview),
    onSuccess: refresh,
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
    selectedCatechists,
    write,
    remove,
    applyImport,
  };
}
