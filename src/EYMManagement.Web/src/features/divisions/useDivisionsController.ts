import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useDemoDivisions } from "@/context/DemoDataContext";
import {
  buildYearReadQueryScope,
  useAccessState,
  type YearReadQueryScope,
} from "@/features/access";
import {
  childListKey,
  childSummaryKey,
} from "@/features/children/childrenQueryKeys";
import {
  classroomDivisionsLookupKey,
  classroomListKey,
  classroomSummaryKey,
  liveClassroomCountsKey,
  liveClassroomListKey,
} from "@/features/classrooms/classroomsQueryKeys";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseDivisionListQuery,
  parseLiveDivisionListQuery,
  serializeDivisionListQuery,
} from "./divisionListQuery";
import {
  divisionListKey,
  divisionSummaryKey,
  divisionsListKey,
  liveDivisionListKey,
} from "./divisionQueryKeys";
import {
  type DivisionDraft,
  type DivisionId,
  type DivisionsLiveService,
} from "./divisionTypes";

const DIVISION_RELEVANT_PERMISSIONS = [
  "DIVISION:VIEW",
  "DIVISION:CREATE",
  "DIVISION:UPDATE",
  "DIVISION:DELETE",
  "CLASS:VIEW",
  "ACADEMIC_YEAR:CREATE",
  "ACADEMIC_YEAR:UPDATE",
  "ACADEMIC_YEAR:DELETE",
] as const;

function isSameScope(candidate: unknown, current: YearReadQueryScope): boolean {
  if (!candidate || typeof candidate !== "object") return false;
  const scope = candidate as Partial<YearReadQueryScope>;
  return (
    scope.generation === current.generation &&
    scope.accessRevision === current.accessRevision &&
    scope.permissions === current.permissions &&
    scope.yearScopeMode === current.yearScopeMode
  );
}

export function useDivisionsController(injectedService?: DivisionsLiveService) {
  const access = useAccessState();
  const canViewDivisions = access.permissions.has("DIVISION:VIEW");
  const queryScope = useMemo(
    () => buildYearReadQueryScope(access, DIVISION_RELEVANT_PERMISSIONS),
    [access],
  );

  const demoService = useDemoDivisions();
  const isLive = Boolean(injectedService);
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: isLive ? parseLiveDivisionListQuery : parseDivisionListQuery,
      serialize: serializeDivisionListQuery,
    });

  const previousScopeKeyRef = useRef<string | null>(null);
  const currentScopeKey = `${queryScope.generation}:${queryScope.accessRevision}:${queryScope.permissions}:${queryScope.yearScopeMode}`;
  useEffect(() => {
    if (
      previousScopeKeyRef.current !== null &&
      previousScopeKeyRef.current !== currentScopeKey
    ) {
      setSelection({});
      if (isLive) {
        const matchObsolete = (q: { queryKey: readonly unknown[] }) =>
          q.queryKey[0] === "live" &&
          q.queryKey[1] === "divisions" &&
          !isSameScope(q.queryKey[3], queryScope);
        void client.cancelQueries({ predicate: matchObsolete });
        client.removeQueries({ predicate: matchObsolete });
      }
    }
    previousScopeKeyRef.current = currentScopeKey;
  }, [currentScopeKey, isLive, client, queryScope, setSelection]);

  const demoList = useQuery({
    queryKey: divisionsListKey(query),
    queryFn: ({ signal }) => demoService.list(query, signal),
    enabled: !isLive,
  });
  const liveList = useQuery({
    queryKey: [...liveDivisionListKey, queryScope, query.page, query.pageSize],
    queryFn: async () => {
      return injectedService!.page(query);
    },
    enabled: isLive && canViewDivisions,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const list = isLive && (liveList.isFetching || !canViewDivisions)
    ? { ...liveList, data: undefined, isPending: true, isError: false, isSuccess: false }
    : isLive ? liveList : demoList;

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

  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: divisionListKey }),
      client.invalidateQueries({ queryKey: divisionSummaryKey }),
      client.invalidateQueries({ queryKey: ["live", "divisions"] }),
      client.invalidateQueries({ queryKey: classroomListKey }),
      client.invalidateQueries({ queryKey: classroomSummaryKey }),
      client.invalidateQueries({ queryKey: liveClassroomListKey }),
      client.invalidateQueries({ queryKey: liveClassroomCountsKey }),
      client.invalidateQueries({ queryKey: classroomDivisionsLookupKey }),
      client.invalidateQueries({ queryKey: childListKey }),
      client.invalidateQueries({ queryKey: childSummaryKey }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
    ]);
  }, [client]);

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: DivisionId; draft: DivisionDraft }) =>
      injectedService
        ? id
          ? injectedService.update(id, draft)
          : injectedService.create(draft)
        : id
          ? demoService.update(id, draft)
          : demoService.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: DivisionId) =>
      injectedService ? injectedService.remove(id) : demoService.remove(id),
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
    isLive,
    query,
    changeQuery,
    search,
    setSearch,
    list,
    pages,
    selection,
    setSelection,
    selectedDivisions,
    queryScope,
    canSortByClassroomCount: !isLive,
    write,
    remove,
  };
}
