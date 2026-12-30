import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query";
import { useMemo } from "react";

export interface PagedOptionPage<Item> {
  readonly items: readonly Item[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

export function usePagedOptions<Item, Option extends { value: string; label: string }>({
  queryKey,
  enabled = true,
  pageSize = 25,
  fetchPage,
  toOption,
}: {
  queryKey: QueryKey;
  enabled?: boolean;
  pageSize?: number;
  fetchPage: (page: number, pageSize: number, signal: AbortSignal) => Promise<PagedOptionPage<Item>>;
  toOption: (item: Item) => Option;
}) {
  const query = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: 1,
    retry: false,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, pageSize, signal),
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.totalCount
        ? lastPage.page + 1
        : undefined,
  });

  const options = useMemo(() => {
    const seen = new Set<string>();
    const result: Option[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const item of page.items) {
        const option = toOption(item);
        if (!seen.has(option.value)) {
          seen.add(option.value);
          result.push(option);
        }
      }
    }
    return result;
  }, [query.data?.pages, toOption]);

  const items = useMemo(() => {
    const seen = new Set<string>();
    const result: Item[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const item of page.items) {
        const key = toOption(item).value;
        if (!seen.has(key)) {
          seen.add(key);
          result.push(item);
        }
      }
    }
    return result;
  }, [query.data?.pages, toOption]);

  return {
    items,
    options,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isError: query.isError,
    hasNextPage: Boolean(query.hasNextPage),
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
  };
}
