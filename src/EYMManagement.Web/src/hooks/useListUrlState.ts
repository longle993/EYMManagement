import type { RowSelectionState, Updater } from "@tanstack/react-table";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { useLocation, useSearchParams } from "react-router-dom";

interface BaseListQuery {
  readonly q: string;
  readonly page: number;
  readonly pageSize: number;
}

export function useListUrlState<TQuery extends BaseListQuery>({
  parse,
  serialize,
}: {
  parse: (params: URLSearchParams) => TQuery;
  serialize: (query: TQuery) => URLSearchParams;
}) {
  const { key: navigation, pathname, search: urlSearch } = useLocation();
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parse(params), [params, parse]);
  const [interaction, setInteraction] = useState<{
    navigation: string;
    search: string;
    searchLocation?: string;
    selection: RowSelectionState;
  }>({ navigation, search: query.q, selection: {} });
  if (interaction.navigation !== navigation) {
    setInteraction({
      navigation,
      search:
        interaction.searchLocation === urlSearch ? interaction.search : query.q,
      selection: {},
    });
  }
  const { search, searchLocation, selection } = interaction;

  const changeQuery = useCallback(
    (update: Partial<TQuery>, replace = false) => {
      const next = serialize({ ...query, page: 1, ...update } as TQuery);
      const canonical = serialize(parse(next));
      if (canonical.toString() !== params.toString())
        setParams(canonical, { replace });
    },
    [params, parse, query, serialize, setParams],
  );

  useLayoutEffect(() => {
    if (
      search.trim() === query.q ||
      (searchLocation !== undefined && searchLocation !== urlSearch)
    )
      return;
    const timer = setTimeout(
      () => changeQuery({ q: search } as Partial<TQuery>),
      300,
    );
    const cancel = () => clearTimeout(timer);
    window.addEventListener("popstate", cancel);
    return () => {
      cancel();
      window.removeEventListener("popstate", cancel);
    };
  }, [search, searchLocation, urlSearch, query.q, changeQuery]);

  function setSearch(nextSearch: string) {
    const browserSearch =
      window.location.pathname === pathname
        ? window.location.search
        : urlSearch;
    const nextLocation =
      browserSearch !== urlSearch ? browserSearch : undefined;
    setInteraction((current) => ({
      ...current,
      search: nextSearch,
      searchLocation: nextLocation,
    }));
  }

  function setSelection(update: Updater<RowSelectionState>) {
    setInteraction((current) => ({
      ...current,
      selection:
        typeof update === "function" ? update(current.selection) : update,
    }));
  }

  return {
    query,
    changeQuery,
    search,
    setSearch,
    selection,
    setSelection,
  };
}

export function useClampListPage(
  page: number,
  pageSize: number,
  totalCount: number | undefined,
  onClamp: (page: number) => void,
) {
  const pages = Math.max(1, Math.ceil((totalCount ?? 0) / pageSize));
  const maxPage = totalCount !== undefined ? pages : page;
  useEffect(() => {
    if (page > maxPage) onClamp(maxPage);
  }, [page, maxPage, onClamp]);
  return pages;
}
