import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDemoAcademicYears } from "@/context/DemoDataContext";
import {
  buildYearReadQueryScope,
  isMissingCurrentAcademicYearError,
  isYearScopeMarkerConsistent,
  parseYearScopeMarker,
  useAccessSession,
  useAccessState,
  YearScopeError,
  type YearReadQueryScope,
} from "@/features/access";
import {
  classroomAcademicYearsLookupKey,
  liveClassroomCountsKey,
  liveClassroomListKey,
} from "@/features/classrooms/classroomsQueryKeys";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import {
  parseAcademicYearListQuery,
  serializeAcademicYearListQuery,
} from "./academicYearsListQuery";
import {
  academicYearListKey,
  academicYearSummaryKey,
  academicYearsListKey,
  liveAcademicYearClassroomCountsKey,
  liveAcademicYearListKey,
  liveAcademicYearsClassroomCountsKey,
  liveAcademicYearsListKey,
} from "./academicYearsQueryKeys";
import {
  academicYearSortColumns,
  academicYearSortKey,
  type AcademicYearDraft,
  type AcademicYearId,
  type AcademicYearPage,
  type AcademicYearRow,
  type AcademicYearsLiveService,
} from "./academicYearsTypes";

const ACADEMIC_YEAR_RELEVANT_PERMISSIONS = [
  "ACADEMIC_YEAR:VIEW",
  "ACADEMIC_YEAR:CREATE",
  "ACADEMIC_YEAR:UPDATE",
  "ACADEMIC_YEAR:DELETE",
  "CLASS:VIEW",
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

export function useAcademicYearsController(
  injectedService?: AcademicYearsLiveService,
) {
  const session = useAccessSession();
  const access = useAccessState();
  const canViewAcademicYears = access.permissions.has("ACADEMIC_YEAR:VIEW");
  const canViewClassrooms = access.permissions.has("CLASS:VIEW");
  const queryScope = useMemo(
    () => buildYearReadQueryScope(access, ACADEMIC_YEAR_RELEVANT_PERMISSIONS),
    [access],
  );

  const demoService = useDemoAcademicYears();
  const isLive = Boolean(injectedService);
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseAcademicYearListQuery,
      serialize: serializeAcademicYearListQuery,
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
          q.queryKey[1] === "academic-years" &&
          !isSameScope(q.queryKey[3], queryScope);
        void client.cancelQueries({ predicate: matchObsolete });
        client.removeQueries({ predicate: matchObsolete });
      }
    }
    previousScopeKeyRef.current = currentScopeKey;
  }, [currentScopeKey, isLive, client, queryScope, setSelection]);

  const demoList = useQuery({
    queryKey: academicYearsListKey(query),
    queryFn: ({ signal }) => demoService.list(query, signal),
    enabled: !isLive,
  });

  const liveYearsQuery = useQuery({
    queryKey: liveAcademicYearsListKey(queryScope),
    queryFn: ({ signal }) => injectedService!.list(signal),
    enabled: isLive && canViewAcademicYears,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const liveClassroomCountsQuery = useQuery({
    queryKey: liveAcademicYearsClassroomCountsKey(queryScope),
    queryFn: ({ signal }) => injectedService!.listClassroomCounts(signal),
    enabled: isLive && canViewAcademicYears && canViewClassrooms,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const validYearsScopeMarker = parseYearScopeMarker(
    liveYearsQuery.data?.scopeMarker,
  );
  const validClassroomCountsScopeMarker = parseYearScopeMarker(
    liveClassroomCountsQuery.data?.scopeMarker,
  );

  const hasScopeError =
    isLive &&
    ((canViewAcademicYears &&
      !liveYearsQuery.isFetching &&
      liveYearsQuery.error instanceof YearScopeError &&
      liveYearsQuery.error.kind !== "missing-current-year") ||
      (canViewAcademicYears &&
        canViewClassrooms &&
        !liveClassroomCountsQuery.isFetching &&
        liveClassroomCountsQuery.error instanceof YearScopeError &&
        liveClassroomCountsQuery.error.kind !== "missing-current-year"));

  const hasInvalidMarker =
    isLive &&
    ((canViewAcademicYears &&
      liveYearsQuery.isSuccess &&
      !liveYearsQuery.isFetching &&
      validYearsScopeMarker === null) ||
      (canViewAcademicYears &&
        canViewClassrooms &&
        liveClassroomCountsQuery.isSuccess &&
        !liveClassroomCountsQuery.isFetching &&
        validClassroomCountsScopeMarker === null));

  const hasMarkerMismatch =
    isLive &&
    canViewAcademicYears &&
    canViewClassrooms &&
    liveYearsQuery.isSuccess &&
    !liveYearsQuery.isFetching &&
    liveClassroomCountsQuery.isSuccess &&
    !liveClassroomCountsQuery.isFetching &&
    validYearsScopeMarker !== null &&
    validClassroomCountsScopeMarker !== null &&
    !isYearScopeMarkerConsistent([
      validYearsScopeMarker,
      validClassroomCountsScopeMarker,
    ]);

  const scopeInconsistent =
    hasScopeError || hasInvalidMarker || hasMarkerMismatch;

  const isMissingCurrentYear =
    isLive &&
    ((canViewAcademicYears &&
      !liveYearsQuery.isFetching &&
      isMissingCurrentAcademicYearError(liveYearsQuery.error)) ||
      (canViewAcademicYears &&
        canViewClassrooms &&
        !liveClassroomCountsQuery.isFetching &&
        isMissingCurrentAcademicYearError(liveClassroomCountsQuery.error)));

  const consumedRecoveryAccessKeyRef = useRef<string | null>(null);
  const recoveringRef = useRef(false);
  const isMountedRef = useRef(true);
  const [isRecoveringScope, setIsRecoveringScope] = useState(false);

  const isWaitingForScopedGroup =
    isLive &&
    (isRecoveringScope ||
      (canViewAcademicYears &&
        (liveYearsQuery.isPending || liveYearsQuery.isFetching)) ||
      (canViewAcademicYears &&
        canViewClassrooms &&
        (liveClassroomCountsQuery.isPending ||
          liveClassroomCountsQuery.isFetching)));

  const hasVerifiedYears =
    canViewAcademicYears &&
    liveYearsQuery.isSuccess &&
    !liveYearsQuery.isFetching &&
    validYearsScopeMarker !== null;

  const hasVerifiedClassroomCounts =
    canViewClassrooms &&
    liveClassroomCountsQuery.isSuccess &&
    !liveClassroomCountsQuery.isFetching &&
    validClassroomCountsScopeMarker !== null;

  const hasReliableClassroomCounts =
    hasVerifiedYears &&
    hasVerifiedClassroomCounts &&
    isYearScopeMarkerConsistent([
      validYearsScopeMarker,
      validClassroomCountsScopeMarker,
    ]);

  const hasReliableListScope =
    isLive &&
    hasVerifiedYears &&
    !isWaitingForScopedGroup &&
    !scopeInconsistent &&
    !isMissingCurrentYear &&
    (!canViewClassrooms ||
      !liveClassroomCountsQuery.isSuccess ||
      hasReliableClassroomCounts);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isRecoveringScope || recoveringRef.current) return;
    if (
      consumedRecoveryAccessKeyRef.current !== null &&
      consumedRecoveryAccessKeyRef.current !== currentScopeKey
    ) {
      consumedRecoveryAccessKeyRef.current = null;
    }
  }, [isRecoveringScope, currentScopeKey]);

  useEffect(() => {
    if (
      isLive &&
      !isRecoveringScope &&
      !recoveringRef.current &&
      !scopeInconsistent &&
      !isMissingCurrentYear &&
      hasVerifiedYears &&
      (!canViewClassrooms || hasReliableClassroomCounts)
    ) {
      consumedRecoveryAccessKeyRef.current = null;
    }
  }, [
    isLive,
    isRecoveringScope,
    scopeInconsistent,
    isMissingCurrentYear,
    hasVerifiedYears,
    canViewClassrooms,
    hasReliableClassroomCounts,
  ]);

  const runScopeRecovery = useCallback(async () => {
    if (recoveringRef.current) return;
    recoveringRef.current = true;
    setIsRecoveringScope(true);
    try {
      const before = session.state();
      const beforeScope = buildYearReadQueryScope(
        before,
        ACADEMIC_YEAR_RELEVANT_PERMISSIONS,
      );
      const beforeAccessKey = `${beforeScope.generation}:${beforeScope.accessRevision}:${beforeScope.permissions}:${beforeScope.yearScopeMode}`;
      consumedRecoveryAccessKeyRef.current = beforeAccessKey;

      await Promise.all([
        client.cancelQueries({ queryKey: liveAcademicYearListKey }),
        client.cancelQueries({ queryKey: liveAcademicYearClassroomCountsKey }),
      ]);

      const refreshed = await session.refreshAccess();
      const after = session.state();
      const afterScope = buildYearReadQueryScope(
        after,
        ACADEMIC_YEAR_RELEVANT_PERMISSIONS,
      );
      const afterAccessKey = `${afterScope.generation}:${afterScope.accessRevision}:${afterScope.permissions}:${afterScope.yearScopeMode}`;

      if (after.generation === before.generation) {
        consumedRecoveryAccessKeyRef.current = afterAccessKey;
      } else {
        consumedRecoveryAccessKeyRef.current = null;
      }

      if (refreshed && after.generation === before.generation) {
        if (after.accessRevision === before.accessRevision) {
          await Promise.all([
            canViewAcademicYears ? liveYearsQuery.refetch() : Promise.resolve(),
            canViewAcademicYears && canViewClassrooms
              ? liveClassroomCountsQuery.refetch()
              : Promise.resolve(),
          ]);
        } else {
          const matchObsolete = (q: { queryKey: readonly unknown[] }) =>
            q.queryKey[0] === "live" &&
            q.queryKey[1] === "academic-years" &&
            !isSameScope(q.queryKey[3], afterScope);
          client.removeQueries({ predicate: matchObsolete });
        }
      }
    } finally {
      recoveringRef.current = false;
      if (isMountedRef.current) {
        setIsRecoveringScope(false);
      }
    }
  }, [
    client,
    session,
    canViewAcademicYears,
    canViewClassrooms,
    liveYearsQuery,
    liveClassroomCountsQuery,
  ]);

  useEffect(() => {
    if (
      !isLive ||
      !scopeInconsistent ||
      isRecoveringScope ||
      recoveringRef.current
    ) {
      return;
    }
    if (consumedRecoveryAccessKeyRef.current === currentScopeKey) return;
    void runScopeRecovery();
  }, [
    isLive,
    scopeInconsistent,
    isRecoveringScope,
    currentScopeKey,
    runScopeRecovery,
  ]);

  const retryScopeRecovery = useCallback(async () => {
    await runScopeRecovery();
  }, [runScopeRecovery]);

  const livePage: AcademicYearPage | undefined = useMemo(() => {
    if (!hasReliableListScope || !liveYearsQuery.data) {
      return undefined;
    }
    const countsByYear =
      hasReliableClassroomCounts && liveClassroomCountsQuery.data
        ? liveClassroomCountsQuery.data.countsByAcademicYear
        : null;
    const term = normalizeVietnamese(query.q);
    const matching = liveYearsQuery.data.items.filter(
      (year) => !term || normalizeVietnamese(year.name).includes(term),
    );
    const direction = query.sort.endsWith("-desc") ? -1 : 1;
    const column = academicYearSortColumns[academicYearSortKey(query.sort)];
    const sorted = [...matching].sort((a, b) => {
      const order =
        column === "name"
          ? viCollator.compare(a.name, b.name)
          : a[column].localeCompare(b[column]);
      return direction * order || a.id.localeCompare(b.id);
    });
    const offset = (query.page - 1) * query.pageSize;
    const items: AcademicYearRow[] = sorted
      .slice(offset, offset + query.pageSize)
      .map((year) => ({
        ...year,
        classroomCount:
          countsByYear !== null ? (countsByYear[year.id] ?? 0) : null,
      }));
    return {
      items,
      page: query.page,
      pageSize: query.pageSize,
      totalCount: sorted.length,
    };
  }, [
    hasReliableListScope,
    liveYearsQuery.data,
    hasReliableClassroomCounts,
    liveClassroomCountsQuery.data,
    query,
  ]);

  const list = isLive
    ? {
        data: livePage,
        isPending: isWaitingForScopedGroup,
        isError:
          !isWaitingForScopedGroup &&
          (isMissingCurrentYear || scopeInconsistent || liveYearsQuery.isError),
        isSuccess: hasReliableListScope,
        refetch: async () => {
          if (scopeInconsistent || isMissingCurrentYear) {
            await retryScopeRecovery();
            return;
          }
          await Promise.all([
            liveYearsQuery.refetch(),
            canViewClassrooms
              ? liveClassroomCountsQuery.refetch()
              : Promise.resolve(),
          ]);
        },
      }
    : demoList;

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

  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: academicYearListKey }),
      client.invalidateQueries({ queryKey: academicYearSummaryKey }),
      client.invalidateQueries({ queryKey: liveAcademicYearListKey }),
      client.invalidateQueries({
        queryKey: liveAcademicYearClassroomCountsKey,
      }),
      client.invalidateQueries({ queryKey: liveClassroomListKey }),
      client.invalidateQueries({ queryKey: liveClassroomCountsKey }),
      client.invalidateQueries({ queryKey: classroomAcademicYearsLookupKey }),
      client.invalidateQueries({ queryKey: ["classrooms"] }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
    ]);
  }, [client]);

  const write = useMutation({
    mutationFn: ({
      id,
      draft,
    }: {
      id?: AcademicYearId;
      draft: AcademicYearDraft;
    }) =>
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
    mutationFn: (id: AcademicYearId) =>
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
    selectedYears,
    isMissingCurrentYear,
    scopeInconsistent,
    write,
    remove,
  };
}
