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
  requireYearScopeMarker,
  useAccessSession,
  useAccessState,
  YearScopeError,
  type YearReadQueryScope,
  type YearScopeMarker,
} from "@/features/access";
import { academicYearSummaryKey } from "@/features/academic-years/academicYearsQueryKeys";
import type { AcademicYear } from "@/features/academic-years/academicYearsTypes";
import { formatCatechistFullName } from "@/features/catechists";
import { catechistSummaryKey } from "@/features/catechists/catechistsQueryKeys";
import type { Catechist } from "@/features/catechists/catechistsTypes";
import { classroomSummaryKey } from "@/features/classrooms/classroomsQueryKeys";
import type { LiveClassroomRecord } from "@/features/classrooms/classroomsTypes";
import type { Division } from "@/features/divisions/divisionTypes";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  getApiCatalogAcademicYearsById,
  getApiCatalogAcademicYearsCurrent,
  getApiCatalogAcademicYearsPaged,
} from "@/services/generated/academic-years/academic-years";
import {
  getApiCatalogCatechistsById,
  getApiCatalogCatechistsPaged,
} from "@/services/generated/catechists/catechists";
import {
  getApiCatalogClassroomsById,
  getApiCatalogClassroomsPaged,
} from "@/services/generated/classrooms/classrooms";
import { getApiCatalogDivisionsById } from "@/services/generated/divisions/divisions";
import { HttpError } from "@/services/http";
import {
  parseCatechistAssignmentListQuery,
  parseLiveCatechistAssignmentListQuery,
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
  liveCatechistAssignmentListKey,
} from "./catechistAssignmentQueryKeys";
import type {
  AssignmentClassroomOption,
  CatechistAssignmentDraft,
  CatechistAssignmentListQuery,
  CatechistAssignmentRow,
  CatechistAssignmentsLiveService,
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

const DENIED_LABEL = "Không có quyền xem";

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
      parse: isLive
        ? parseLiveCatechistAssignmentListQuery
        : parseCatechistAssignmentListQuery,
      serialize: serializeCatechistAssignmentListQuery,
    });

  const [catechistSearch, setCatechistSearch] = useState("");
  const [isRecoveringScope, setIsRecoveringScope] = useState(false);
  const consumedRecoveryKeyRef = useRef<string | null>(null);
  const recoveringRef = useRef(false);

  const preNormalizedQuery: CatechistAssignmentListQuery = useMemo(() => {
    const stripYear = isRestrictedYearScope && query.academicYearId !== null;
    if (!stripYear) return query;
    return { ...query, academicYearId: null, page: 1 };
  }, [isRestrictedYearScope, query]);

  useEffect(() => {
    if (isRestrictedYearScope && query.academicYearId !== null) {
      changeQuery({ academicYearId: null, page: 1 }, true);
    }
  }, [isRestrictedYearScope, query.academicYearId, changeQuery]);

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
          q.queryKey[1] === "catechist-assignments" &&
          !isSameScope(q.queryKey[3], queryScope);
        void client.cancelQueries({ predicate: matchObsolete });
        client.removeQueries({ predicate: matchObsolete });
      }
    }
    previousScopeKeyRef.current = currentScopeKey;
  }, [currentScopeKey, isLive, client, queryScope, setSelection]);

  // --- DEMO MODE QUERIES ---
  const demoYearsQuery = useQuery({
    queryKey: catechistAssignmentAcademicYearsLookupKey,
    queryFn: () => demoAcademicYearsService.snapshot(),
    enabled: !isLive,
  });
  const demoClassroomsQuery = useQuery({
    queryKey: catechistAssignmentClassroomsLookupKey,
    queryFn: () => demoClassroomsService.snapshot(),
    enabled: !isLive,
  });
  const demoCatechistsQuery = useQuery({
    queryKey: ["catechist-assignments", "demo-catechists"],
    queryFn: () => demoCatechistsService.snapshot(),
    enabled: !isLive,
  });
  const demoListQuery = useQuery({
    queryKey: catechistAssignmentsListKey(preNormalizedQuery),
    queryFn: ({ signal }) => demoService.list(preNormalizedQuery, signal),
    enabled: !isLive,
  });

  // --- LIVE MODE: VERIFIED YEAR RESOLUTION ---
  const hasClassroomCandidate = Boolean(preNormalizedQuery.classroomId);
  const hasYearCandidate =
    Boolean(preNormalizedQuery.academicYearId) && canSelectYearFilter;
  const useCurrentYearFirst =
    isLive && canViewAcademicYears && !hasYearCandidate;

  const verifiedClassroomQuery = useQuery({
    queryKey: [
      "live",
      "catechist-assignments",
      "verified-classroom",
      queryScope,
      preNormalizedQuery.classroomId,
    ],
    enabled:
      isLive &&
      hasClassroomCandidate &&
      canViewClassrooms &&
      !useCurrentYearFirst,
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    queryFn: async () => {
      const dto = await session.withToken((token, signal) =>
        getApiCatalogClassroomsById(preNormalizedQuery.classroomId!, {
          bearerToken: token,
          signal,
        }),
      );
      return {
        id: dto.id,
        academicYearId: dto.academicYearId,
        classCode: dto.classCode,
        name: dto.name,
        divisionId: dto.divisionId,
      } satisfies LiveClassroomRecord;
    },
  });

  const verifiedYearQuery = useQuery({
    queryKey: [
      "live",
      "catechist-assignments",
      "verified-year",
      queryScope,
      preNormalizedQuery.academicYearId,
    ],
    enabled: isLive && hasYearCandidate && canViewAcademicYears,
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    queryFn: async () => {
      const dto = await session.withToken((token, signal) =>
        getApiCatalogAcademicYearsById(preNormalizedQuery.academicYearId!, {
          bearerToken: token,
          signal,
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
  });

  const currentYearQuery = useQuery({
    queryKey: ["live", "catechist-assignments", "current-year", queryScope],
    enabled: useCurrentYearFirst,
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    queryFn: async () => {
      try {
        const dto = await session.withToken((token, signal) =>
          getApiCatalogAcademicYearsCurrent({
            bearerToken: token,
            signal,
          }),
        );
        return {
          id: dto.id,
          name: dto.name,
          startDate: dto.startDate,
          endDate: dto.endDate,
          isCurrent: dto.isCurrent,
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

  const contextResolution = useMemo(() => {
    if (!isLive) {
      return {
        state: "resolved" as const,
        yearId: preNormalizedQuery.academicYearId ?? "",
      };
    }
    if (useCurrentYearFirst) {
      if (currentYearQuery.isPending || currentYearQuery.isFetching) {
        return { state: "loading" as const };
      }
      if (currentYearQuery.isError) {
        return {
          state: "error" as const,
          message: "Không thể tải năm học hiện tại.",
        };
      }
      if (currentYearQuery.data === null) {
        return { state: "missing-current-year" as const };
      }
      return { state: "resolved" as const, yearId: currentYearQuery.data!.id };
    }
    if (hasClassroomCandidate) {
      if (!canViewClassrooms) {
        return {
          state: "no-context" as const,
          message:
            "Bạn không có quyền xem thông tin lớp học để xác định năm học.",
        };
      }
      if (
        verifiedClassroomQuery.isPending ||
        verifiedClassroomQuery.isFetching
      ) {
        return { state: "loading" as const };
      }
      if (verifiedClassroomQuery.isError || !verifiedClassroomQuery.data) {
        return {
          state: "invalid" as const,
          message:
            "Không tìm thấy lớp học hoặc lớp học không thuộc phạm vi được phép xem.",
        };
      }
      const roomYearId = verifiedClassroomQuery.data.academicYearId;
      if (
        preNormalizedQuery.academicYearId &&
        preNormalizedQuery.academicYearId !== roomYearId
      ) {
        return {
          state: "invalid" as const,
          message: "Lớp học đã chọn không thuộc năm học trong đường dẫn.",
        };
      }
      return { state: "resolved" as const, yearId: roomYearId };
    }

    if (hasYearCandidate) {
      if (!canViewAcademicYears) {
        return {
          state: "no-context" as const,
          message:
            "Bạn không có quyền xem danh mục năm học. Vui lòng mở phân công từ chi tiết lớp học.",
        };
      }
      if (verifiedYearQuery.isPending || verifiedYearQuery.isFetching) {
        return { state: "loading" as const };
      }
      if (verifiedYearQuery.isError || !verifiedYearQuery.data) {
        return {
          state: "invalid" as const,
          message: "Không tìm thấy năm học đã chọn trong phạm vi được phép xem.",
        };
      }
      return { state: "resolved" as const, yearId: verifiedYearQuery.data.id };
    }

    return {
      state: "no-context" as const,
      message:
        "Bạn không có quyền xem năm học. Vui lòng mở từ chi tiết lớp học được phép xem hoặc liên hệ quản trị viên.",
    };
  }, [
    isLive,
    useCurrentYearFirst,
    hasClassroomCandidate,
    hasYearCandidate,
    canViewClassrooms,
    canViewAcademicYears,
    preNormalizedQuery.academicYearId,
    verifiedClassroomQuery.isPending,
    verifiedClassroomQuery.isFetching,
    verifiedClassroomQuery.isError,
    verifiedClassroomQuery.data,
    verifiedYearQuery.isPending,
    verifiedYearQuery.isFetching,
    verifiedYearQuery.isError,
    verifiedYearQuery.data,
    currentYearQuery.isPending,
    currentYearQuery.isFetching,
    currentYearQuery.isError,
    currentYearQuery.data,
  ]);

  const verifiedAcademicYearId =
    contextResolution.state === "resolved" ? contextResolution.yearId : null;

  // --- LIVE MODE: PAGED ASSIGNMENTS ---
  const livePageQuery = useQuery({
    queryKey: [
      ...liveCatechistAssignmentListKey,
      queryScope,
      verifiedAcademicYearId,
      preNormalizedQuery.classroomId,
      preNormalizedQuery.catechistId,
      preNormalizedQuery.page,
      preNormalizedQuery.pageSize,
    ],
    enabled:
      isLive &&
      canViewAssignments &&
      Boolean(verifiedAcademicYearId) &&
      Boolean(injectedService?.page),
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    queryFn: () =>
      injectedService!.page!(
        verifiedAcademicYearId!,
        {
          classroomId: preNormalizedQuery.classroomId,
          catechistId: preNormalizedQuery.catechistId,
        },
        {
          page: preNormalizedQuery.page,
          pageSize: preNormalizedQuery.pageSize,
        },
      ),
  });

  // --- LIVE MODE: PAGED PICKERS ---
  const liveYearsPicker = useInfiniteQuery({
    queryKey: liveCatechistAssignmentAcademicYearsLookupKey(queryScope),
    enabled: isLive && canSelectYearFilter,
    initialPageParam: 1,
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    queryFn: async ({ pageParam }) => {
      let rawMarker: string | undefined;
      const raw = await session.withToken((token, signal) =>
        getApiCatalogAcademicYearsPaged(
          { page: pageParam, pageSize: 25 },
          {
            bearerToken: token,
            signal,
            onResponseMeta: (meta) => {
              rawMarker = meta.headers.yearScope;
            },
          },
        ),
      );
      requireYearScopeMarker(rawMarker);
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
      };
    },
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.totalCount
        ? lastPage.page + 1
        : undefined,
  });

  const liveClassroomsPicker = useInfiniteQuery({
    queryKey: [
      ...liveCatechistAssignmentClassroomsLookupKey(queryScope),
      verifiedAcademicYearId,
    ],
    enabled: isLive && canViewClassrooms && Boolean(verifiedAcademicYearId),
    initialPageParam: 1,
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    queryFn: async ({ pageParam }) => {
      let rawMarker: string | undefined;
      const raw = await session.withToken((token, signal) =>
        getApiCatalogClassroomsPaged(
          {
            page: pageParam,
            pageSize: 25,
            academicYearId: verifiedAcademicYearId!,
          },
          {
            bearerToken: token,
            signal,
            onResponseMeta: (meta) => {
              rawMarker = meta.headers.yearScope;
            },
          },
        ),
      );
      return {
        items: raw.items.map((item) => ({
          id: item.id,
          academicYearId: item.academicYearId,
          classCode: item.classCode,
          name: item.name,
          divisionId: item.divisionId,
        })),
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
        scopeMarker: parseYearScopeMarker(rawMarker),
      };
    },
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.totalCount
        ? lastPage.page + 1
        : undefined,
  });

  const trimmedCatechistSearch = catechistSearch.trim();
  const liveCatechistsPicker = useInfiniteQuery({
    queryKey: [
      ...liveCatechistAssignmentCatechistsLookupKey(queryScope),
      trimmedCatechistSearch,
    ],
    enabled: isLive && canViewCatechists,
    initialPageParam: 1,
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    queryFn: async ({ pageParam, signal }) => {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistsPaged(
          {
            page: pageParam,
            pageSize: 25,
            ...(trimmedCatechistSearch ? { q: trimmedCatechistSearch } : {}),
          },
          { bearerToken: token, signal: signal ?? sessionSignal },
        ),
      );
      return {
        items: raw.items.map((item) => ({
          id: item.id,
          saintName: item.saintName ?? "",
          surnameAndMiddleName: item.surnameAndMiddleName,
          givenName: item.givenName,
          dateOfBirth: item.dateOfBirth,
        })),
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

  const academicYears: AcademicYear[] = useMemo(() => {
    if (!isLive) return [...(demoYearsQuery.data ?? [])];
    const map = new Map<string, AcademicYear>();
    for (const page of liveYearsPicker.data?.pages ?? []) {
      for (const item of page.items) map.set(item.id, item);
    }
    if (currentYearQuery.data)
      map.set(currentYearQuery.data.id, currentYearQuery.data);
    if (verifiedYearQuery.data)
      map.set(verifiedYearQuery.data.id, verifiedYearQuery.data);
    return [...map.values()];
  }, [
    isLive,
    demoYearsQuery.data,
    liveYearsPicker.data?.pages,
    currentYearQuery.data,
    verifiedYearQuery.data,
  ]);

  const classrooms: AssignmentClassroomOption[] = useMemo(() => {
    if (!isLive) return [...(demoClassroomsQuery.data ?? [])];
    const map = new Map<string, AssignmentClassroomOption>();
    for (const page of liveClassroomsPicker.data?.pages ?? []) {
      for (const item of page.items) map.set(item.id, item);
    }
    if (verifiedClassroomQuery.data) {
      map.set(verifiedClassroomQuery.data.id, verifiedClassroomQuery.data);
    }
    return [...map.values()];
  }, [
    isLive,
    demoClassroomsQuery.data,
    liveClassroomsPicker.data?.pages,
    verifiedClassroomQuery.data,
  ]);

  const catechists: Catechist[] = useMemo(() => {
    if (!isLive) return [...(demoCatechistsQuery.data ?? [])];
    const map = new Map<string, Catechist>();
    for (const page of liveCatechistsPicker.data?.pages ?? []) {
      for (const item of page.items) map.set(item.id, item);
    }
    return [...map.values()];
  }, [isLive, demoCatechistsQuery.data, liveCatechistsPicker.data?.pages]);

  // --- LIVE MODE: EXACT-ID HYDRATION FOR VISIBLE ROWS ---
  const liveItems = useMemo(
    () => (isLive ? (livePageQuery.data?.items ?? []) : []),
    [isLive, livePageQuery.data?.items],
  );

  const missingYearIds = useMemo(() => {
    if (!isLive || !canViewAcademicYears) return [];
    const known = new Set(academicYears.map((y) => y.id));
    return [
      ...new Set(
        liveItems.map((i) => i.academicYearId).filter((id) => !known.has(id)),
      ),
    ];
  }, [isLive, canViewAcademicYears, academicYears, liveItems]);

  const missingClassroomIds = useMemo(() => {
    if (!isLive || !canViewClassrooms) return [];
    const known = new Set(classrooms.map((c) => c.id));
    return [
      ...new Set(
        liveItems.map((i) => i.classroomId).filter((id) => !known.has(id)),
      ),
    ];
  }, [isLive, canViewClassrooms, classrooms, liveItems]);

  const missingCatechistIds = useMemo(() => {
    if (!isLive || !canViewCatechists) return [];
    const known = new Set(catechists.map((c) => c.id));
    const ids = new Set(
      liveItems.map((i) => i.catechistId).filter((id) => !known.has(id)),
    );
    if (preNormalizedQuery.catechistId && !known.has(preNormalizedQuery.catechistId)) {
      ids.add(preNormalizedQuery.catechistId);
    }
    return [...ids];
  }, [
    isLive,
    canViewCatechists,
    catechists,
    liveItems,
    preNormalizedQuery.catechistId,
  ]);

  const hydratedYearQueries = useQueries({
    queries: missingYearIds.map((yearId) => ({
      queryKey: ["live", "catechist-assignments", "year-id", access.generation, yearId],
      enabled: isLive && canViewAcademicYears,
      retry: false,
      staleTime: 60_000,
      queryFn: async () => {
        const dto = await session.withToken((token, signal) =>
          getApiCatalogAcademicYearsById(yearId, { bearerToken: token, signal }),
        );
        return dto;
      },
    })),
  });

  const hydratedClassroomQueries = useQueries({
    queries: missingClassroomIds.map((classroomId) => ({
      queryKey: ["live", "catechist-assignments", "room-id", access.generation, classroomId],
      enabled: isLive && canViewClassrooms,
      retry: false,
      staleTime: 60_000,
      queryFn: async () => {
        const dto = await session.withToken((token, signal) =>
          getApiCatalogClassroomsById(classroomId, { bearerToken: token, signal }),
        );
        return dto;
      },
    })),
  });

  const hydratedCatechistQueries = useQueries({
    queries: missingCatechistIds.map((catechistId) => ({
      queryKey: ["live", "catechist-assignments", "cat-id", access.generation, catechistId],
      enabled: isLive && canViewCatechists,
      retry: false,
      staleTime: 60_000,
      queryFn: async () => {
        const dto = await session.withToken((token, signal) =>
          getApiCatalogCatechistsById(catechistId, { bearerToken: token, signal }),
        );
        return {
          id: dto.id,
          saintName: dto.saintName ?? "",
          surnameAndMiddleName: dto.surnameAndMiddleName,
          givenName: dto.givenName,
          dateOfBirth: dto.dateOfBirth,
        } satisfies Catechist;
      },
    })),
  });

  const classroomMap = useMemo(() => {
    const map = new Map<string, AssignmentClassroomOption>();
    for (const c of classrooms) map.set(c.id, c);
    for (const q of hydratedClassroomQueries) {
      if (q.data) map.set(q.data.id, q.data);
    }
    return map;
  }, [classrooms, hydratedClassroomQueries]);

  const divisionIdsToHydrate = useMemo(() => {
    if (!isLive || !canViewDivisions || !canViewClassrooms) return [];
    const ids = new Set<string>();
    for (const item of liveItems) {
      const room = classroomMap.get(item.classroomId);
      if (room?.divisionId) ids.add(room.divisionId);
    }
    return [...ids];
  }, [isLive, canViewDivisions, canViewClassrooms, liveItems, classroomMap]);

  const hydratedDivisionQueries = useQueries({
    queries: divisionIdsToHydrate.map((divisionId) => ({
      queryKey: ["live", "catechist-assignments", "div-id", access.generation, divisionId],
      enabled: isLive && canViewDivisions,
      retry: false,
      staleTime: 60_000,
      queryFn: async () => {
        const dto = await session.withToken((token, signal) =>
          getApiCatalogDivisionsById(divisionId, { bearerToken: token, signal }),
        );
        return { id: dto.id, name: dto.name } satisfies Division;
      },
    })),
  });

  const yearNameById = useMemo(() => {
    const map = new Map(academicYears.map((y) => [y.id, y.name]));
    for (const q of hydratedYearQueries) {
      if (q.data) map.set(q.data.id, q.data.name);
    }
    return map;
  }, [academicYears, hydratedYearQueries]);

  const catechistMap = useMemo(() => {
    const map = new Map(catechists.map((c) => [c.id, c]));
    for (const q of hydratedCatechistQueries) {
      if (q.data) map.set(q.data.id, q.data);
    }
    return map;
  }, [catechists, hydratedCatechistQueries]);

  const divisionNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const q of hydratedDivisionQueries) {
      if (q.data) map.set(q.data.id, q.data.name);
    }
    return map;
  }, [hydratedDivisionQueries]);

  const rows: CatechistAssignmentRow[] = useMemo(() => {
    if (!isLive) return demoListQuery.data?.items ?? [];
    return liveItems.map((item) => {
      const room = canViewClassrooms ? classroomMap.get(item.classroomId) : undefined;
      const cat = canViewCatechists ? catechistMap.get(item.catechistId) : undefined;
      return {
        id: item.id,
        academicYearId: item.academicYearId,
        classroomId: item.classroomId,
        catechistId: item.catechistId,
        academicYearName: !canViewAcademicYears
          ? DENIED_LABEL
          : (yearNameById.get(item.academicYearId) ?? "—"),
        classCode: !canViewClassrooms
          ? DENIED_LABEL
          : (room?.classCode ?? "—"),
        classroomName: !canViewClassrooms
          ? DENIED_LABEL
          : (room?.name ?? "—"),
        divisionName: !canViewDivisions || !canViewClassrooms
          ? DENIED_LABEL
          : (room?.divisionId
              ? (divisionNameById.get(room.divisionId) ?? "—")
              : "—"),
        catechistName: !canViewCatechists
          ? DENIED_LABEL
          : (cat ? formatCatechistFullName(cat) : "—"),
      };
    });
  }, [
    isLive,
    demoListQuery.data?.items,
    liveItems,
    canViewAcademicYears,
    canViewClassrooms,
    canViewDivisions,
    canViewCatechists,
    yearNameById,
    classroomMap,
    divisionNameById,
    catechistMap,
  ]);

  const totalCount = isLive
    ? livePageQuery.data?.totalCount
    : demoListQuery.data?.totalCount;

  const clamp = useCallback(
    (page: number) => changeQuery({ page }, true),
    [changeQuery],
  );
  const pages = useClampListPage(
    preNormalizedQuery.page,
    preNormalizedQuery.pageSize,
    totalCount,
    clamp,
  );

  const selectedAssignments = rows.filter((row) => selection[row.id]);
  const listIdentity = useMemo(
    () => serializeCatechistAssignmentListQuery(preNormalizedQuery).toString(),
    [preNormalizedQuery],
  );

  const activeScopeMarker: YearScopeMarker | null =
    isLive && livePageQuery.data?.scopeMarker
      ? parseYearScopeMarker(livePageQuery.data.scopeMarker)
      : null;

  const currentAcademicYear = useMemo(() => {
    if (!isLive) {
      return academicYears.find((y) => y.isCurrent) ?? academicYears[0] ?? null;
    }
    return currentYearQuery.data ?? academicYears.find((y) => y.isCurrent) ?? null;
  }, [isLive, currentYearQuery.data, academicYears]);

  const refresh = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: catechistAssignmentListKey }),
      client.invalidateQueries({ queryKey: catechistAssignmentSummaryKey }),
      client.invalidateQueries({ queryKey: liveCatechistAssignmentListKey }),
      client.invalidateQueries({ queryKey: academicYearSummaryKey }),
      client.invalidateQueries({ queryKey: classroomSummaryKey }),
      client.invalidateQueries({ queryKey: catechistSummaryKey }),
    ]);
  }, [client]);

  const create = useMutation({
    mutationFn: (draft: CatechistAssignmentDraft) =>
      injectedService
        ? injectedService.create(draft)
        : demoService.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (target: CatechistAssignmentRow) =>
      injectedService
        ? injectedService.remove({
            academicYearId: target.academicYearId,
            classroomId: target.classroomId,
            catechistId: target.catechistId,
          })
        : demoService.remove(target.id),
    onSuccess: async (_result, target) => {
      const removedId = target.id;
      setSelection((current) => {
        if (!current[removedId]) return current;
        const next = { ...current };
        delete next[removedId];
        return next;
      });
      await refresh();
    },
  });

  const isMissingCurrentYear =
    isLive &&
    (contextResolution.state === "missing-current-year" ||
      isMissingCurrentAcademicYearError(livePageQuery.error));

  const classroomScopeMarker =
    liveClassroomsPicker.data?.pages.at(-1)?.scopeMarker ?? null;
  const pageScopeMarker = livePageQuery.data?.scopeMarker
    ? parseYearScopeMarker(livePageQuery.data.scopeMarker)
    : null;
  const markerModeMismatch =
    isLive &&
    pageScopeMarker !== null &&
    (pageScopeMarker === "all") !== (queryScope.yearScopeMode === "all-years");
  const markerCrossQueryMismatch =
    isLive &&
    pageScopeMarker !== null &&
    classroomScopeMarker !== null &&
    !isYearScopeMarkerConsistent([pageScopeMarker, classroomScopeMarker]);

  const scopeInconsistent =
    isLive &&
    (markerModeMismatch ||
      markerCrossQueryMismatch ||
      (livePageQuery.error instanceof YearScopeError &&
        livePageQuery.error.kind !== "missing-current-year"));

  const recoveryCycleKey = `${queryScope.generation}:${queryScope.permissions}:${queryScope.yearScopeMode}`;
  useEffect(() => {
    if (!isLive || !scopeInconsistent || recoveringRef.current) return;
    if (consumedRecoveryKeyRef.current === recoveryCycleKey) return;
    consumedRecoveryKeyRef.current = recoveryCycleKey;
    recoveringRef.current = true;
    setIsRecoveringScope(true);
    void session
      .refreshAccess()
      .catch(() => undefined)
      .finally(async () => {
        await Promise.all([
          livePageQuery.refetch(),
          liveClassroomsPicker.refetch(),
        ]);
        recoveringRef.current = false;
        setIsRecoveringScope(false);
      });
  }, [
    isLive,
    scopeInconsistent,
    recoveryCycleKey,
    session,
    livePageQuery,
    liveClassroomsPicker,
  ]);

  const retryScopeRecovery = useCallback(async () => {
    consumedRecoveryKeyRef.current = null;
    const tasks: Promise<unknown>[] = [];
    if (useCurrentYearFirst) tasks.push(currentYearQuery.refetch());
    if (isLive && hasYearCandidate && canViewAcademicYears) {
      tasks.push(verifiedYearQuery.refetch());
    }
    if (
      isLive &&
      hasClassroomCandidate &&
      canViewClassrooms &&
      !useCurrentYearFirst
    ) {
      tasks.push(verifiedClassroomQuery.refetch());
    }
    if (isLive && canViewClassrooms && Boolean(verifiedAcademicYearId)) {
      tasks.push(liveClassroomsPicker.refetch());
    }
    if (
      isLive &&
      canViewAssignments &&
      Boolean(verifiedAcademicYearId) &&
      Boolean(injectedService?.page)
    ) {
      tasks.push(livePageQuery.refetch());
    }
    await Promise.all(tasks);
  }, [
    isLive,
    useCurrentYearFirst,
    hasYearCandidate,
    hasClassroomCandidate,
    canViewAcademicYears,
    canViewClassrooms,
    canViewAssignments,
    verifiedAcademicYearId,
    injectedService?.page,
    currentYearQuery,
    verifiedYearQuery,
    verifiedClassroomQuery,
    liveClassroomsPicker,
    livePageQuery,
  ]);

  const liveWaiting =
    contextResolution.state === "loading" ||
    (contextResolution.state === "resolved" &&
      (livePageQuery.isPending || livePageQuery.isFetching));

  const list = isLive
    ? {
        data:
          !liveWaiting && !scopeInconsistent && livePageQuery.data
            ? {
                items: rows,
                page: livePageQuery.data.page,
                pageSize: livePageQuery.data.pageSize,
                totalCount: livePageQuery.data.totalCount,
              }
            : undefined,
        isPending: liveWaiting,
        isError:
          !liveWaiting &&
          (contextResolution.state === "error" ||
            (contextResolution.state === "resolved" && livePageQuery.isError)),
        isSuccess:
          !liveWaiting &&
          !scopeInconsistent &&
          contextResolution.state === "resolved" &&
          livePageQuery.isSuccess,
        refetch: retryScopeRecovery,
      }
    : demoListQuery;

  return {
    isLive,
    query: preNormalizedQuery,
    verifiedAcademicYearId,
    contextResolution,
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
    yearNameById,
    hasMoreYears: isLive ? Boolean(liveYearsPicker.hasNextPage) : false,
    loadingMoreYears: isLive ? liveYearsPicker.isFetchingNextPage : false,
    loadMoreYears: isLive ? () => void liveYearsPicker.fetchNextPage() : undefined,
    hasMoreClassrooms: isLive ? Boolean(liveClassroomsPicker.hasNextPage) : false,
    loadingMoreClassrooms: isLive ? liveClassroomsPicker.isFetchingNextPage : false,
    loadMoreClassrooms: isLive
      ? () => void liveClassroomsPicker.fetchNextPage()
      : undefined,
    hasMoreCatechists: isLive ? Boolean(liveCatechistsPicker.hasNextPage) : false,
    loadingMoreCatechists: isLive ? liveCatechistsPicker.isFetchingNextPage : false,
    loadMoreCatechists: isLive
      ? () => void liveCatechistsPicker.fetchNextPage()
      : undefined,
    catechistSearch,
    setCatechistSearch,
    canViewAssignments,
    canViewAcademicYears,
    isRestrictedYearScope,
    canSelectYearFilter,
    scopeInconsistent,
    isRecoveringScope,
    isMissingCurrentYear,
    retryScopeRecovery,
    academicYearLookupUnavailable:
      isLive && (!canViewAcademicYears || liveYearsPicker.isError),
    classroomLookupUnavailable:
      isLive && (!canViewClassrooms || liveClassroomsPicker.isError),
    catechistLookupUnavailable:
      isLive && (!canViewCatechists || liveCatechistsPicker.isError),
    academicYearLookupMessage:
      isLive && !canViewAcademicYears
        ? "Không có quyền xem danh mục năm học."
        : null,
    classroomLookupMessage:
      isLive && !canViewClassrooms ? "Không có quyền xem danh mục lớp học." : null,
    catechistLookupMessage:
      isLive && !canViewCatechists
        ? "Không có quyền xem danh mục giáo lý viên."
        : null,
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
