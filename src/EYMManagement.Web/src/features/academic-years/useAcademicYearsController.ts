import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useDemoAcademicYears } from "@/context/DemoDataContext";
import {
  buildYearReadQueryScope,
  isMissingCurrentAcademicYearError,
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
import {
  parseAcademicYearListQuery,
  parseLiveAcademicYearListQuery,
  serializeAcademicYearListQuery,
} from "./academicYearsListQuery";
import {
  academicYearListKey,
  academicYearSummaryKey,
  academicYearsListKey,
  liveAcademicYearListKey,
} from "./academicYearsQueryKeys";
import {
  type AcademicYearDraft,
  type AcademicYearId,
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
  const access = useAccessState();
  const canViewAcademicYears = access.permissions.has("ACADEMIC_YEAR:VIEW");
  const queryScope = useMemo(
    () => buildYearReadQueryScope(access, ACADEMIC_YEAR_RELEVANT_PERMISSIONS),
    [access],
  );

  const demoService = useDemoAcademicYears();
  const isLive = Boolean(injectedService);
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: isLive ? parseLiveAcademicYearListQuery : parseAcademicYearListQuery,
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
  const liveList = useQuery({
    queryKey: [...liveAcademicYearListKey, queryScope, query.page, query.pageSize],
    queryFn: async () => {
      const page = await injectedService!.page(query);
      if ((page.scopeMarker === "all") !== (queryScope.yearScopeMode === "all-years")) {
        throw new YearScopeError("scope-mismatch");
      }
      return page;
    },
    enabled: isLive && canViewAcademicYears,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    retry: false,
  });
  const list = isLive && (liveList.isFetching || !canViewAcademicYears)
    ? { ...liveList, data: undefined, isPending: true, isError: false, isSuccess: false }
    : isLive ? liveList : demoList;

  const currentYear = useQuery({
    queryKey: ["live", "academic-years", "current", queryScope],
    queryFn: () => injectedService!.getCurrent(),
    enabled: isLive && canViewAcademicYears,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
    retry: false,
  });
  const scopeInconsistent = liveList.error instanceof YearScopeError &&
    liveList.error.kind !== "missing-current-year";
  const isMissingCurrentYear = isMissingCurrentAcademicYearError(liveList.error);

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
      client.invalidateQueries({ queryKey: ["live", "academic-years"] }),
      client.invalidateQueries({ queryKey: liveClassroomListKey }),
      client.invalidateQueries({ queryKey: liveClassroomCountsKey }),
      client.invalidateQueries({ queryKey: classroomAcademicYearsLookupKey }),
      client.invalidateQueries({ queryKey: ["classrooms"] }),
      client.invalidateQueries({ queryKey: ["catechist-assignments"] }),
      client.invalidateQueries({ queryKey: ["attendance-schedules", "registration-context"] }),
      client.invalidateQueries({ queryKey: ["dashboard", "widgets"] }),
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
    currentYear,
    queryScope,
    pageMarker: list.isSuccess ? liveList.data?.scopeMarker : undefined,
    write,
    remove,
  };
}
