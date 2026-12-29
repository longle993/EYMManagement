import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDemoDivisions } from "@/context/DemoDataContext";
import {
  buildYearReadQueryScope,
  isMissingCurrentAcademicYearError,
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  parseYearScopeMarker,
  useAccessSession,
  useAccessState,
  YEAR_SCOPE_MISMATCH_MESSAGE,
  YearScopeError,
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
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import {
  parseDivisionListQuery,
  serializeDivisionListQuery,
} from "./divisionListQuery";
import {
  divisionListKey,
  divisionSummaryKey,
  divisionsListKey,
  liveDivisionClassroomCountsKey,
  liveDivisionListKey,
  liveDivisionsClassroomCountsKey,
  liveDivisionsListKey,
} from "./divisionQueryKeys";
import {
  divisionSortColumns,
  divisionSortKey,
  type DivisionDraft,
  type DivisionId,
  type DivisionsLiveService,
  type DivisionSort,
  type DivisionTablePage,
  type DivisionTableRow,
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
  const session = useAccessSession();
  const access = useAccessState();
  const canViewDivisions = access.permissions.has("DIVISION:VIEW");
  const canViewClassrooms = access.permissions.has("CLASS:VIEW");
  const queryScope = useMemo(
    () => buildYearReadQueryScope(access, DIVISION_RELEVANT_PERMISSIONS),
    [access],
  );

  const demoService = useDemoDivisions();
  const isLive = Boolean(injectedService);
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseDivisionListQuery,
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

  const liveDivisionsQuery = useQuery({
    queryKey: liveDivisionsListKey(queryScope),
    queryFn: ({ signal }) => injectedService!.list(signal),
    enabled: isLive && canViewDivisions,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });

  const liveClassroomCountsQuery = useQuery({
    queryKey: liveDivisionsClassroomCountsKey(queryScope),
    queryFn: ({ signal }) => injectedService!.listClassroomCounts(signal),
    enabled: isLive && canViewDivisions && canViewClassrooms,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const consumedRecoveryAccessKeyRef = useRef<string | null>(null);
  const recoveringRef = useRef(false);
  const isMountedRef = useRef(true);
  const [isRecoveringCounts, setIsRecoveringCounts] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isRecoveringCounts || recoveringRef.current) return;
    if (
      consumedRecoveryAccessKeyRef.current !== null &&
      consumedRecoveryAccessKeyRef.current !== currentScopeKey
    ) {
      consumedRecoveryAccessKeyRef.current = null;
    }
  }, [isRecoveringCounts, currentScopeKey]);

  const validClassroomCountsScopeMarker = parseYearScopeMarker(
    liveClassroomCountsQuery.data?.scopeMarker,
  );

  const isLoadingClassroomCounts =
    isRecoveringCounts ||
    liveClassroomCountsQuery.isPending ||
    liveClassroomCountsQuery.isFetching;

  const hasInvalidCountsScopeMarker =
    isLive &&
    canViewClassrooms &&
    liveClassroomCountsQuery.isSuccess &&
    !liveClassroomCountsQuery.isFetching &&
    validClassroomCountsScopeMarker === null;

  const hasRecoverableCountsScopeError =
    (!liveClassroomCountsQuery.isFetching &&
      liveClassroomCountsQuery.error instanceof YearScopeError &&
      liveClassroomCountsQuery.error.kind !== "missing-current-year") ||
    hasInvalidCountsScopeMarker;

  const classroomCountsAvailable = isLive
    ? canViewClassrooms &&
      !isLoadingClassroomCounts &&
      liveClassroomCountsQuery.isSuccess &&
      validClassroomCountsScopeMarker !== null
    : canViewClassrooms;

  useEffect(() => {
    if (isLive && classroomCountsAvailable && !recoveringRef.current) {
      consumedRecoveryAccessKeyRef.current = null;
    }
  }, [isLive, classroomCountsAvailable]);

  const runCountsScopeRecovery = useCallback(async () => {
    if (recoveringRef.current) return;
    recoveringRef.current = true;
    setIsRecoveringCounts(true);
    try {
      const before = session.state();
      const beforeScope = buildYearReadQueryScope(
        before,
        DIVISION_RELEVANT_PERMISSIONS,
      );
      const beforeAccessKey = `${beforeScope.generation}:${beforeScope.accessRevision}:${beforeScope.permissions}:${beforeScope.yearScopeMode}`;
      consumedRecoveryAccessKeyRef.current = beforeAccessKey;

      await client.cancelQueries({ queryKey: liveDivisionClassroomCountsKey });

      const refreshed = await session.refreshAccess();
      const after = session.state();
      const afterScope = buildYearReadQueryScope(
        after,
        DIVISION_RELEVANT_PERMISSIONS,
      );
      const afterAccessKey = `${afterScope.generation}:${afterScope.accessRevision}:${afterScope.permissions}:${afterScope.yearScopeMode}`;

      if (after.generation === before.generation) {
        consumedRecoveryAccessKeyRef.current = afterAccessKey;
      } else {
        consumedRecoveryAccessKeyRef.current = null;
      }

      if (refreshed && after.generation === before.generation) {
        if (after.accessRevision === before.accessRevision) {
          if (canViewDivisions && canViewClassrooms) {
            await liveClassroomCountsQuery.refetch();
          }
        } else {
          const matchObsolete = (q: { queryKey: readonly unknown[] }) =>
            q.queryKey[0] === "live" &&
            q.queryKey[1] === "divisions" &&
            !isSameScope(q.queryKey[3], afterScope);
          client.removeQueries({ predicate: matchObsolete });
        }
      }
    } finally {
      recoveringRef.current = false;
      if (isMountedRef.current) {
        setIsRecoveringCounts(false);
      }
    }
  }, [
    client,
    session,
    canViewDivisions,
    canViewClassrooms,
    liveClassroomCountsQuery,
  ]);

  useEffect(() => {
    if (
      !isLive ||
      !canViewClassrooms ||
      isRecoveringCounts ||
      recoveringRef.current ||
      !hasRecoverableCountsScopeError
    ) {
      return;
    }
    if (consumedRecoveryAccessKeyRef.current === currentScopeKey) return;
    void runCountsScopeRecovery();
  }, [
    isLive,
    canViewClassrooms,
    isRecoveringCounts,
    hasRecoverableCountsScopeError,
    currentScopeKey,
    runCountsScopeRecovery,
  ]);

  const retryClassroomCounts = useCallback(async () => {
    await runCountsScopeRecovery();
  }, [runCountsScopeRecovery]);

  const canSortByClassroomCount = canViewClassrooms && classroomCountsAvailable;

  const effectiveSort: DivisionSort =
    !canSortByClassroomCount &&
    (query.sort === "classroom-count-asc" ||
      query.sort === "classroom-count-desc")
      ? "name-asc"
      : query.sort;

  const effectiveQuery = useMemo(
    () =>
      effectiveSort === query.sort ? query : { ...query, sort: effectiveSort },
    [query, effectiveSort],
  );

  const classroomCountsMessage = useMemo(() => {
    if (!isLive || !canViewClassrooms || isLoadingClassroomCounts) return null;
    if (hasInvalidCountsScopeMarker) {
      return YEAR_SCOPE_MISMATCH_MESSAGE;
    }
    if (!liveClassroomCountsQuery.isError) return null;
    if (isMissingCurrentAcademicYearError(liveClassroomCountsQuery.error)) {
      return MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE;
    }
    if (liveClassroomCountsQuery.error instanceof YearScopeError) {
      return YEAR_SCOPE_MISMATCH_MESSAGE;
    }
    return "Không thể tải số lớp học theo ngành.";
  }, [
    isLive,
    canViewClassrooms,
    isLoadingClassroomCounts,
    hasInvalidCountsScopeMarker,
    liveClassroomCountsQuery.isError,
    liveClassroomCountsQuery.error,
  ]);

  const livePage: DivisionTablePage | undefined = useMemo(() => {
    if (!isLive || !liveDivisionsQuery.isSuccess) return undefined;
    const countsByDivision = classroomCountsAvailable
      ? liveClassroomCountsQuery.data!.countsByDivision
      : null;
    const term = normalizeVietnamese(effectiveQuery.q);
    const rows: DivisionTableRow[] = liveDivisionsQuery.data
      .filter((item) => !term || normalizeVietnamese(item.name).includes(term))
      .map((item) => ({
        ...item,
        classroomCount:
          countsByDivision !== null ? (countsByDivision[item.id] ?? 0) : null,
      }));

    const direction = effectiveQuery.sort.endsWith("-desc") ? -1 : 1;
    const column = divisionSortColumns[divisionSortKey(effectiveQuery.sort)];
    rows.sort((a, b) => {
      const primary =
        column === "classroomCount" &&
        a.classroomCount !== null &&
        b.classroomCount !== null
          ? a.classroomCount - b.classroomCount
          : viCollator.compare(a.name, b.name);
      if (primary !== 0) return direction * primary;
      const nameTie = viCollator.compare(a.name, b.name);
      return nameTie || a.id.localeCompare(b.id);
    });

    const offset = (effectiveQuery.page - 1) * effectiveQuery.pageSize;
    return {
      items: rows.slice(offset, offset + effectiveQuery.pageSize),
      page: effectiveQuery.page,
      pageSize: effectiveQuery.pageSize,
      totalCount: rows.length,
    };
  }, [
    isLive,
    liveDivisionsQuery.isSuccess,
    liveDivisionsQuery.data,
    classroomCountsAvailable,
    liveClassroomCountsQuery.data,
    effectiveQuery,
  ]);

  const list = isLive
    ? {
        data: livePage,
        isPending: liveDivisionsQuery.isPending,
        isError: liveDivisionsQuery.isError,
        isSuccess: liveDivisionsQuery.isSuccess,
        refetch: async () => {
          await Promise.all([
            liveDivisionsQuery.refetch(),
            canViewClassrooms ? retryClassroomCounts() : Promise.resolve(),
          ]);
        },
      }
    : demoList;

  const clamp = useCallback(
    (page: number) => changeQuery({ page }, true),
    [changeQuery],
  );
  const pages = useClampListPage(
    effectiveQuery.page,
    effectiveQuery.pageSize,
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
      client.invalidateQueries({ queryKey: liveDivisionListKey }),
      client.invalidateQueries({ queryKey: liveDivisionClassroomCountsKey }),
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
    query: effectiveQuery,
    changeQuery,
    search,
    setSearch,
    list,
    pages,
    selection,
    setSelection,
    selectedDivisions,
    canSortByClassroomCount,
    classroomCountsMessage,
    retryClassroomCounts,
    write,
    remove,
  };
}
