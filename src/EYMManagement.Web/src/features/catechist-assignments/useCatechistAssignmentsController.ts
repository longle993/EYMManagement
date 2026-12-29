import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useDemoAcademicYears,
  useDemoCatechistAssignments,
  useDemoCatechists,
  useDemoClassrooms,
} from "@/context/DemoDataContext";
import {
  buildYearReadQueryScope,
  canSelectAcademicYearFilter,
  getYearReadAccessMode,
  hasAcademicYearViewPermission,
  hasCatechistViewPermission,
  isMissingCurrentAcademicYearError,
  isYearScopeMarkerConsistent,
  parseYearScopeMarker,
  useAccessSession,
  useAccessState,
  YearScopeError,
  type YearReadQueryScope,
  type YearScopeMarker,
} from "@/features/access";
import { academicYearSummaryKey } from "@/features/academic-years/academicYearsQueryKeys";
import { formatCatechistFullName } from "@/features/catechists";
import { catechistSummaryKey } from "@/features/catechists/catechistsQueryKeys";
import { classroomSummaryKey } from "@/features/classrooms/classroomsQueryKeys";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import {
  parseCatechistAssignmentListQuery,
  serializeCatechistAssignmentListQuery,
} from "./catechistAssignmentListQuery";
import {
  catechistAssignmentAcademicYearsLookupKey,
  catechistAssignmentClassroomsLookupKey,
  catechistAssignmentListKey,
  catechistAssignmentsListKey,
  catechistAssignmentSummaryKey,
  liveCatechistAssignmentAcademicYearsLookupKey,
  liveCatechistAssignmentCatechistsLookupKey,
  liveCatechistAssignmentClassroomsLookupKey,
  liveCatechistAssignmentDivisionsLookupKey,
  liveCatechistAssignmentListKey,
  liveCatechistAssignmentsListKey,
} from "./catechistAssignmentQueryKeys";
import {
  catechistAssignmentSortColumns,
  catechistAssignmentSortKey,
  type AssignmentClassroomOption,
  type CatechistAssignmentCollectionFilter,
  type CatechistAssignmentDraft,
  type CatechistAssignmentKey,
  type CatechistAssignmentListQuery,
  type CatechistAssignmentRow,
  type CatechistAssignmentsLiveService,
} from "./catechistAssignmentTypes";

const ASSIGNMENT_RELEVANT_PERMISSIONS = [
  "CATECHIST_ASSIGNMENT:VIEW",
  "CATECHIST_ASSIGNMENT:CREATE",
  "CATECHIST_ASSIGNMENT:DELETE",
  "ACADEMIC_YEAR:VIEW",
  "ACADEMIC_YEAR:CREATE",
  "ACADEMIC_YEAR:UPDATE",
  "ACADEMIC_YEAR:DELETE",
  "CLASS:VIEW",
  "DIVISION:VIEW",
  "CATECHIST:VIEW",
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

export function useCatechistAssignmentsController(
  injectedService?: CatechistAssignmentsLiveService,
) {
  const session = useAccessSession();
  const access = useAccessState();
  const isLive = Boolean(injectedService);

  const canViewAssignments = access.permissions.has(
    "CATECHIST_ASSIGNMENT:VIEW",
  );
  const canViewAcademicYears = hasAcademicYearViewPermission(
    access.permissions,
  );
  const canViewClassrooms = access.permissions.has("CLASS:VIEW");
  const canViewDivisions = access.permissions.has("DIVISION:VIEW");
  const canViewCatechists = hasCatechistViewPermission(access.permissions);
  const yearScopeMode = getYearReadAccessMode(access.permissions);
  const isRestrictedYearScope = yearScopeMode === "current-only";
  const canSelectYearFilter = canSelectAcademicYearFilter(access.permissions);

  const queryScope = useMemo(
    () => buildYearReadQueryScope(access, ASSIGNMENT_RELEVANT_PERMISSIONS),
    [access],
  );

  const demoService = useDemoCatechistAssignments();
  const demoAcademicYearsService = useDemoAcademicYears();
  const demoClassroomsService = useDemoClassrooms();
  const demoCatechistsService = useDemoCatechists();
  const client = useQueryClient();

  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseCatechistAssignmentListQuery,
      serialize: serializeCatechistAssignmentListQuery,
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
    if (
      isDowngrade &&
      (query.page !== 1 ||
        query.academicYearId !== null ||
        (!canViewClassrooms && query.classroomId !== null))
    ) {
      setPendingScopeDowngradeReset(true);
    }
  }

  // Normalize restricted URL state before the first fetch.
  // Strip explicit year immediately, keep classroomId when independently verifiable via CLASS:VIEW,
  // drop unverifiable dependent classroomId without CLASS:VIEW, and reset page on scope downgrade.
  const preNormalizedQuery: CatechistAssignmentListQuery = useMemo(() => {
    const stripYear = isRestrictedYearScope && query.academicYearId !== null;
    const dropUnverifiableClassroom =
      (stripYear || pendingScopeDowngradeReset) &&
      !canViewClassrooms &&
      query.classroomId !== null;
    const resetPageForDowngrade =
      pendingScopeDowngradeReset && query.page !== 1;
    if (!stripYear && !dropUnverifiableClassroom && !resetPageForDowngrade) {
      return query;
    }
    return {
      ...query,
      ...(stripYear ? { academicYearId: null, page: 1 } : {}),
      ...(dropUnverifiableClassroom ? { classroomId: null, page: 1 } : {}),
      ...(resetPageForDowngrade ? { page: 1 } : {}),
    };
  }, [
    isRestrictedYearScope,
    pendingScopeDowngradeReset,
    canViewClassrooms,
    query,
  ]);

  useEffect(() => {
    const stripYear = isRestrictedYearScope && query.academicYearId !== null;
    const dropUnverifiableClassroom =
      (stripYear || pendingScopeDowngradeReset) &&
      !canViewClassrooms &&
      query.classroomId !== null;
    const resetPageForDowngrade =
      pendingScopeDowngradeReset && query.page !== 1;
    if (stripYear || dropUnverifiableClassroom || resetPageForDowngrade) {
      changeQuery(
        {
          ...(stripYear ? { academicYearId: null } : {}),
          ...(dropUnverifiableClassroom ? { classroomId: null } : {}),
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
    canViewClassrooms,
    query.academicYearId,
    query.classroomId,
    query.page,
    changeQuery,
  ]);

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
        const matchObsolete = (q: { queryKey: readonly unknown[] }) =>
          q.queryKey[0] === "catechist-assignments" &&
          (q.queryKey[1] === "live" || q.queryKey[1] === "lookup") &&
          !isSameScope(q.queryKey[3], queryScope);
        void client.cancelQueries({ predicate: matchObsolete });
        client.removeQueries({ predicate: matchObsolete });
      }
    }
    previousScopeKeyRef.current = currentScopeKey;
  }, [currentScopeKey, isLive, client, queryScope, setSelection]);

  // Demo queries (never enabled in live mode).
  const demoAcademicYears = useQuery({
    queryKey: academicYearSummaryKey,
    queryFn: () => demoAcademicYearsService.snapshot(),
    enabled: !isLive && canViewAcademicYears,
  });
  const demoClassrooms = useQuery({
    queryKey: classroomSummaryKey,
    queryFn: () => demoClassroomsService.snapshot(),
    enabled: !isLive && canViewClassrooms,
  });
  const demoCatechists = useQuery({
    queryKey: catechistSummaryKey,
    queryFn: () => demoCatechistsService.snapshot(),
    enabled: !isLive && canViewCatechists,
  });
  const demoList = useQuery({
    queryKey: catechistAssignmentsListKey(preNormalizedQuery),
    queryFn: ({ signal }) => demoService.list(preNormalizedQuery, signal),
    enabled: !isLive && canViewAssignments,
  });

  // Live lookup queries (strictly permission-gated).
  const hasLiveAcademicYearsLookup = Boolean(
    injectedService?.listAcademicYears,
  );
  const hasLiveClassroomsLookup = Boolean(injectedService?.listClassrooms);
  const hasLiveDivisionsLookup = Boolean(injectedService?.listDivisions);
  const hasLiveCatechistsLookup = Boolean(injectedService?.listCatechists);

  const liveAcademicYearsQuery = useQuery({
    queryKey: liveCatechistAssignmentAcademicYearsLookupKey(queryScope),
    queryFn: ({ signal }) => injectedService!.listAcademicYears!(signal),
    enabled: isLive && canViewAcademicYears && hasLiveAcademicYearsLookup,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const liveClassroomsQuery = useQuery({
    queryKey: liveCatechistAssignmentClassroomsLookupKey(queryScope),
    queryFn: ({ signal }) => injectedService!.listClassrooms!(signal),
    enabled: isLive && canViewClassrooms && hasLiveClassroomsLookup,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const liveDivisionsQuery = useQuery({
    queryKey: liveCatechistAssignmentDivisionsLookupKey(queryScope),
    queryFn: ({ signal }) => injectedService!.listDivisions!(signal),
    enabled: isLive && canViewDivisions && hasLiveDivisionsLookup,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });

  const liveCatechistsQuery = useQuery({
    queryKey: liveCatechistAssignmentCatechistsLookupKey(queryScope),
    queryFn: ({ signal }) => injectedService!.listCatechists!(signal),
    enabled: isLive && canViewCatechists && hasLiveCatechistsLookup,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });

  const [isRecoveringScope, setIsRecoveringScope] = useState(false);

  const academicYearScopeMarker: YearScopeMarker | undefined =
    liveAcademicYearsQuery.data?.scopeMarker;
  const classroomsScopeMarker: YearScopeMarker | undefined =
    liveClassroomsQuery.data?.scopeMarker;

  const validAcademicYearScopeMarker = parseYearScopeMarker(
    academicYearScopeMarker,
  );
  const validClassroomsScopeMarker = parseYearScopeMarker(
    classroomsScopeMarker,
  );

  const requiresAcademicYearsLookup =
    isLive && canViewAcademicYears && hasLiveAcademicYearsLookup;
  const requiresClassroomsLookup =
    isLive && canViewClassrooms && hasLiveClassroomsLookup;

  const hasVerifiedAcademicYears =
    !requiresAcademicYearsLookup ||
    (liveAcademicYearsQuery.isSuccess &&
      !liveAcademicYearsQuery.isFetching &&
      validAcademicYearScopeMarker !== null);

  const hasVerifiedClassrooms =
    !requiresClassroomsLookup ||
    (liveClassroomsQuery.isSuccess &&
      !liveClassroomsQuery.isFetching &&
      validClassroomsScopeMarker !== null);

  // Wait for all relevant scoped lookups to succeed with valid agreeing markers
  // before deciding whether to retain/drop classroomId or issuing the assignment request.
  const needsClassroomFilterValidation =
    requiresClassroomsLookup && preNormalizedQuery.classroomId !== null;

  const requiresAcademicYearsForClassroomValidation =
    needsClassroomFilterValidation && requiresAcademicYearsLookup;

  const classroomsLookupVerified = hasVerifiedClassrooms;

  const academicYearsLookupVerified =
    !requiresAcademicYearsForClassroomValidation || hasVerifiedAcademicYears;

  const classroomValidationLookupsPending =
    needsClassroomFilterValidation &&
    (isRecoveringScope ||
      liveClassroomsQuery.isPending ||
      liveClassroomsQuery.isFetching ||
      (requiresAcademicYearsForClassroomValidation &&
        (liveAcademicYearsQuery.isPending ||
          liveAcademicYearsQuery.isFetching)));

  const classroomValidationLookupsErrored =
    needsClassroomFilterValidation &&
    !classroomValidationLookupsPending &&
    (liveClassroomsQuery.isError ||
      (requiresAcademicYearsForClassroomValidation &&
        liveAcademicYearsQuery.isError));

  const classroomValidationMarkersValidAndConsistent =
    classroomsLookupVerified &&
    academicYearsLookupVerified &&
    (!requiresAcademicYearsForClassroomValidation ||
      isYearScopeMarkerConsistent([
        validClassroomsScopeMarker,
        validAcademicYearScopeMarker,
      ]));

  const canEvaluateClassroomFilter =
    !isLive ||
    !needsClassroomFilterValidation ||
    (!isRecoveringScope && classroomValidationMarkersValidAndConsistent);

  const staleClassroomFilter = useMemo(() => {
    if (!preNormalizedQuery.classroomId) return false;
    if (!canViewClassrooms) return false;
    if (isLive) {
      if (!canEvaluateClassroomFilter || !liveClassroomsQuery.isSuccess) {
        return false;
      }
      const allowedClassrooms = preNormalizedQuery.academicYearId
        ? liveClassroomsQuery.data.items.filter(
            (item) => item.academicYearId === preNormalizedQuery.academicYearId,
          )
        : liveClassroomsQuery.data.items;
      return !allowedClassrooms.some(
        (item) => item.id === preNormalizedQuery.classroomId,
      );
    }
    if (!demoClassrooms.isSuccess) return false;
    const demoCurrentYearId =
      isRestrictedYearScope && demoAcademicYears.isSuccess
        ? (demoAcademicYears.data.find((y) => y.isCurrent)?.id ?? null)
        : null;
    const targetYearId = isRestrictedYearScope
      ? demoCurrentYearId
      : preNormalizedQuery.academicYearId;
    const allowedDemoClassrooms = targetYearId
      ? demoClassrooms.data.filter(
          (item) => item.academicYearId === targetYearId,
        )
      : demoClassrooms.data;
    return !allowedDemoClassrooms.some(
      (item) => item.id === preNormalizedQuery.classroomId,
    );
  }, [
    preNormalizedQuery.classroomId,
    preNormalizedQuery.academicYearId,
    isLive,
    canViewClassrooms,
    isRestrictedYearScope,
    canEvaluateClassroomFilter,
    liveClassroomsQuery.isSuccess,
    liveClassroomsQuery.data,
    demoClassrooms.isSuccess,
    demoClassrooms.data,
    demoAcademicYears.isSuccess,
    demoAcademicYears.data,
  ]);

  const effectiveQuery: CatechistAssignmentListQuery = useMemo(() => {
    if (!staleClassroomFilter) return preNormalizedQuery;
    return {
      ...preNormalizedQuery,
      classroomId: null,
      page: 1,
    };
  }, [staleClassroomFilter, preNormalizedQuery]);

  const serverFilter: CatechistAssignmentCollectionFilter = useMemo(
    () => ({
      academicYearId: isRestrictedYearScope
        ? null
        : effectiveQuery.academicYearId,
      classroomId: effectiveQuery.classroomId,
      catechistId: effectiveQuery.catechistId,
    }),
    [
      isRestrictedYearScope,
      effectiveQuery.academicYearId,
      effectiveQuery.classroomId,
      effectiveQuery.catechistId,
    ],
  );

  const liveAssignmentsQuery = useQuery({
    queryKey: liveCatechistAssignmentsListKey(queryScope, serverFilter),
    queryFn: ({ signal }) => injectedService!.list(serverFilter, signal),
    enabled: isLive && canViewAssignments && canEvaluateClassroomFilter,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const listIdentity = useMemo(
    () => serializeCatechistAssignmentListQuery(effectiveQuery).toString(),
    [effectiveQuery],
  );
  const recoveryIntentIdentity = useMemo(
    () => serializeCatechistAssignmentListQuery(preNormalizedQuery).toString(),
    [preNormalizedQuery],
  );

  // Scoped marker correlation & recovery (TC-10).
  const listScopeMarker: YearScopeMarker | undefined =
    liveAssignmentsQuery.data?.scopeMarker ??
    liveAssignmentsQuery.data?.yearScopeMarker;
  const validListScopeMarker = parseYearScopeMarker(listScopeMarker);

  const hasScopeError =
    isLive &&
    ((canViewAssignments &&
      liveAssignmentsQuery.error instanceof YearScopeError &&
      liveAssignmentsQuery.error.kind !== "missing-current-year") ||
      (canViewAcademicYears &&
        hasLiveAcademicYearsLookup &&
        liveAcademicYearsQuery.error instanceof YearScopeError &&
        liveAcademicYearsQuery.error.kind !== "missing-current-year") ||
      (canViewClassrooms &&
        hasLiveClassroomsLookup &&
        liveClassroomsQuery.error instanceof YearScopeError &&
        liveClassroomsQuery.error.kind !== "missing-current-year"));

  const hasInvalidMarker =
    isLive &&
    ((canViewAssignments &&
      liveAssignmentsQuery.isSuccess &&
      validListScopeMarker === null) ||
      (canViewAcademicYears &&
        hasLiveAcademicYearsLookup &&
        liveAcademicYearsQuery.isSuccess &&
        validAcademicYearScopeMarker === null) ||
      (canViewClassrooms &&
        hasLiveClassroomsLookup &&
        liveClassroomsQuery.isSuccess &&
        validClassroomsScopeMarker === null));

  const activeMarkers: YearScopeMarker[] = [];
  if (
    isLive &&
    canViewAssignments &&
    liveAssignmentsQuery.isSuccess &&
    validListScopeMarker !== null
  ) {
    activeMarkers.push(validListScopeMarker);
  }
  if (
    isLive &&
    canViewAcademicYears &&
    hasLiveAcademicYearsLookup &&
    liveAcademicYearsQuery.isSuccess &&
    validAcademicYearScopeMarker !== null
  ) {
    activeMarkers.push(validAcademicYearScopeMarker);
  }
  if (
    isLive &&
    canViewClassrooms &&
    hasLiveClassroomsLookup &&
    liveClassroomsQuery.isSuccess &&
    validClassroomsScopeMarker !== null
  ) {
    activeMarkers.push(validClassroomsScopeMarker);
  }

  const hasMarkerMismatch =
    isLive &&
    activeMarkers.length > 1 &&
    !isYearScopeMarkerConsistent(activeMarkers);

  const scopeInconsistent =
    hasScopeError || hasInvalidMarker || hasMarkerMismatch;

  const isMissingCurrentYear =
    isLive &&
    ((canViewAssignments &&
      isMissingCurrentAcademicYearError(liveAssignmentsQuery.error)) ||
      (canViewAcademicYears &&
        hasLiveAcademicYearsLookup &&
        isMissingCurrentAcademicYearError(liveAcademicYearsQuery.error)) ||
      (canViewClassrooms &&
        hasLiveClassroomsLookup &&
        isMissingCurrentAcademicYearError(liveClassroomsQuery.error)));

  const consumedRecoveryRef = useRef<{
    accessKey: string;
    intentIdentity: string | null;
  } | null>(null);
  const recoveringRef = useRef(false);
  const isMountedRef = useRef(true);
  const latestRecoveryIntentRef = useRef(recoveryIntentIdentity);
  latestRecoveryIntentRef.current = recoveryIntentIdentity;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isRecoveryConsumedForCurrentCycle = useCallback(() => {
    const consumed = consumedRecoveryRef.current;
    if (!consumed || consumed.accessKey !== currentScopeKey) {
      return false;
    }
    if (consumed.intentIdentity === null) {
      consumed.intentIdentity = recoveryIntentIdentity;
    }
    return consumed.intentIdentity === recoveryIntentIdentity;
  }, [currentScopeKey, recoveryIntentIdentity]);

  useEffect(() => {
    if (isRecoveringScope || recoveringRef.current) return;
    const consumed = consumedRecoveryRef.current;
    if (!consumed) return;
    if (consumed.accessKey !== currentScopeKey) {
      consumedRecoveryRef.current = null;
      return;
    }
    if (consumed.intentIdentity === null) {
      consumed.intentIdentity = recoveryIntentIdentity;
      return;
    }
    if (consumed.intentIdentity !== recoveryIntentIdentity) {
      consumedRecoveryRef.current = null;
    }
  }, [isRecoveringScope, currentScopeKey, recoveryIntentIdentity]);

  const runScopeRecovery = useCallback(async () => {
    if (recoveringRef.current) return;
    recoveringRef.current = true;
    setIsRecoveringScope(true);
    try {
      const before = session.state();
      const beforeScope = buildYearReadQueryScope(
        before,
        ASSIGNMENT_RELEVANT_PERMISSIONS,
      );
      const beforeAccessKey = `${beforeScope.generation}:${beforeScope.accessRevision}:${beforeScope.permissions}:${beforeScope.yearScopeMode}`;
      consumedRecoveryRef.current = {
        accessKey: beforeAccessKey,
        intentIdentity: latestRecoveryIntentRef.current,
      };

      await Promise.all([
        client.cancelQueries({ queryKey: liveCatechistAssignmentListKey }),
        client.cancelQueries({
          queryKey: catechistAssignmentAcademicYearsLookupKey,
        }),
        client.cancelQueries({
          queryKey: catechistAssignmentClassroomsLookupKey,
        }),
      ]);

      const refreshed = await session.refreshAccess();
      const after = session.state();
      const afterScope = buildYearReadQueryScope(
        after,
        ASSIGNMENT_RELEVANT_PERMISSIONS,
      );
      const afterAccessKey = `${afterScope.generation}:${afterScope.accessRevision}:${afterScope.permissions}:${afterScope.yearScopeMode}`;

      if (after.generation === before.generation) {
        const scopeChanged =
          afterScope.permissions !== beforeScope.permissions ||
          afterScope.yearScopeMode !== beforeScope.yearScopeMode;
        consumedRecoveryRef.current = {
          accessKey: afterAccessKey,
          intentIdentity: scopeChanged ? null : latestRecoveryIntentRef.current,
        };
      } else {
        consumedRecoveryRef.current = null;
      }

      if (refreshed && after.generation === before.generation) {
        if (after.accessRevision === before.accessRevision) {
          if (needsClassroomFilterValidation) {
            client.removeQueries({ queryKey: liveCatechistAssignmentListKey });
            await Promise.all([
              requiresAcademicYearsLookup
                ? liveAcademicYearsQuery.refetch()
                : Promise.resolve(),
              requiresClassroomsLookup
                ? liveClassroomsQuery.refetch()
                : Promise.resolve(),
            ]);
          } else {
            await Promise.all([
              canViewAssignments && canEvaluateClassroomFilter
                ? liveAssignmentsQuery.refetch()
                : Promise.resolve(),
              requiresAcademicYearsLookup
                ? liveAcademicYearsQuery.refetch()
                : Promise.resolve(),
              requiresClassroomsLookup
                ? liveClassroomsQuery.refetch()
                : Promise.resolve(),
            ]);
          }
        } else {
          const matchObsolete = (q: { queryKey: readonly unknown[] }) =>
            q.queryKey[0] === "catechist-assignments" &&
            (q.queryKey[1] === "live" || q.queryKey[1] === "lookup") &&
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
    needsClassroomFilterValidation,
    canViewAssignments,
    canEvaluateClassroomFilter,
    requiresAcademicYearsLookup,
    requiresClassroomsLookup,
    liveAssignmentsQuery,
    liveAcademicYearsQuery,
    liveClassroomsQuery,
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

  // Wait for enabled scoped queries before rendering joined rows so markers are verified first.
  const isLoadingScopedGroup =
    isLive &&
    (isRecoveringScope ||
      classroomValidationLookupsPending ||
      (canViewAssignments &&
        canEvaluateClassroomFilter &&
        (liveAssignmentsQuery.isPending || liveAssignmentsQuery.isFetching)) ||
      (requiresAcademicYearsLookup &&
        (liveAcademicYearsQuery.isPending ||
          liveAcademicYearsQuery.isFetching)) ||
      (requiresClassroomsLookup &&
        (liveClassroomsQuery.isPending || liveClassroomsQuery.isFetching)));

  const hasScopedDependencyError =
    isLive &&
    !isLoadingScopedGroup &&
    !isMissingCurrentYear &&
    !scopeInconsistent &&
    canViewAssignments &&
    (classroomValidationLookupsErrored ||
      liveAssignmentsQuery.isError ||
      (requiresAcademicYearsLookup && liveAcademicYearsQuery.isError) ||
      (requiresClassroomsLookup && liveClassroomsQuery.isError));

  const hasVerifiedAssignments =
    canViewAssignments &&
    liveAssignmentsQuery.isSuccess &&
    !liveAssignmentsQuery.isFetching &&
    validListScopeMarker !== null;

  const hasReliableListScope =
    !isLive ||
    (hasVerifiedAssignments &&
      hasVerifiedAcademicYears &&
      hasVerifiedClassrooms &&
      canEvaluateClassroomFilter &&
      !isLoadingScopedGroup &&
      !scopeInconsistent &&
      !isMissingCurrentYear &&
      !hasScopedDependencyError);

  // Normalize an invalid classroomId out of the URL only after all scoped markers agree,
  // so unconfirmed saved classroom intent survives an A->B designation switch during the first read.
  const canCommitStaleClassroomStrip =
    !isLive ||
    (canViewAssignments
      ? hasReliableListScope
      : !isLoadingScopedGroup &&
        !isRecoveringScope &&
        !scopeInconsistent &&
        !isMissingCurrentYear &&
        hasVerifiedAcademicYears &&
        hasVerifiedClassrooms);

  useEffect(() => {
    if (staleClassroomFilter && canCommitStaleClassroomStrip) {
      changeQuery(
        {
          classroomId: null,
          page: 1,
          ...(search.trim() !== query.q ? { q: search } : {}),
        },
        true,
      );
    }
  }, [
    staleClassroomFilter,
    canCommitStaleClassroomStrip,
    changeQuery,
    search,
    query.q,
  ]);

  useEffect(() => {
    if (
      isLive &&
      !isLoadingScopedGroup &&
      !isRecoveringScope &&
      !recoveringRef.current &&
      !scopeInconsistent &&
      !isMissingCurrentYear &&
      (!canViewAssignments || hasVerifiedAssignments) &&
      hasVerifiedAcademicYears &&
      hasVerifiedClassrooms
    ) {
      consumedRecoveryRef.current = null;
    }
  }, [
    isLive,
    isLoadingScopedGroup,
    isRecoveringScope,
    scopeInconsistent,
    isMissingCurrentYear,
    canViewAssignments,
    hasVerifiedAssignments,
    hasVerifiedAcademicYears,
    hasVerifiedClassrooms,
  ]);

  const academicYears = useMemo(() => {
    if (!canViewAcademicYears) return [];
    if (!isLive) return demoAcademicYears.data ?? [];
    if (
      scopeInconsistent ||
      isRecoveringScope ||
      isMissingCurrentYear ||
      !hasVerifiedAcademicYears
    ) {
      return [];
    }
    return liveAcademicYearsQuery.data?.items ?? [];
  }, [
    canViewAcademicYears,
    isLive,
    demoAcademicYears.data,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    hasVerifiedAcademicYears,
    liveAcademicYearsQuery.data,
  ]);

  const currentAcademicYear = useMemo(() => {
    if (!isRestrictedYearScope || !canViewAcademicYears) return null;
    if (
      isLive &&
      (scopeInconsistent ||
        isRecoveringScope ||
        isMissingCurrentYear ||
        !hasVerifiedAcademicYears)
    ) {
      return null;
    }
    return (
      academicYears.find((item) => item.isCurrent) ?? academicYears[0] ?? null
    );
  }, [
    isRestrictedYearScope,
    canViewAcademicYears,
    isLive,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    hasVerifiedAcademicYears,
    academicYears,
  ]);

  const classrooms: readonly AssignmentClassroomOption[] = useMemo(() => {
    if (!canViewClassrooms) return [];
    if (!isLive) return demoClassrooms.data ?? [];
    if (
      scopeInconsistent ||
      isRecoveringScope ||
      isMissingCurrentYear ||
      !hasVerifiedClassrooms
    ) {
      return [];
    }
    return liveClassroomsQuery.data?.items ?? [];
  }, [
    canViewClassrooms,
    isLive,
    demoClassrooms.data,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    hasVerifiedClassrooms,
    liveClassroomsQuery.data,
  ]);

  const divisions = useMemo(() => {
    if (!isLive || !canViewDivisions) return [];
    return liveDivisionsQuery.data ?? [];
  }, [isLive, canViewDivisions, liveDivisionsQuery.data]);

  const catechists = useMemo(() => {
    if (!canViewCatechists) return [];
    if (!isLive) return demoCatechists.data ?? [];
    return liveCatechistsQuery.data ?? [];
  }, [
    canViewCatechists,
    isLive,
    demoCatechists.data,
    liveCatechistsQuery.data,
  ]);

  // Client-side join, search, stable sort, and local paging over the authorized live collection.
  const livePage = useMemo(() => {
    if (!isLive) return undefined;
    if (!hasReliableListScope || !liveAssignmentsQuery.data) {
      return undefined;
    }

    const yearsById = new Map(academicYears.map((item) => [item.id, item]));
    const classroomsById = new Map(classrooms.map((item) => [item.id, item]));
    const divisionsById = new Map(divisions.map((item) => [item.id, item]));
    const catechistsById = new Map(catechists.map((item) => [item.id, item]));
    const term = normalizeVietnamese(effectiveQuery.q);

    const rows: CatechistAssignmentRow[] = liveAssignmentsQuery.data.items
      .map((item) => {
        const year = yearsById.get(item.academicYearId);
        const classroom = classroomsById.get(item.classroomId);
        const division = classroom?.divisionId
          ? divisionsById.get(classroom.divisionId)
          : undefined;
        const catechist = catechistsById.get(item.catechistId);
        return {
          id: item.id,
          academicYearId: item.academicYearId,
          classroomId: item.classroomId,
          catechistId: item.catechistId,
          academicYearName: year?.name ?? item.academicYearId,
          classCode: classroom?.classCode ?? item.classroomId,
          classroomName: classroom?.name ?? "—",
          divisionName: division?.name ?? "—",
          catechistName: catechist
            ? formatCatechistFullName(catechist)
            : item.catechistId,
        };
      })
      .filter(
        (row) =>
          !term ||
          normalizeVietnamese(
            `${row.academicYearName} ${row.classCode} ${row.classroomName} ${row.catechistName}`,
          ).includes(term),
      );

    const direction = effectiveQuery.sort.endsWith("-desc") ? -1 : 1;
    const column =
      catechistAssignmentSortColumns[
        catechistAssignmentSortKey(effectiveQuery.sort)
      ];
    rows.sort((a, b) => {
      const primary = viCollator.compare(a[column], b[column]);
      if (primary !== 0) return direction * primary;
      const codeTie = viCollator.compare(a.classCode, b.classCode);
      if (codeTie !== 0) return codeTie;
      const nameTie = viCollator.compare(a.catechistName, b.catechistName);
      if (nameTie !== 0) return nameTie;
      return a.id.localeCompare(b.id);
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
    hasReliableListScope,
    liveAssignmentsQuery.data,
    academicYears,
    classrooms,
    divisions,
    catechists,
    effectiveQuery.q,
    effectiveQuery.sort,
    effectiveQuery.page,
    effectiveQuery.pageSize,
  ]);

  const activePage = isLive ? livePage : demoList.data;
  const rows = useMemo(() => activePage?.items ?? [], [activePage]);

  const list = useMemo(() => {
    if (!isLive) {
      return {
        isPending: canViewAssignments && demoList.isPending,
        isError: canViewAssignments && demoList.isError,
        isSuccess: canViewAssignments && demoList.isSuccess,
        data: demoList.data,
        error: demoList.error,
        refetch: () => demoList.refetch(),
      };
    }
    return {
      isPending: isLoadingScopedGroup,
      isError: hasScopedDependencyError,
      isSuccess:
        hasReliableListScope && canViewAssignments && livePage !== undefined,
      data: livePage,
      error:
        liveAssignmentsQuery.error ??
        liveClassroomsQuery.error ??
        liveAcademicYearsQuery.error,
      refetch: async () => {
        await Promise.all([
          canViewAssignments && canEvaluateClassroomFilter
            ? liveAssignmentsQuery.refetch()
            : Promise.resolve(),
          requiresAcademicYearsLookup
            ? liveAcademicYearsQuery.refetch()
            : Promise.resolve(),
          requiresClassroomsLookup
            ? liveClassroomsQuery.refetch()
            : Promise.resolve(),
        ]);
      },
    };
  }, [
    isLive,
    canViewAssignments,
    demoList,
    isLoadingScopedGroup,
    hasScopedDependencyError,
    hasReliableListScope,
    canEvaluateClassroomFilter,
    liveAssignmentsQuery,
    livePage,
    requiresAcademicYearsLookup,
    liveAcademicYearsQuery,
    requiresClassroomsLookup,
    liveClassroomsQuery,
  ]);

  const clamp = useCallback(
    (page: number) => changeQuery({ page }, true),
    [changeQuery],
  );
  const pages = useClampListPage(
    effectiveQuery.page,
    effectiveQuery.pageSize,
    isLive && !hasReliableListScope ? undefined : activePage?.totalCount,
    clamp,
  );

  // Prune stale selection entries that are no longer in the visible authorized rows.
  useEffect(() => {
    if (isLive && !hasReliableListScope) {
      if (Object.keys(selection).length === 0) return;
      setSelection({});
      return;
    }
    if (isLoadingScopedGroup) return;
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
  }, [isLive, hasReliableListScope, isLoadingScopedGroup, rows, selection, setSelection]);

  const selectedAssignments = useMemo(
    () => rows.filter((assignment) => selection[assignment.id]),
    [rows, selection],
  );

  const refresh = useCallback(async () => {
    if (isLive) {
      await client.invalidateQueries({
        queryKey: liveCatechistAssignmentListKey,
      });
      return;
    }
    await Promise.all([
      client.invalidateQueries({ queryKey: catechistAssignmentListKey }),
      client.invalidateQueries({ queryKey: catechistAssignmentSummaryKey }),
    ]);
  }, [client, isLive]);

  const create = useMutation({
    mutationFn: (draft: CatechistAssignmentDraft) =>
      isLive ? injectedService!.create(draft) : demoService.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (target: CatechistAssignmentKey & { readonly id: string }) =>
      isLive
        ? injectedService!.remove({
            academicYearId: target.academicYearId,
            classroomId: target.classroomId,
            catechistId: target.catechistId,
          })
        : demoService.remove(target.id),
    onSuccess: async (_result, target) => {
      setSelection((current) => {
        const remaining = { ...current };
        delete remaining[target.id];
        return remaining;
      });
      await refresh();
    },
    onError: async () => {
      if (isLive) {
        await refresh();
      }
    },
  });

  const academicYearLookupUnavailable =
    !canViewAcademicYears ||
    (isLive &&
      (liveAcademicYearsQuery.isError ||
        scopeInconsistent ||
        !hasVerifiedAcademicYears ||
        (isRestrictedYearScope &&
          hasVerifiedAcademicYears &&
          currentAcademicYear === null)));

  const classroomLookupUnavailable =
    !canViewClassrooms ||
    (isLive &&
      (liveClassroomsQuery.isError ||
        scopeInconsistent ||
        !hasVerifiedClassrooms));

  const catechistLookupUnavailable =
    !canViewCatechists || (isLive && liveCatechistsQuery.isError);

  const academicYearLookupMessage = !canViewAcademicYears
    ? "Không có quyền xem danh mục năm học."
    : isLive && liveAcademicYearsQuery.isError
      ? isMissingCurrentAcademicYearError(liveAcademicYearsQuery.error)
        ? "Chưa có năm học hiện tại được chọn."
        : "Không thể tải danh mục năm học."
      : isLive &&
          isRestrictedYearScope &&
          hasVerifiedAcademicYears &&
          currentAcademicYear === null
        ? "Chưa có năm học hiện tại được chọn."
        : null;

  const classroomLookupMessage = !canViewClassrooms
    ? "Không có quyền xem danh mục lớp học."
    : isLive && liveClassroomsQuery.isError
      ? isMissingCurrentAcademicYearError(liveClassroomsQuery.error)
        ? "Chưa có năm học hiện tại được chọn."
        : "Không thể tải danh mục lớp học."
      : null;

  const catechistLookupMessage = !canViewCatechists
    ? "Không có quyền xem danh mục giáo lý viên."
    : isLive && liveCatechistsQuery.isError
      ? "Không thể tải danh mục giáo lý viên."
      : null;

  const activeScopeMarker: YearScopeMarker | null = !isLive
    ? null
    : canViewAssignments
      ? hasReliableListScope
        ? validListScopeMarker
        : null
      : !scopeInconsistent && !isMissingCurrentYear && !isRecoveringScope
        ? ((hasVerifiedAcademicYears ? validAcademicYearScopeMarker : null) ??
          (hasVerifiedClassrooms ? validClassroomsScopeMarker : null) ??
          null)
        : null;

  return {
    isLive,
    query: effectiveQuery,
    listIdentity,
    dialogScopeKey: currentScopeKey,
    activeScopeMarker,
    changeQuery,
    search,
    setSearch,
    academicYears,
    currentAcademicYear,
    classrooms,
    catechists,
    canViewAssignments,
    canViewAcademicYears,
    canViewClassrooms,
    canViewCatechists,
    isRestrictedYearScope,
    canSelectYearFilter,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    retryScopeRecovery,
    academicYearLookupUnavailable,
    classroomLookupUnavailable,
    catechistLookupUnavailable,
    academicYearLookupMessage,
    classroomLookupMessage,
    catechistLookupMessage,
    list,
    rows,
    pages,
    selection,
    setSelection,
    selectedAssignments,
    create,
    remove,
  };
}
