import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useDemoAcademicYears,
  useDemoClassrooms,
  useDemoDivisions,
} from "@/context/DemoDataContext";
import {
  buildYearReadQueryScope,
  canSelectAcademicYearFilter,
  getYearReadAccessMode,
  hasAcademicYearViewPermission,
  isMissingCurrentAcademicYearError,
  isYearScopeMarkerConsistent,
  parseYearScopeMarker,
  requireYearScopeMarker,
  useAccessSession,
  useAccessState,
  YearScopeError,
  type YearReadQueryScope,
  type YearScopeMarker,
} from "@/features/access";
import type {
  AcademicYear,
  AcademicYearsDemoService,
} from "@/features/academic-years/academicYearsTypes";
import type { Division, DivisionsDemoService } from "@/features/divisions/divisionTypes";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  getApiCatalogAcademicYearsById,
  getApiCatalogAcademicYearsCurrent,
  getApiCatalogAcademicYearsPaged,
} from "@/services/generated/academic-years/academic-years";
import {
  getApiCatalogDivisionsById,
  getApiCatalogDivisionsPaged,
} from "@/services/generated/divisions/divisions";
import { HttpError } from "@/services/http";
import {
  parseClassroomListQuery,
  serializeClassroomListQuery,
} from "./classroomsListQuery";
import {
  classroomAcademicYearsLookupKey,
  classroomImportTemplatesKey,
  classroomListKey,
  classroomSummaryKey,
  classroomsListKey,
  demoClassroomAcademicYearsLookupKey,
  demoClassroomDivisionsLookupKey,
  liveClassroomAcademicYearsLookupKey,
  liveClassroomCountsKey,
  liveClassroomDivisionsLookupKey,
  liveClassroomImportTemplatesKey,
  liveClassroomListKey,
  liveClassroomsListKey,
} from "./classroomsQueryKeys";
import {
  ClassroomBulkDeleteError,
  type ClassroomDraft,
  type ClassroomId,
  type ClassroomListQuery,
  type ClassroomRow,
  type ClassroomsDemoService,
  type ClassroomsLiveService,
  type ScopedAcademicYearsResult,
  type SelectedClassroomIds,
} from "./classroomsTypes";

const CLASSROOM_RELEVANT_PERMISSIONS = [
  "CLASS:VIEW",
  "CLASS:CREATE",
  "CLASS:UPDATE",
  "CLASS:DELETE",
  "CLASS:IMPORT",
  "CLASS:EXPORT",
  "ACADEMIC_YEAR:VIEW",
  "ACADEMIC_YEAR:CREATE",
  "ACADEMIC_YEAR:UPDATE",
  "ACADEMIC_YEAR:DELETE",
  "DIVISION:VIEW",
] as const;

function isScopedAcademicYearsResult(
  value: readonly AcademicYear[] | ScopedAcademicYearsResult | undefined,
): value is ScopedAcademicYearsResult {
  return Boolean(value && !Array.isArray(value) && "items" in value);
}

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

function triggerWorkbookDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createDemoAdapter(
  demoClassrooms: ClassroomsDemoService,
  demoYears: AcademicYearsDemoService,
  demoDivisions: DivisionsDemoService,
): ClassroomsLiveService {
  return {
    async list(query, signal) {
      const page = await demoClassrooms.list(
        { ...query, division: query.divisionId },
        signal,
      );
      return {
        items: page.items.map((item) => ({
          id: item.id,
          academicYearId: item.academicYearId,
          classCode: item.classCode,
          name: item.name,
          divisionId: item.divisionId ?? item.division,
        })),
        page: page.page,
        pageSize: page.pageSize,
        totalCount: page.totalCount,
      };
    },
    async listAcademicYears() {
      return demoYears.snapshot();
    },
    async listDivisions() {
      return demoDivisions.snapshot();
    },
    async create(input) {
      const created = await demoClassrooms.create(input);
      return {
        id: created.id,
        academicYearId: created.academicYearId,
        classCode: created.classCode,
        name: created.name,
        divisionId: created.divisionId ?? created.division,
      };
    },
    async update(id, input) {
      const updated = await demoClassrooms.update(id, input);
      return {
        id: updated.id,
        academicYearId: updated.academicYearId,
        classCode: updated.classCode,
        name: updated.name,
        divisionId: updated.divisionId ?? updated.division,
      };
    },
    async deleteSelected(ids) {
      for (const id of ids) {
        await demoClassrooms.remove(id);
      }
    },
    async listImportTemplates() {
      return [];
    },
    async downloadBlankTemplate() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
    async previewImport() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
    async confirmImport() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
    async exportWorkbook() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
  };
}

export function useClassroomsController(
  injectedService?: ClassroomsLiveService,
) {
  const session = useAccessSession();
  const access = useAccessState();
  const canViewClassrooms = access.permissions.has("CLASS:VIEW");
  const canExportClassrooms = access.permissions.has("CLASS:EXPORT");
  const canViewAcademicYears = hasAcademicYearViewPermission(
    access.permissions,
  );
  const canViewDivisions = access.permissions.has("DIVISION:VIEW");
  const yearScopeMode = getYearReadAccessMode(access.permissions);
  const isRestrictedYearScope = yearScopeMode === "current-only";
  const canSelectYearFilter = canSelectAcademicYearFilter(access.permissions);

  const queryScope = useMemo(
    () => buildYearReadQueryScope(access, CLASSROOM_RELEVANT_PERMISSIONS),
    [access],
  );

  const demoClassrooms = useDemoClassrooms();
  const demoYears = useDemoAcademicYears();
  const demoDivisions = useDemoDivisions();
  const isLive = Boolean(injectedService);
  const service = useMemo(
    () =>
      injectedService ??
      createDemoAdapter(demoClassrooms, demoYears, demoDivisions),
    [injectedService, demoClassrooms, demoYears, demoDivisions],
  );
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseClassroomListQuery,
      serialize: serializeClassroomListQuery,
    });

  // Track scope downgrades (all-years -> current-only) so implicit all-years URLs reset to page 1 immediately.
  const [trackedYearScopeMode, setTrackedYearScopeMode] =
    useState(yearScopeMode);
  const [pendingScopeDowngradeReset, setPendingScopeDowngradeReset] =
    useState(false);

  if (trackedYearScopeMode !== yearScopeMode) {
    const isDowngrade =
      trackedYearScopeMode === "all-years" && yearScopeMode === "current-only";
    setTrackedYearScopeMode(yearScopeMode);
    if (isDowngrade && (query.page !== 1 || query.academicYearId !== null)) {
      setPendingScopeDowngradeReset(true);
    }
  }

  // Normalize effective query before the first request for restricted users and scope downgrades.
  const effectiveQuery: ClassroomListQuery = useMemo(() => {
    const stripYear = isRestrictedYearScope && query.academicYearId !== null;
    const resetPageForDowngrade =
      pendingScopeDowngradeReset && query.page !== 1;
    const resetYearSort =
      !canViewAcademicYears &&
      (query.sort === "academic-year-asc" ||
        query.sort === "academic-year-desc");
    const resetDivisionSort =
      !canViewDivisions &&
      (query.sort === "division-asc" || query.sort === "division-desc");
    if (
      !stripYear &&
      !resetPageForDowngrade &&
      !resetYearSort &&
      !resetDivisionSort
    ) {
      return query;
    }
    return {
      ...query,
      ...(stripYear ? { academicYearId: null, page: 1 } : {}),
      ...(resetPageForDowngrade ? { page: 1 } : {}),
      ...(resetYearSort || resetDivisionSort
        ? { sort: "code-asc" as const }
        : {}),
    };
  }, [
    isRestrictedYearScope,
    pendingScopeDowngradeReset,
    canViewAcademicYears,
    canViewDivisions,
    query,
  ]);

  useEffect(() => {
    const needsStripYear =
      isRestrictedYearScope && query.academicYearId !== null;
    const needsDowngradePageReset =
      pendingScopeDowngradeReset && query.page !== 1;
    if (needsStripYear || needsDowngradePageReset) {
      changeQuery(
        {
          ...(needsStripYear ? { academicYearId: null } : {}),
          page: 1,
        },
        true,
      );
      return;
    }
    if (pendingScopeDowngradeReset) {
      setPendingScopeDowngradeReset(false);
    }
  }, [
    isRestrictedYearScope,
    pendingScopeDowngradeReset,
    query.academicYearId,
    query.page,
    changeQuery,
  ]);

  const listIdentity = useMemo(
    () => serializeClassroomListQuery(effectiveQuery).toString(),
    [effectiveQuery],
  );

  // Cancel stale requests, clear dependent selections and remove obsolete cache on access changes.
  const previousScopeKeyRef = useRef<string | null>(null);
  const currentScopeKey = `${queryScope.generation}:${queryScope.accessRevision}:${queryScope.permissions}:${queryScope.yearScopeMode}`;
  useEffect(() => {
    if (
      previousScopeKeyRef.current !== null &&
      previousScopeKeyRef.current !== currentScopeKey
    ) {
      setSelection({});
      if (isLive) {
        const isObsolete = (queryKey: readonly unknown[]) => {
          const scopeCandidate =
            queryKey[0] === "live" ? queryKey[3] : queryKey[3];
          return !isSameScope(scopeCandidate, queryScope);
        };
        void client.cancelQueries({
          predicate: (q) =>
            (q.queryKey[0] === "live" && q.queryKey[1] === "classrooms") ||
            (q.queryKey[0] === "classrooms" &&
              (q.queryKey[1] === "lookup" || q.queryKey[1] === "import"))
              ? isObsolete(q.queryKey)
              : false,
        });
        client.removeQueries({
          predicate: (q) =>
            (q.queryKey[0] === "live" && q.queryKey[1] === "classrooms") ||
            (q.queryKey[0] === "classrooms" &&
              (q.queryKey[1] === "lookup" || q.queryKey[1] === "import"))
              ? isObsolete(q.queryKey)
              : false,
        });
      }
    }
    previousScopeKeyRef.current = currentScopeKey;
  }, [currentScopeKey, isLive, client, queryScope, setSelection]);

  const demoAcademicYearsQuery = useQuery({
    queryKey: demoClassroomAcademicYearsLookupKey,
    queryFn: ({ signal }) => service.listAcademicYears(signal),
    enabled: !isLive && canViewAcademicYears,
  });

  const liveAcademicYearsQuery = useInfiniteQuery({
    queryKey: liveClassroomAcademicYearsLookupKey(queryScope),
    enabled: isLive && canViewAcademicYears,
    initialPageParam: 1,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
    queryFn: async ({ pageParam, signal }) => {
      let rawMarker: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogAcademicYearsPaged(
          { page: pageParam, pageSize: 25 },
          {
            bearerToken: token,
            signal: signal ?? sessionSignal,
            onResponseMeta: (meta) => {
              rawMarker = meta.headers.yearScope;
            },
          },
        ),
      );
      const scopeMarker = requireYearScopeMarker(rawMarker);
      return {
        items: raw.items.map((item) => ({
          id: item.id,
          name: item.name,
          startDate: item.startDate,
          endDate: item.endDate,
          isCurrent: item.isCurrent,
        })),
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
        scopeMarker,
      };
    },
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.totalCount
        ? lastPage.page + 1
        : undefined,
  });

  const currentAcademicYearQuery = useQuery({
    queryKey: ["live", "classrooms", "current-academic-year", queryScope],
    enabled: isLive && canViewAcademicYears,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    retry: false,
    queryFn: async () => {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getApiCatalogAcademicYearsCurrent({
            bearerToken: token,
            signal: sessionSignal,
          }),
        );
        return {
          id: raw.id,
          name: raw.name,
          startDate: raw.startDate,
          endDate: raw.endDate,
          isCurrent: raw.isCurrent,
        } satisfies AcademicYear;
      } catch (error) {
        if (
          error instanceof HttpError &&
          error.status === 404 &&
          error.problemCode === "current_academic_year_not_selected"
        ) {
          return null;
        }
        throw error;
      }
    },
  });

  const academicYearsQuery = useMemo(
    () =>
      isLive
        ? {
            data: liveAcademicYearsQuery.data
              ? ({
                  items: (() => {
                    const seen = new Set<string>();
                    const result: AcademicYear[] = [];
                    for (const page of liveAcademicYearsQuery.data.pages) {
                      for (const item of page.items) {
                        if (!seen.has(item.id)) {
                          seen.add(item.id);
                          result.push(item);
                        }
                      }
                    }
                    return result;
                  })(),
                  scopeMarker:
                    liveAcademicYearsQuery.data.pages.at(-1)?.scopeMarker ??
                    ("all" as YearScopeMarker),
                } satisfies ScopedAcademicYearsResult)
              : undefined,
            isPending: liveAcademicYearsQuery.isPending,
            isFetching: liveAcademicYearsQuery.isFetching,
            isSuccess: liveAcademicYearsQuery.isSuccess,
            isError: liveAcademicYearsQuery.isError,
            error: liveAcademicYearsQuery.error,
            refetch: liveAcademicYearsQuery.refetch,
          }
        : demoAcademicYearsQuery,
    [
      isLive,
      liveAcademicYearsQuery.data,
      liveAcademicYearsQuery.isPending,
      liveAcademicYearsQuery.isFetching,
      liveAcademicYearsQuery.isSuccess,
      liveAcademicYearsQuery.isError,
      liveAcademicYearsQuery.error,
      liveAcademicYearsQuery.refetch,
      demoAcademicYearsQuery,
    ],
  );

  const demoDivisionsQuery = useQuery({
    queryKey: demoClassroomDivisionsLookupKey,
    queryFn: ({ signal }) => service.listDivisions(signal),
    enabled: !isLive && canViewDivisions,
  });

  const liveDivisionsQuery = useInfiniteQuery({
    queryKey: liveClassroomDivisionsLookupKey(queryScope),
    enabled: isLive && canViewDivisions,
    initialPageParam: 1,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
    queryFn: async ({ pageParam, signal }) => {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogDivisionsPaged(
          { page: pageParam, pageSize: 25 },
          { bearerToken: token, signal: signal ?? sessionSignal },
        ),
      );
      return {
        items: raw.items.map((item) => ({ id: item.id, name: item.name })),
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
      };
    },
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.totalCount
        ? lastPage.page + 1
        : undefined,
  });

  const divisionsQuery = isLive
    ? {
        data: liveDivisionsQuery.data
          ? (() => {
              const seen = new Set<string>();
              const result: Division[] = [];
              for (const page of liveDivisionsQuery.data.pages) {
                for (const item of page.items) {
                  if (!seen.has(item.id)) {
                    seen.add(item.id);
                    result.push(item);
                  }
                }
              }
              return result;
            })()
          : undefined,
        isError: liveDivisionsQuery.isError,
      }
    : demoDivisionsQuery;

  const list = useQuery({
    queryKey: isLive
      ? liveClassroomsListKey(queryScope, effectiveQuery)
      : classroomsListKey(effectiveQuery),
    queryFn: ({ signal }) => service.list(effectiveQuery, signal),
    enabled: canViewClassrooms,
    staleTime: isLive ? 0 : undefined,
    gcTime: isLive ? 0 : undefined,
    refetchOnMount: isLive ? "always" : undefined,
    retry: isLive ? false : undefined,
  });

  const academicYearScopeMarker: YearScopeMarker | undefined =
    isScopedAcademicYearsResult(academicYearsQuery.data)
      ? academicYearsQuery.data.scopeMarker
      : undefined;
  const listScopeMarker: YearScopeMarker | undefined = list.data?.scopeMarker;

  const validListScopeMarker = parseYearScopeMarker(listScopeMarker);
  const validAcademicYearScopeMarker = parseYearScopeMarker(
    academicYearScopeMarker,
  );

  const hasScopeError =
    isLive &&
    ((canViewClassrooms &&
      list.error instanceof YearScopeError &&
      list.error.kind !== "missing-current-year") ||
      (canViewAcademicYears &&
        academicYearsQuery.error instanceof YearScopeError &&
        academicYearsQuery.error.kind !== "missing-current-year"));

  const hasInvalidMarker =
    isLive &&
    ((canViewClassrooms && list.isSuccess && validListScopeMarker === null) ||
      (canViewAcademicYears &&
        academicYearsQuery.isSuccess &&
        validAcademicYearScopeMarker === null));

  const hasMarkerMismatch =
    isLive &&
    canViewClassrooms &&
    canViewAcademicYears &&
    list.isSuccess &&
    academicYearsQuery.isSuccess &&
    validListScopeMarker !== null &&
    validAcademicYearScopeMarker !== null &&
    !isYearScopeMarkerConsistent([
      validListScopeMarker,
      validAcademicYearScopeMarker,
    ]);

  const scopeInconsistent =
    hasScopeError || hasInvalidMarker || hasMarkerMismatch;

  const isMissingCurrentYear =
    isLive &&
    ((canViewClassrooms && isMissingCurrentAcademicYearError(list.error)) ||
      (canViewAcademicYears &&
        isMissingCurrentAcademicYearError(academicYearsQuery.error)));

  const consumedRecoveryRef = useRef<{
    accessKey: string;
    listIdentity: string | null;
  } | null>(null);
  const recoveringRef = useRef(false);
  const isMountedRef = useRef(true);
  const latestListIdentityRef = useRef(listIdentity);
  latestListIdentityRef.current = listIdentity;
  const [isRecoveringScope, setIsRecoveringScope] = useState(false);

  const isRecoveryConsumedForCurrentCycle = useCallback(() => {
    const consumed = consumedRecoveryRef.current;
    if (!consumed || consumed.accessKey !== currentScopeKey) {
      return false;
    }
    if (consumed.listIdentity === null) {
      consumed.listIdentity = listIdentity;
    }
    return consumed.listIdentity === listIdentity;
  }, [currentScopeKey, listIdentity]);

  useEffect(() => {
    if (isRecoveringScope || recoveringRef.current) return;
    const consumed = consumedRecoveryRef.current;
    if (!consumed) return;
    if (consumed.accessKey !== currentScopeKey) {
      consumedRecoveryRef.current = null;
      return;
    }
    if (consumed.listIdentity === null) {
      consumed.listIdentity = listIdentity;
      return;
    }
    if (consumed.listIdentity !== listIdentity) {
      consumedRecoveryRef.current = null;
    }
  }, [isRecoveringScope, currentScopeKey, listIdentity]);

  const runScopeRecovery = useCallback(async () => {
    if (recoveringRef.current) return;
    recoveringRef.current = true;
    setIsRecoveringScope(true);
    try {
      const before = session.state();
      const beforeScope = buildYearReadQueryScope(
        before,
        CLASSROOM_RELEVANT_PERMISSIONS,
      );
      const beforeAccessKey = `${beforeScope.generation}:${beforeScope.accessRevision}:${beforeScope.permissions}:${beforeScope.yearScopeMode}`;
      consumedRecoveryRef.current = {
        accessKey: beforeAccessKey,
        listIdentity: latestListIdentityRef.current,
      };

      await Promise.all([
        client.cancelQueries({ queryKey: liveClassroomListKey }),
        client.cancelQueries({ queryKey: classroomAcademicYearsLookupKey }),
      ]);

      const refreshed = await session.refreshAccess();
      const after = session.state();
      const afterScope = buildYearReadQueryScope(
        after,
        CLASSROOM_RELEVANT_PERMISSIONS,
      );
      const afterAccessKey = `${afterScope.generation}:${afterScope.accessRevision}:${afterScope.permissions}:${afterScope.yearScopeMode}`;

      if (after.generation === before.generation) {
        const scopeChanged =
          afterScope.permissions !== beforeScope.permissions ||
          afterScope.yearScopeMode !== beforeScope.yearScopeMode;
        consumedRecoveryRef.current = {
          accessKey: afterAccessKey,
          listIdentity: scopeChanged ? null : latestListIdentityRef.current,
        };
      } else {
        consumedRecoveryRef.current = null;
      }

      if (refreshed && after.generation === before.generation) {
        if (after.accessRevision === before.accessRevision) {
          await Promise.all([
            canViewClassrooms ? list.refetch() : Promise.resolve(),
            canViewAcademicYears
              ? academicYearsQuery.refetch()
              : Promise.resolve(),
          ]);
        } else {
          const isObsolete = (queryKey: readonly unknown[]) =>
            !isSameScope(queryKey[3], afterScope);
          client.removeQueries({
            predicate: (q) =>
              (q.queryKey[0] === "live" && q.queryKey[1] === "classrooms") ||
              (q.queryKey[0] === "classrooms" &&
                (q.queryKey[1] === "lookup" || q.queryKey[1] === "import"))
                ? isObsolete(q.queryKey)
                : false,
          });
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
    canViewClassrooms,
    canViewAcademicYears,
    list,
    academicYearsQuery,
  ]);

  const triggerAutoScopeRecoveryOnce = useCallback(() => {
    if (
      !isLive ||
      recoveringRef.current ||
      isRecoveryConsumedForCurrentCycle()
    ) {
      return;
    }
    void runScopeRecovery();
  }, [isLive, isRecoveryConsumedForCurrentCycle, runScopeRecovery]);

  useEffect(() => {
    if (
      !isLive ||
      !scopeInconsistent ||
      isRecoveringScope ||
      recoveringRef.current
    ) {
      return;
    }
    if (isRecoveryConsumedForCurrentCycle()) return;
    void runScopeRecovery();
  }, [
    isLive,
    scopeInconsistent,
    isRecoveringScope,
    isRecoveryConsumedForCurrentCycle,
    runScopeRecovery,
  ]);

  const retryScopeRecovery = useCallback(async () => {
    await runScopeRecovery();
  }, [runScopeRecovery]);

  const retryScopedList = useCallback(async () => {
    await Promise.all([
      canViewClassrooms ? list.refetch() : Promise.resolve(),
      canViewAcademicYears ? academicYearsQuery.refetch() : Promise.resolve(),
      isLive && canViewAcademicYears
        ? currentAcademicYearQuery.refetch()
        : Promise.resolve(),
    ]);
  }, [
    canViewClassrooms,
    canViewAcademicYears,
    isLive,
    list,
    academicYearsQuery,
    currentAcademicYearQuery,
  ]);

  const hasVerifiedAcademicYears =
    !canViewAcademicYears ||
    (!isLive
      ? academicYearsQuery.isSuccess
      : academicYearsQuery.isSuccess &&
        !academicYearsQuery.isFetching &&
        validAcademicYearScopeMarker !== null &&
        currentAcademicYearQuery.isSuccess &&
        !currentAcademicYearQuery.isFetching);

  const hasVerifiedList =
    canViewClassrooms &&
    list.isSuccess &&
    (!isLive || (!list.isFetching && validListScopeMarker !== null));

  const rawAcademicYears = useMemo(() => {
    if (!canViewAcademicYears) return [];
    if (
      isLive &&
      (scopeInconsistent ||
        isRecoveringScope ||
        isMissingCurrentYear ||
        !hasVerifiedAcademicYears)
    ) {
      return [];
    }
    const data = academicYearsQuery.data;
    if (!data) return [];
    return isScopedAcademicYearsResult(data) ? data.items : data;
  }, [
    canViewAcademicYears,
    isLive,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    hasVerifiedAcademicYears,
    academicYearsQuery.data,
  ]);

  const currentAcademicYear = useMemo(() => {
    if (!canViewAcademicYears) return null;
    if (
      isLive &&
      (scopeInconsistent ||
        isRecoveringScope ||
        isMissingCurrentYear ||
        !hasVerifiedAcademicYears)
    ) {
      return null;
    }
    if (isLive && currentAcademicYearQuery.isSuccess) {
      return currentAcademicYearQuery.data;
    }
    return rawAcademicYears.find((item) => item.isCurrent) ?? null;
  }, [
    canViewAcademicYears,
    isLive,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    hasVerifiedAcademicYears,
    currentAcademicYearQuery.isSuccess,
    currentAcademicYearQuery.data,
    rawAcademicYears,
  ]);

  const hasMissingCurrentYearState =
    isMissingCurrentYear ||
    (isLive &&
      isRestrictedYearScope &&
      canViewAcademicYears &&
      hasVerifiedAcademicYears &&
      !scopeInconsistent &&
      currentAcademicYear === null);

  const isWaitingForScopedGroup =
    isLive &&
    (isRecoveringScope ||
      (canViewClassrooms && (list.isPending || list.isFetching)) ||
      (canViewClassrooms &&
        canViewAcademicYears &&
        (academicYearsQuery.isPending ||
          academicYearsQuery.isFetching ||
          currentAcademicYearQuery.isPending ||
          currentAcademicYearQuery.isFetching)));

  const hasScopedDependencyError =
    isLive &&
    !isWaitingForScopedGroup &&
    !isMissingCurrentYear &&
    !scopeInconsistent &&
    canViewClassrooms &&
    (list.isError ||
      (canViewAcademicYears &&
        (academicYearsQuery.isError || currentAcademicYearQuery.isError)));

  const hasReliableListScope =
    hasVerifiedList &&
    (!isLive ||
      (hasVerifiedAcademicYears &&
        !isWaitingForScopedGroup &&
        !scopeInconsistent &&
        !hasMissingCurrentYearState &&
        (!canViewAcademicYears ||
          isYearScopeMarkerConsistent([
            validListScopeMarker,
            validAcademicYearScopeMarker,
          ]))));

  useEffect(() => {
    if (
      isLive &&
      !isRecoveringScope &&
      !recoveringRef.current &&
      !scopeInconsistent &&
      !hasMissingCurrentYearState &&
      (hasReliableListScope ||
        (!canViewClassrooms &&
          canViewAcademicYears &&
          hasVerifiedAcademicYears))
    ) {
      consumedRecoveryRef.current = null;
    }
  }, [
    isLive,
    isRecoveringScope,
    scopeInconsistent,
    hasMissingCurrentYearState,
    hasReliableListScope,
    canViewClassrooms,
    canViewAcademicYears,
    hasVerifiedAcademicYears,
  ]);

  const divisions = useMemo(
    () => (canViewDivisions ? (divisionsQuery.data ?? []) : []),
    [canViewDivisions, divisionsQuery.data],
  );

  const loadedYearIds = useMemo(
    () => new Set(rawAcademicYears.map((item) => item.id)),
    [rawAcademicYears],
  );
  const loadedDivisionIds = useMemo(
    () => new Set(divisions.map((item) => item.id)),
    [divisions],
  );

  const missingYearIds = useMemo(() => {
    if (!isLive || !canViewAcademicYears || !hasReliableListScope) return [];
    const ids = new Set<string>();
    for (const item of list.data?.items ?? []) {
      if (!loadedYearIds.has(item.academicYearId)) {
        ids.add(item.academicYearId);
      }
    }
    if (
      effectiveQuery.academicYearId &&
      !loadedYearIds.has(effectiveQuery.academicYearId)
    ) {
      ids.add(effectiveQuery.academicYearId);
    }
    return [...ids];
  }, [
    isLive,
    canViewAcademicYears,
    hasReliableListScope,
    list.data?.items,
    loadedYearIds,
    effectiveQuery.academicYearId,
  ]);

  const missingDivisionIds = useMemo(() => {
    if (!isLive || !canViewDivisions || !hasReliableListScope) return [];
    const ids = new Set<string>();
    for (const item of list.data?.items ?? []) {
      if (!loadedDivisionIds.has(item.divisionId)) {
        ids.add(item.divisionId);
      }
    }
    if (
      effectiveQuery.divisionId &&
      !loadedDivisionIds.has(effectiveQuery.divisionId)
    ) {
      ids.add(effectiveQuery.divisionId);
    }
    return [...ids];
  }, [
    isLive,
    canViewDivisions,
    hasReliableListScope,
    list.data?.items,
    loadedDivisionIds,
    effectiveQuery.divisionId,
  ]);

  const hydratedYearQueries = useQueries({
    queries: missingYearIds.map((yearId) => ({
      queryKey: ["live", "classrooms", "year-by-id", access.generation, yearId],
      enabled: isLive && canViewAcademicYears,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const dto = await session.withToken((token, sessionSignal) =>
          getApiCatalogAcademicYearsById(yearId, {
            bearerToken: token,
            signal: signal ?? sessionSignal,
          }),
        );
        return {
          id: dto.id,
          name: dto.name,
          startDate: dto.startDate,
          endDate: dto.endDate,
          isCurrent: dto.isCurrent,
        } satisfies AcademicYear;
      },
    })),
  });

  const hydratedDivisionQueries = useQueries({
    queries: missingDivisionIds.map((divisionId) => ({
      queryKey: [
        "live",
        "classrooms",
        "division-by-id",
        access.generation,
        divisionId,
      ],
      enabled: isLive && canViewDivisions,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const dto = await session.withToken((token, sessionSignal) =>
          getApiCatalogDivisionsById(divisionId, {
            bearerToken: token,
            signal: signal ?? sessionSignal,
          }),
        );
        return { id: dto.id, name: dto.name } satisfies Division;
      },
    })),
  });

  const yearNameById = useMemo(() => {
    const map = new Map(rawAcademicYears.map((item) => [item.id, item.name]));
    if (currentAcademicYear) {
      map.set(currentAcademicYear.id, currentAcademicYear.name);
    }
    for (const q of hydratedYearQueries) {
      if (q.data) map.set(q.data.id, q.data.name);
    }
    return map;
  }, [rawAcademicYears, currentAcademicYear, hydratedYearQueries]);

  const divisionNameById = useMemo(() => {
    const map = new Map(divisions.map((item) => [item.id, item.name]));
    for (const q of hydratedDivisionQueries) {
      if (q.data) map.set(q.data.id, q.data.name);
    }
    return map;
  }, [divisions, hydratedDivisionQueries]);

  const rows: ClassroomRow[] = useMemo(() => {
    if (!hasReliableListScope) {
      return [];
    }
    return (list.data?.items ?? []).map((item) => ({
      id: item.id,
      academicYearId: item.academicYearId,
      classCode: item.classCode,
      name: item.name,
      divisionId: item.divisionId,
      academicYearName: yearNameById.get(item.academicYearId) ?? "—",
      division: divisionNameById.get(item.divisionId) ?? "—",
    }));
  }, [hasReliableListScope, list.data?.items, yearNameById, divisionNameById]);

  const displayedTotalCount = hasReliableListScope
    ? list.data?.totalCount
    : undefined;

  const clamp = useCallback(
    (page: number) => changeQuery({ page }, true),
    [changeQuery],
  );
  const pages = useClampListPage(
    effectiveQuery.page,
    effectiveQuery.pageSize,
    displayedTotalCount,
    clamp,
  );

  useEffect(() => {
    if (isLive && !hasReliableListScope) {
      if (Object.keys(selection).length === 0) return;
      setSelection({});
      return;
    }
    if (!hasReliableListScope) return;
    const selectedKeys = Object.keys(selection).filter((key) => selection[key]);
    if (selectedKeys.length === 0) return;
    const visibleIds = new Set(rows.map((item) => item.id));
    if (selectedKeys.every((key) => visibleIds.has(key))) return;
    setSelection((current) => {
      const next: Record<string, boolean> = {};
      for (const [key, value] of Object.entries(current)) {
        if (value && visibleIds.has(key)) {
          next[key] = true;
        }
      }
      return next;
    });
  }, [isLive, hasReliableListScope, rows, selection, setSelection]);

  const selectedClassrooms = rows.filter(
    (classroom) => selection[classroom.id],
  );

  const activeScopeMarker: YearScopeMarker | null = !isLive
    ? null
    : canViewClassrooms
      ? hasReliableListScope
        ? validListScopeMarker
        : null
      : canViewAcademicYears
        ? hasVerifiedAcademicYears &&
          !scopeInconsistent &&
          !hasMissingCurrentYearState &&
          !isRecoveringScope
          ? validAcademicYearScopeMarker
          : null
        : null;

  const canExportWorkbook =
    canExportClassrooms &&
    access.status === "verified" &&
    !isRecoveringScope &&
    !scopeInconsistent &&
    !hasMissingCurrentYearState &&
    (!isLive ||
      (canViewClassrooms
        ? hasReliableListScope
        : !canViewAcademicYears || hasVerifiedAcademicYears));

  const exportAbortRef = useRef<AbortController | null>(null);
  const latestExportContextRef = useRef({
    listIdentity,
    effectiveExportYearId: isRestrictedYearScope
      ? null
      : effectiveQuery.academicYearId,
    visibleScopeMarker: activeScopeMarker,
    canExportWorkbook,
    scopeInconsistent,
    hasMissingCurrentYearState,
    isRecoveringScope,
  });

  useEffect(() => {
    latestExportContextRef.current = {
      listIdentity,
      effectiveExportYearId: isRestrictedYearScope
        ? null
        : effectiveQuery.academicYearId,
      visibleScopeMarker: activeScopeMarker,
      canExportWorkbook,
      scopeInconsistent,
      hasMissingCurrentYearState,
      isRecoveringScope,
    };
  }, [
    listIdentity,
    isRestrictedYearScope,
    effectiveQuery.academicYearId,
    activeScopeMarker,
    canExportWorkbook,
    scopeInconsistent,
    hasMissingCurrentYearState,
    isRecoveringScope,
  ]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      exportAbortRef.current?.abort();
      exportAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    exportAbortRef.current?.abort();
    exportAbortRef.current = null;
  }, [currentScopeKey, listIdentity]);

  useEffect(() => {
    if (!canExportWorkbook) {
      exportAbortRef.current?.abort();
      exportAbortRef.current = null;
    }
  }, [canExportWorkbook]);

  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({
        queryKey: isLive ? liveClassroomListKey : classroomListKey,
      }),
      client.invalidateQueries({ queryKey: liveClassroomCountsKey }),
      client.invalidateQueries({ queryKey: classroomSummaryKey }),
      client.invalidateQueries({ queryKey: ["live", "academic-years"] }),
      client.invalidateQueries({ queryKey: ["live", "divisions"] }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
    ]);
  }, [client, isLive]);

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: ClassroomId; draft: ClassroomDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (ids: SelectedClassroomIds) => service.deleteSelected(ids),
    onSuccess: async (_result, ids) => {
      const deletedSet = new Set<string>(ids);
      setSelection((current) => {
        const remaining: Record<string, boolean> = {};
        for (const [key, value] of Object.entries(current)) {
          if (value && !deletedSet.has(key)) {
            remaining[key] = true;
          }
        }
        return remaining;
      });
      await refresh();
    },
    onError: async (error) => {
      if (
        error instanceof ClassroomBulkDeleteError &&
        (error.kind === "uncertain" || error.kind === "not-found")
      ) {
        setSelection({});
        await refresh();
      }
    },
  });

  const exportWorkbook = useMutation({
    mutationFn: async (requestedYearId?: string | null) => {
      if (!canExportWorkbook) {
        throw new YearScopeError(
          "scope-mismatch",
          "Phạm vi năm học chưa được xác minh. Vui lòng đợi dữ liệu tải xong hoặc thử lại.",
        );
      }
      const expectedGeneration = access.generation;
      const expectedAccessRevision = access.accessRevision;
      const expectedYearScopeMode = queryScope.yearScopeMode;
      const expectedListIdentity = listIdentity;
      const expectedExportYearId = isRestrictedYearScope
        ? null
        : (requestedYearId ?? null);
      const expectedScopeMarker = isLive ? activeScopeMarker : null;

      exportAbortRef.current?.abort();
      const abortController = new AbortController();
      exportAbortRef.current = abortController;

      let downloaded;
      try {
        downloaded = await service.exportWorkbook(
          expectedExportYearId,
          abortController.signal,
        );
      } catch (error) {
        if (
          isLive &&
          isMountedRef.current &&
          !abortController.signal.aborted &&
          error instanceof YearScopeError &&
          (error.kind === "missing-header" || error.kind === "malformed-header")
        ) {
          triggerAutoScopeRecoveryOnce();
        }
        throw error;
      } finally {
        if (exportAbortRef.current === abortController) {
          exportAbortRef.current = null;
        }
      }

      if (!isMountedRef.current || abortController.signal.aborted) {
        throw new YearScopeError(
          "scope-mismatch",
          "Ngữ cảnh đã thay đổi trong khi xuất tệp. Vui lòng thực hiện xuất Excel lại.",
        );
      }

      const latestAccess = session.state();
      if (
        latestAccess.status !== "verified" ||
        latestAccess.generation !== expectedGeneration ||
        latestAccess.accessRevision !== expectedAccessRevision ||
        !latestAccess.permissions.has("CLASS:EXPORT") ||
        getYearReadAccessMode(latestAccess.permissions) !==
          expectedYearScopeMode
      ) {
        throw new YearScopeError(
          "scope-mismatch",
          "Quyền truy cập đã thay đổi trong khi xuất tệp. Vui lòng thử lại.",
        );
      }

      const latestContext = latestExportContextRef.current;
      if (
        !latestContext.canExportWorkbook ||
        latestContext.listIdentity !== expectedListIdentity ||
        latestContext.effectiveExportYearId !== expectedExportYearId ||
        latestContext.scopeInconsistent ||
        latestContext.hasMissingCurrentYearState ||
        latestContext.isRecoveringScope
      ) {
        throw new YearScopeError(
          "scope-mismatch",
          "Ngữ cảnh tìm kiếm hoặc phạm vi năm học đã thay đổi trong khi xuất tệp. Vui lòng thực hiện xuất Excel lại.",
        );
      }

      if (isLive) {
        const downloadedMarker = parseYearScopeMarker(downloaded.scopeMarker);
        if (downloadedMarker === null) {
          triggerAutoScopeRecoveryOnce();
          throw new YearScopeError("malformed-header");
        }
        if (
          expectedScopeMarker !== null &&
          (latestContext.visibleScopeMarker === null ||
            downloadedMarker !== expectedScopeMarker ||
            latestContext.visibleScopeMarker !== expectedScopeMarker)
        ) {
          triggerAutoScopeRecoveryOnce();
          throw new YearScopeError(
            "scope-mismatch",
            "Phạm vi năm học đã thay đổi. Hệ thống đã tải lại dữ liệu; vui lòng thực hiện xuất Excel lại.",
          );
        }
      }
      return downloaded;
    },
    onSuccess: ({ blob, filename }) => {
      if (
        !isMountedRef.current ||
        !latestExportContextRef.current.canExportWorkbook
      ) {
        return;
      }
      triggerWorkbookDownload(blob, filename);
    },
  });

  const listImportTemplates = useCallback(
    (signal?: AbortSignal) => service.listImportTemplates(signal),
    [service],
  );

  const downloadBlankTemplate = useCallback(
    async (templateId: string) => {
      const { blob, filename } =
        await service.downloadBlankTemplate(templateId);
      triggerWorkbookDownload(blob, filename);
    },
    [service],
  );

  const previewImport = useCallback(
    (templateId: string, file: Blob, mode?: string, signal?: AbortSignal) =>
      service.previewImport(templateId, file, mode, signal),
    [service],
  );

  const confirmImport = useCallback(
    async (
      templateId: string,
      file: Blob,
      previewToken: string,
      mode?: string,
    ) => {
      const outcome = await service.confirmImport(
        templateId,
        file,
        previewToken,
        mode,
      );
      await refresh();
      return outcome;
    },
    [service, refresh],
  );

  const academicYearLookupUnavailable =
    !canViewAcademicYears ||
    academicYearsQuery.isError ||
    scopeInconsistent ||
    (isRestrictedYearScope &&
      academicYearsQuery.isSuccess &&
      currentAcademicYear === null);
  const divisionLookupUnavailable = !canViewDivisions || divisionsQuery.isError;

  return {
    query: effectiveQuery,
    listIdentity,
    dialogScopeKey: currentScopeKey,
    activeScopeMarker,
    changeQuery,
    search,
    setSearch,
    academicYears: rawAcademicYears,
    currentAcademicYear,
    divisions,
    yearNameById,
    divisionNameById,
    hasMoreYears: isLive ? Boolean(liveAcademicYearsQuery.hasNextPage) : false,
    loadingMoreYears: isLive ? liveAcademicYearsQuery.isFetchingNextPage : false,
    loadMoreYears: isLive
      ? () => {
          void liveAcademicYearsQuery.fetchNextPage();
        }
      : undefined,
    hasMoreDivisions: isLive ? Boolean(liveDivisionsQuery.hasNextPage) : false,
    loadingMoreDivisions: isLive ? liveDivisionsQuery.isFetchingNextPage : false,
    loadMoreDivisions: isLive
      ? () => {
          void liveDivisionsQuery.fetchNextPage();
        }
      : undefined,
    loadDetail: service.get
      ? (id: ClassroomId, signal?: AbortSignal) => service.get!(id, signal)
      : undefined,
    canViewClassrooms,
    canViewAcademicYears,
    canViewDivisions,
    isRestrictedYearScope,
    canSelectYearFilter,
    scopeInconsistent,
    isRecoveringScope,
    isWaitingForScopedGroup,
    hasScopedDependencyError,
    hasReliableListScope,
    displayedTotalCount,
    canExportWorkbook,
    isMissingCurrentYear: hasMissingCurrentYearState,
    retryScopeRecovery,
    retryScopedList,
    academicYearLookupUnavailable,
    divisionLookupUnavailable,
    academicYearLookupMessage: !canViewAcademicYears
      ? "Không có quyền xem danh mục năm học."
      : academicYearsQuery.isError
        ? isMissingCurrentAcademicYearError(academicYearsQuery.error)
          ? "Chưa có năm học hiện tại được chọn."
          : "Không thể tải danh mục năm học."
        : isRestrictedYearScope &&
            academicYearsQuery.isSuccess &&
            currentAcademicYear === null
          ? "Chưa có năm học hiện tại được chọn."
          : null,
    divisionLookupMessage: !canViewDivisions
      ? "Không có quyền xem danh mục ngành."
      : divisionsQuery.isError
        ? "Không thể tải danh mục ngành."
        : null,
    list,
    rows,
    pages,
    selection,
    setSelection,
    selectedClassrooms,
    write,
    remove,
    exportWorkbook,
    importTemplatesQueryKey: isLive
      ? liveClassroomImportTemplatesKey(queryScope)
      : classroomImportTemplatesKey,
    listImportTemplates,
    downloadBlankTemplate,
    previewImport,
    confirmImport,
  };
}
