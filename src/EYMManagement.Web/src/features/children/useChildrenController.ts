import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RowSelectionState, Updater } from "@tanstack/react-table";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useDemoChildren } from "@/context/DemoDataContext";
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
  ChildListQuery,
  FictionalChildPreview,
} from "./childrenTypes";

export function useChildrenController() {
  const service = useDemoChildren();
  const client = useQueryClient();
  const { key: navigation } = useLocation();
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parseChildListQuery(params), [params]);
  const [interaction, setInteraction] = useState<{
    navigation: string;
    search: string;
    selection: RowSelectionState;
  }>({ navigation, search: query.q, selection: {} });
  if (interaction.navigation !== navigation) {
    setInteraction({ navigation, search: query.q, selection: {} });
  }
  const { search, selection } = interaction;

  const changeQuery = useCallback(
    (update: Partial<ChildListQuery>, replace = false) => {
      const next = serializeChildListQuery({ ...query, page: 1, ...update });
      const canonical = serializeChildListQuery(parseChildListQuery(next));
      if (canonical.toString() !== params.toString())
        setParams(canonical, { replace });
    },
    [params, query, setParams],
  );

  useLayoutEffect(() => {
    if (search.trim() === query.q) return;
    const timer = setTimeout(() => changeQuery({ q: search }), 300);
    return () => clearTimeout(timer);
  }, [search, query.q, changeQuery]);

  const list = useQuery({
    queryKey: childrenListKey(query),
    queryFn: ({ signal }) => service.list(query, signal),
  });
  const pages = Math.max(
    1,
    Math.ceil((list.data?.totalCount ?? 0) / query.pageSize),
  );
  const maxPage = list.data ? pages : query.page;
  useEffect(() => {
    if (query.page > maxPage) changeQuery({ page: maxPage }, true);
  }, [query.page, maxPage, changeQuery]);

  function setSelection(update: Updater<RowSelectionState>) {
    setInteraction((current) => ({
      ...current,
      selection:
        typeof update === "function" ? update(current.selection) : update,
    }));
  }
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
    setSearch: (search: string) =>
      setInteraction((current) => ({ ...current, search })),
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
