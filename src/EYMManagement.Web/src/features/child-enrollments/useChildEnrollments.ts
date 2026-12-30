import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildYearReadQueryScope,
  isYearScopeMarkerConsistent,
  useAccessSession,
  useAccessState,
  type YearScopeMarker,
} from "@/features/access";
import { getApiCatalogChildrenById } from "@/services/generated/children/children";
import { getApiCatalogClassroomsById } from "@/services/generated/classrooms/classrooms";
import {
  ChildEnrollmentRuleError,
  createChildEnrollmentsService,
  type ChildEnrollmentPage,
  type ChildEnrollmentRecord,
  type EnrollmentContext,
} from "./childEnrollmentsService";

export const ENROLLMENT_PAGE_SIZE = 25;

const ENROLLMENT_PERMISSIONS = [
  "CHILD_ENROLLMENT:VIEW",
  "CHILD_ENROLLMENT:CREATE",
  "CHILD_ENROLLMENT:UPDATE",
  "CHILD_ENROLLMENT:DELETE",
  "CHILD:VIEW",
  "CLASS:VIEW",
] as const;

export type ReferenceLabelState =
  | { kind: "pending" }
  | { kind: "available"; label: string }
  | { kind: "denied" }
  | { kind: "unavailable" };

function formatChildLabel(dto: {
  saintName?: string | null;
  surnameAndMiddleName: string;
  givenName: string;
}): string {
  return [dto.saintName?.trim(), dto.surnameAndMiddleName.trim(), dto.givenName.trim()]
    .filter(Boolean)
    .join(" ");
}

export function useChildEnrollments(context: EnrollmentContext) {
  const session = useAccessSession();
  const access = useAccessState();
  const client = useQueryClient();

  const canView = access.permissions.has("CHILD_ENROLLMENT:VIEW");
  const canCreate = access.permissions.has("CHILD_ENROLLMENT:CREATE");
  const canUpdate = access.permissions.has("CHILD_ENROLLMENT:UPDATE");
  const canDelete = access.permissions.has("CHILD_ENROLLMENT:DELETE");
  const canViewChildren = access.permissions.has("CHILD:VIEW");
  const canViewClassrooms = access.permissions.has("CLASS:VIEW");

  const scope = useMemo(
    () => buildYearReadQueryScope(access, ENROLLMENT_PERMISSIONS),
    [access],
  );
  const service = useMemo(
    () => createChildEnrollmentsService(session),
    [session],
  );

  const [page, setPage] = useState(1);
  const [reconciliationRequired, setReconciliationRequired] = useState(false);
  const [reconcileNotice, setReconcileNotice] = useState<string | null>(null);
  const [establishedScope, setEstablishedScope] = useState<{
    identity: string;
    marker: YearScopeMarker;
  } | null>(null);

  const contextKey =
    context.kind === "classroom"
      ? `classroom:${context.classroomId}:${context.academicYearId}`
      : `child:${context.childId}`;

  useEffect(() => {
    setPage(1);
    setReconciliationRequired(false);
    setReconcileNotice(null);
  }, [contextKey, access.generation]);

  const authorityIdentity = JSON.stringify([contextKey, scope]);

  const listQueryKey = useMemo(
    () => ["child-enrollments", "page", scope, contextKey, page] as const,
    [scope, contextKey, page],
  );

  const listQuery = useQuery({
    queryKey: listQueryKey,
    enabled: access.status === "verified" && canView,
    refetchOnWindowFocus: false,
    retry: false,
    refetchOnReconnect: "always",
    // Keep the session-scoped read shared across Strict Mode remounts.
    queryFn: () => service.page(context, { page, pageSize: ENROLLMENT_PAGE_SIZE }),
  });

  const marker = listQuery.data?.scopeMarker;
  const establishedMarker =
    establishedScope?.identity === authorityIdentity ? establishedScope.marker : null;
  const markerMatches = useCallback(
    (value: YearScopeMarker) =>
      (value === "all") === (scope.yearScopeMode === "all-years") &&
      (establishedMarker === null ||
        isYearScopeMarkerConsistent([establishedMarker, value])),
    [scope.yearScopeMode, establishedMarker],
  );
  const scopeMismatch = marker !== undefined && !markerMatches(marker);

  useEffect(() => {
    if (marker && !scopeMismatch && establishedMarker === null) {
      setEstablishedScope({ identity: authorityIdentity, marker });
    }
  }, [authorityIdentity, establishedMarker, marker, scopeMismatch]);

  const items: readonly ChildEnrollmentRecord[] = useMemo(
    () =>
      access.status === "verified" && canView && !scopeMismatch && listQuery.isSuccess
        ? listQuery.data?.items ?? []
        : [],
    [access.status, canView, scopeMismatch, listQuery.isSuccess, listQuery.data?.items],
  );
  const totalCount = items.length ? listQuery.data?.totalCount ?? 0 : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / ENROLLMENT_PAGE_SIZE));

  const isCurrentAuthority = useCallback(() => {
    const live = session.state();
    return live.status === "verified" &&
      live.generation === scope.generation &&
      live.accessRevision === scope.accessRevision;
  }, [session, scope.generation, scope.accessRevision]);

  const retryList = useCallback(async () => {
    const result = await listQuery.refetch();
    if (
      isCurrentAuthority() && result.isSuccess && result.data &&
      (result.data.scopeMarker === "all") === (scope.yearScopeMode === "all-years")
    ) {
      setEstablishedScope({ identity: authorityIdentity, marker: result.data.scopeMarker });
      setReconciliationRequired(false);
      setReconcileNotice(null);
    }
  }, [authorityIdentity, isCurrentAuthority, listQuery, scope.yearScopeMode]);

  // Hydrate labels by exact ID only when permitted.
  const childIds = useMemo(
    () =>
      context.kind === "classroom" && canViewChildren
        ? [...new Set(items.map((item) => item.childId))]
        : [],
    [context.kind, canViewChildren, items],
  );

  const classroomIds = useMemo(
    () =>
      context.kind === "child" && canViewClassrooms
        ? [...new Set(items.map((item) => item.classroomId))]
        : [],
    [context.kind, canViewClassrooms, items],
  );

  const childDetailQueries = useQueries({
    queries: childIds.map((childId) => ({
      queryKey: ["child-enrollments", "child-label", scope, marker, childId],
      enabled: canViewChildren && !scopeMismatch,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const dto = await session.withToken((token, sessionSignal) =>
          getApiCatalogChildrenById(childId, {
            bearerToken: token,
            signal: signal ?? sessionSignal,
          }),
        );
        return formatChildLabel(dto);
      },
    })),
  });

  const classroomDetailQueries = useQueries({
    queries: classroomIds.map((classroomId) => ({
      queryKey: [
        "child-enrollments",
        "classroom-label",
        scope,
        marker,
        classroomId,
      ],
      enabled: canViewClassrooms && !scopeMismatch,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const dto = await session.withToken((token, sessionSignal) =>
          getApiCatalogClassroomsById(classroomId, {
            bearerToken: token,
            signal: signal ?? sessionSignal,
          }),
        );
        return `${dto.classCode} — ${dto.name}`;
      },
    })),
  });

  const getRowLabel = useCallback(
    (record: ChildEnrollmentRecord): ReferenceLabelState => {
      if (context.kind === "classroom") {
        if (!canViewChildren) return { kind: "denied" };
        const idx = childIds.indexOf(record.childId);
        const query = idx >= 0 ? childDetailQueries[idx] : undefined;
        if (!query || query.isPending) return { kind: "pending" };
        if (query.isError || !query.data) return { kind: "unavailable" };
        return { kind: "available", label: query.data };
      }
      if (!canViewClassrooms) return { kind: "denied" };
      const idx = classroomIds.indexOf(record.classroomId);
      const query = idx >= 0 ? classroomDetailQueries[idx] : undefined;
      if (!query || query.isPending) return { kind: "pending" };
      if (query.isError || !query.data) return { kind: "unavailable" };
      return { kind: "available", label: query.data };
    },
    [
      context.kind,
      canViewChildren,
      canViewClassrooms,
      childIds,
      classroomIds,
      childDetailQueries,
      classroomDetailQueries,
    ],
  );

  const refreshEnrollments = useCallback(async () => {
    await client.invalidateQueries({ queryKey: ["child-enrollments", "page"] });
  }, [client]);

  const reconcileWrite = useCallback(async (error: Error) => {
    if (!(error instanceof ChildEnrollmentRuleError) ||
      !["uncertain", "conflict", "not-found"].includes(error.kind)) {
      await refreshEnrollments();
      return;
    }
    setReconciliationRequired(true);
    setReconcileNotice(error.message);
    await refreshEnrollments();
    const result = client.getQueryState<ChildEnrollmentPage>(listQueryKey);
    if (
      canView && isCurrentAuthority() && result?.status === "success" &&
      result.fetchStatus === "idle" && result.data && markerMatches(result.data.scopeMarker)
    ) {
      setReconciliationRequired(false);
    }
  }, [canView, client, isCurrentAuthority, listQueryKey, markerMatches, refreshEnrollments]);

  const hasVerifiedList = !canView || (
    listQuery.isSuccess && !listQuery.isFetching && !scopeMismatch
  );
  const writesBlocked = access.status !== "verified" ||
    reconciliationRequired || !hasVerifiedList;

  const assertMayWrite = useCallback((
    action: "CREATE" | "UPDATE" | "DELETE",
    record?: ChildEnrollmentRecord,
  ) => {
    const currentRow = record && items.find((item) => item.id === record.id);
    if (
      writesBlocked || !isCurrentAuthority() ||
      !session.hasPermission(`CHILD_ENROLLMENT:${action}`) ||
      (action === "CREATE" || action === "UPDATE") && !session.hasPermission("CLASS:VIEW") ||
      action === "CREATE" && !session.hasPermission("CHILD:VIEW") ||
      (record && (!currentRow || currentRow.classroomId !== record.classroomId ||
        currentRow.childId !== record.childId || currentRow.academicYearId !== record.academicYearId ||
        getRowLabel(currentRow).kind !== "available"))
    ) {
      throw new ChildEnrollmentRuleError(
        "Quyền truy cập hoặc danh sách ghi danh đã thay đổi. Vui lòng tải lại.",
        "forbidden",
      );
    }
  }, [getRowLabel, isCurrentAuthority, items, session, writesBlocked]);

  const verifyClassroom = useCallback(async (classroomId: string, expectedYear?: string) => {
    const dto = await session.withToken((token, signal) =>
      getApiCatalogClassroomsById(classroomId, { bearerToken: token, signal }),
    );
    if (dto.id !== classroomId || (expectedYear && dto.academicYearId !== expectedYear)) {
      throw new ChildEnrollmentRuleError("Lớp học đã thay đổi. Vui lòng tải lại danh sách.", "conflict");
    }
  }, [session]);

  const enrollMutation = useMutation({
    mutationFn: async ({
      childId,
      classroomId,
    }: {
      childId: string;
      classroomId: string;
    }) => {
      assertMayWrite("CREATE");
      await verifyClassroom(classroomId, context.kind === "classroom" ? context.academicYearId : undefined);
      assertMayWrite("CREATE");
      return service.enroll(childId, classroomId);
    },
    onSuccess: async () => {
      setReconcileNotice(null);
      await refreshEnrollments();
    },
    onError: reconcileWrite,
  });

  const transferMutation = useMutation({
    mutationFn: async ({
      record,
      classroomId,
    }: {
      record: ChildEnrollmentRecord;
      classroomId: string;
    }) => {
      assertMayWrite("UPDATE", record);
      await verifyClassroom(classroomId, record.academicYearId);
      assertMayWrite("UPDATE", record);
      return service.transfer(record.id, classroomId);
    },
    onSuccess: async () => {
      setReconcileNotice(null);
      await refreshEnrollments();
    },
    onError: reconcileWrite,
  });

  const withdrawMutation = useMutation({
    mutationFn: (record: ChildEnrollmentRecord) => {
      assertMayWrite("DELETE", record);
      return service.withdraw(record.id);
    },
    onSuccess: async () => {
      setReconcileNotice(null);
      await refreshEnrollments();
    },
    onError: reconcileWrite,
  });

  return {
    canView,
    canCreate,
    canUpdate,
    canDelete,
    canViewChildren,
    canViewClassrooms,
    page,
    setPage,
    totalCount,
    totalPages,
    items,
    listQuery,
    scopeMismatch,
    retryList,
    writesBlocked,
    reconciling: reconciliationRequired || listQuery.isFetching,
    authorityIdentity: JSON.stringify([authorityIdentity, marker]),
    canUseTarget: (record: ChildEnrollmentRecord) => items.some((item) =>
      item.id === record.id &&
      item.childId === record.childId &&
      item.classroomId === record.classroomId &&
      item.academicYearId === record.academicYearId &&
      getRowLabel(item).kind === "available"),
    reconcileNotice,
    getRowLabel,
    enrollMutation,
    transferMutation,
    withdrawMutation,
  };
}
