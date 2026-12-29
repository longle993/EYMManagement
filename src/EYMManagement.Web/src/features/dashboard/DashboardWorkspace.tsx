import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, LogOut, Presentation, School, Users } from "lucide-react";
import { Popover } from "radix-ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { WidgetFrame } from "@/components/widgets/WidgetFrame";
import { WidgetGrid } from "@/components/widgets/WidgetGrid";
import {
  useDemoAttendanceSchedules,
  useDemoCatechists,
  useDemoChildren,
  useDemoClassrooms,
  useDemoDivisions,
} from "@/context/DemoDataContext";
import {
  dashboardTotals,
  recentActivity,
} from "@/data/mocks/dashboardFixtures";
import {
  buildYearReadQueryScope,
  isMissingCurrentAcademicYearError,
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  parseYearScopeMarker,
  permissionKey,
  useAccessSession,
  useAccessState,
  YEAR_SCOPE_MISMATCH_MESSAGE,
  YearScopeError,
  type YearReadQueryScope,
} from "@/features/access";
import { attendanceScheduleSummaryKey } from "@/features/attendance-schedules";
import { catechistSummaryKey } from "@/features/catechists";
import { childSummaryKey } from "@/features/children";
import {
  classroomSummaryKey,
  liveClassroomCountsKey,
  liveClassroomsCountsKey,
  type ClassroomsLiveService,
} from "@/features/classrooms";
import { divisionSummaryKey } from "@/features/divisions";
import {
  ActivityList,
  DivisionChart,
  LessonCalendar,
  Metric,
} from "./DashboardWidgets";

const DASHBOARD_CLASSROOM_PERMISSIONS = [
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

interface DashboardWidget {
  id: string;
  name: string;
  body: ReactNode;
  restoreLabel?: string;
}

export function DashboardWorkspace({
  classroomsService: injectedClassroomsService,
}: {
  classroomsService?: Pick<ClassroomsLiveService, "listAllForCounts">;
} = {}) {
  const session = useAccessSession();
  const access = useAccessState();
  const navigate = useNavigate();
  const client = useQueryClient();

  const canViewChild = access.permissions.has("CHILD:VIEW");
  const canViewCatechist = access.permissions.has("CATECHIST:VIEW");
  const canViewClassroom = access.permissions.has("CLASS:VIEW");
  const canViewDivision = access.permissions.has("DIVISION:VIEW");
  const canViewSchedule = access.permissions.has("LESSON_SCHEDULE:VIEW");
  const canViewDivisionChart = canViewChild && canViewDivision;

  const isLiveClassrooms = Boolean(injectedClassroomsService?.listAllForCounts);
  const classroomQueryScope = useMemo(
    () => buildYearReadQueryScope(access, DASHBOARD_CLASSROOM_PERMISSIONS),
    [access],
  );
  const currentScopeKey = `${classroomQueryScope.generation}:${classroomQueryScope.accessRevision}:${classroomQueryScope.permissions}:${classroomQueryScope.yearScopeMode}`;
  const previousScopeKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      previousScopeKeyRef.current !== null &&
      previousScopeKeyRef.current !== currentScopeKey &&
      isLiveClassrooms
    ) {
      const matchObsolete = (q: { queryKey: readonly unknown[] }) =>
        q.queryKey[0] === "live" &&
        q.queryKey[1] === "classrooms" &&
        q.queryKey[2] === "counts" &&
        !isSameScope(q.queryKey[3], classroomQueryScope);
      void client.cancelQueries({ predicate: matchObsolete });
      client.removeQueries({ predicate: matchObsolete });
    }
    previousScopeKeyRef.current = currentScopeKey;
  }, [currentScopeKey, isLiveClassrooms, client, classroomQueryScope]);

  const service = useDemoChildren();
  const catechistsService = useDemoCatechists();
  const demoClassroomsService = useDemoClassrooms();
  const divisionsService = useDemoDivisions();
  const attendanceSchedulesService = useDemoAttendanceSchedules();

  const summary = useQuery({
    queryKey: childSummaryKey,
    queryFn: () => service.snapshot(),
    enabled: canViewChild,
  });
  const catechistSummary = useQuery({
    queryKey: catechistSummaryKey,
    queryFn: () => catechistsService.snapshot(),
    enabled: canViewCatechist,
  });
  const demoClassroomSummary = useQuery({
    queryKey: classroomSummaryKey,
    queryFn: () => demoClassroomsService.snapshot(),
    enabled: canViewClassroom && !isLiveClassrooms,
  });
  const liveClassroomSummary = useQuery({
    queryKey: liveClassroomsCountsKey(classroomQueryScope),
    queryFn: ({ signal }) =>
      injectedClassroomsService!.listAllForCounts!(signal),
    enabled: canViewClassroom && isLiveClassrooms,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const consumedRecoveryAccessKeyRef = useRef<string | null>(null);
  const recoveringRef = useRef(false);
  const isMountedRef = useRef(true);
  const [isRecoveringClassroomScope, setIsRecoveringClassroomScope] =
    useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isRecoveringClassroomScope || recoveringRef.current) return;
    if (
      consumedRecoveryAccessKeyRef.current !== null &&
      consumedRecoveryAccessKeyRef.current !== currentScopeKey
    ) {
      consumedRecoveryAccessKeyRef.current = null;
    }
  }, [isRecoveringClassroomScope, currentScopeKey]);

  const validClassroomScopeMarker = parseYearScopeMarker(
    liveClassroomSummary.data?.scopeMarker,
  );

  const isClassroomSummaryLoading =
    isRecoveringClassroomScope ||
    liveClassroomSummary.isPending ||
    liveClassroomSummary.isFetching;

  const hasInvalidClassroomScopeMarker =
    isLiveClassrooms &&
    canViewClassroom &&
    liveClassroomSummary.isSuccess &&
    !liveClassroomSummary.isFetching &&
    validClassroomScopeMarker === null;

  const hasRecoverableClassroomScopeError =
    (!liveClassroomSummary.isFetching &&
      liveClassroomSummary.error instanceof YearScopeError &&
      liveClassroomSummary.error.kind !== "missing-current-year") ||
    hasInvalidClassroomScopeMarker;

  const hasVerifiedClassroomSummary =
    isLiveClassrooms &&
    canViewClassroom &&
    !isClassroomSummaryLoading &&
    liveClassroomSummary.isSuccess &&
    validClassroomScopeMarker !== null;

  useEffect(() => {
    if (hasVerifiedClassroomSummary && !recoveringRef.current) {
      consumedRecoveryAccessKeyRef.current = null;
    }
  }, [hasVerifiedClassroomSummary]);

  const runClassroomScopeRecovery = useCallback(async () => {
    if (recoveringRef.current) return;
    recoveringRef.current = true;
    setIsRecoveringClassroomScope(true);
    try {
      const before = session.state();
      const beforeScope = buildYearReadQueryScope(
        before,
        DASHBOARD_CLASSROOM_PERMISSIONS,
      );
      const beforeAccessKey = `${beforeScope.generation}:${beforeScope.accessRevision}:${beforeScope.permissions}:${beforeScope.yearScopeMode}`;
      consumedRecoveryAccessKeyRef.current = beforeAccessKey;

      await client.cancelQueries({ queryKey: liveClassroomCountsKey });

      const refreshed = await session.refreshAccess();
      const after = session.state();
      const afterScope = buildYearReadQueryScope(
        after,
        DASHBOARD_CLASSROOM_PERMISSIONS,
      );
      const afterAccessKey = `${afterScope.generation}:${afterScope.accessRevision}:${afterScope.permissions}:${afterScope.yearScopeMode}`;

      if (after.generation === before.generation) {
        consumedRecoveryAccessKeyRef.current = afterAccessKey;
      } else {
        consumedRecoveryAccessKeyRef.current = null;
      }

      if (refreshed && after.generation === before.generation) {
        if (after.accessRevision === before.accessRevision) {
          if (canViewClassroom && isLiveClassrooms) {
            await liveClassroomSummary.refetch();
          }
        } else {
          const matchObsolete = (q: { queryKey: readonly unknown[] }) =>
            q.queryKey[0] === "live" &&
            q.queryKey[1] === "classrooms" &&
            q.queryKey[2] === "counts" &&
            !isSameScope(q.queryKey[3], afterScope);
          client.removeQueries({ predicate: matchObsolete });
        }
      }
    } finally {
      recoveringRef.current = false;
      if (isMountedRef.current) {
        setIsRecoveringClassroomScope(false);
      }
    }
  }, [
    client,
    session,
    canViewClassroom,
    isLiveClassrooms,
    liveClassroomSummary,
  ]);

  useEffect(() => {
    if (
      !isLiveClassrooms ||
      !canViewClassroom ||
      isRecoveringClassroomScope ||
      recoveringRef.current ||
      !hasRecoverableClassroomScopeError
    ) {
      return;
    }
    if (consumedRecoveryAccessKeyRef.current === currentScopeKey) return;
    void runClassroomScopeRecovery();
  }, [
    isLiveClassrooms,
    canViewClassroom,
    isRecoveringClassroomScope,
    hasRecoverableClassroomScopeError,
    currentScopeKey,
    runClassroomScopeRecovery,
  ]);

  const retryClassroomCount = useCallback(async () => {
    await runClassroomScopeRecovery();
  }, [runClassroomScopeRecovery]);
  const divisionSummary = useQuery({
    queryKey: divisionSummaryKey,
    queryFn: () => divisionsService.snapshot(),
    enabled: canViewDivisionChart,
  });
  const scheduleSummary = useQuery({
    queryKey: attendanceScheduleSummaryKey,
    queryFn: () => attendanceSchedulesService.snapshot(),
    enabled: canViewSchedule,
  });

  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const [restoreOpen, setRestoreOpen] = useState(false);

  function hide(id: string) {
    setHidden((current) => new Set([...current, id]));
  }

  function restore(id: string) {
    setHidden((current) => new Set([...current].filter((item) => item !== id)));
    setRestoreOpen(false);
  }

  const permittedActivity = recentActivity.filter((item) =>
    access.permissions.has(permissionKey(item.source, "VIEW")),
  );

  const records = summary.data ?? [];
  const newest = records.slice(-5).reverse();

  const statistics: DashboardWidget[] = [];
  if (canViewChild) {
    statistics.push({
      id: "children",
      name: "Thiếu nhi",
      body: summary.isPending ? (
        <AsyncState state="loading" />
      ) : summary.isError ? (
        <AsyncState
          state="error"
          retry={() => {
            void summary.refetch();
          }}
        />
      ) : (
        <Metric count={records.length} icon={Users} />
      ),
    });
  }
  if (canViewCatechist) {
    statistics.push({
      id: "catechists",
      name: "Giáo lý viên",
      body: (
        <Metric
          count={catechistSummary.data?.length ?? dashboardTotals.catechists}
          icon={Presentation}
        />
      ),
    });
  }
  if (canViewClassroom) {
    statistics.push({
      id: "classrooms",
      name: "Lớp học",
      body: isLiveClassrooms ? (
        isClassroomSummaryLoading ? (
          <AsyncState state="loading" />
        ) : liveClassroomSummary.isError || hasInvalidClassroomScopeMarker ? (
          <AsyncState
            state="error"
            message={
              isMissingCurrentAcademicYearError(liveClassroomSummary.error)
                ? MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE
                : hasInvalidClassroomScopeMarker ||
                    liveClassroomSummary.error instanceof YearScopeError
                  ? YEAR_SCOPE_MISMATCH_MESSAGE
                  : "Không thể tải số lớp học."
            }
            retry={() => {
              void retryClassroomCount();
            }}
          />
        ) : hasVerifiedClassroomSummary && liveClassroomSummary.data ? (
          <Metric count={liveClassroomSummary.data.totalCount} icon={School} />
        ) : (
          <AsyncState state="loading" />
        )
      ) : (
        <Metric
          count={
            demoClassroomSummary.data?.length ?? dashboardTotals.classrooms
          }
          icon={School}
        />
      ),
    });
  }
  if (canViewSchedule) {
    statistics.push({
      id: "lessons",
      name: "Bài học tuần này",
      body: <Metric count={dashboardTotals.weeklyLessons} icon={BookOpen} />,
    });
  }

  const activeCalendarLessons = (scheduleSummary.data ?? [])
    .filter((schedule) => schedule.status === "Active")
    .flatMap((schedule) =>
      schedule.sessions.map((sessionItem) => ({
        id: `${schedule.id}-${sessionItem.date}-${sessionItem.startTime}`,
        date: sessionItem.date,
        title: `${schedule.name} (${sessionItem.startTime}–${sessionItem.endTime})`,
      })),
    )
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title),
    );

  const widgets: DashboardWidget[] = [];
  if (canViewDivisionChart) {
    widgets.push({
      id: "division",
      name: "Thiếu nhi theo ngành",
      restoreLabel: "Hiện biểu đồ thiếu nhi theo ngành",
      body: (
        <DivisionChart
          data={(divisionSummary.data ?? []).map((division) => ({
            name: division.name,
            count: records.filter((child) =>
              child.divisionId
                ? child.divisionId === division.id
                : child.division === division.name,
            ).length,
          }))}
        />
      ),
    });
  }
  if (canViewSchedule) {
    widgets.push({
      id: "calendar",
      name: "Lịch bài học",
      body: <LessonCalendar items={activeCalendarLessons} />,
    });
  }
  if (canViewChild) {
    widgets.push({
      id: "newest",
      name: "Thiếu nhi mới",
      restoreLabel: "Hiện bảng thiếu nhi mới",
      body: (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2">
                  Họ và tên
                </th>
                <th scope="col" className="py-2">
                  Ngành
                </th>
              </tr>
            </thead>
            <tbody>
              {newest.map((child) => (
                <tr
                  key={child.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="py-2 pr-3">{child.name}</td>
                  <td className="py-2 text-muted">{child.division}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    });
  }
  if (permittedActivity.length > 0) {
    widgets.push({
      id: "activity",
      name: "Hoạt động gần đây",
      body: <ActivityList items={permittedActivity} />,
    });
  }

  const hiddenWidgets = [...statistics, ...widgets].filter((widget) =>
    hidden.has(widget.id),
  );
  function renderWidget({ id, name, body }: DashboardWidget) {
    return (
      !hidden.has(id) && (
        <WidgetFrame key={id} name={name} hide={() => hide(id)}>
          {body}
        </WidgetFrame>
      )
    );
  }

  const visibleStatistics = statistics.filter(
    (widget) => !hidden.has(widget.id),
  );
  const visibleWidgets = widgets.filter((widget) => !hidden.has(widget.id));
  const hasAnyWidget = statistics.length > 0 || widgets.length > 0;

  const anyEnabledPending =
    (canViewChild && summary.isPending) ||
    (canViewCatechist && catechistSummary.isPending) ||
    (canViewClassroom && !isLiveClassrooms && demoClassroomSummary.isPending) ||
    (canViewDivisionChart && divisionSummary.isPending) ||
    (canViewSchedule && scheduleSummary.isPending);

  const anyEnabledError =
    (canViewChild && summary.isError) ||
    (canViewCatechist && catechistSummary.isError) ||
    (canViewClassroom && !isLiveClassrooms && demoClassroomSummary.isError) ||
    (canViewDivisionChart && divisionSummary.isError) ||
    (canViewSchedule && scheduleSummary.isError);

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold sm:text-2xl">Tổng quan</h1>
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted">
              Dữ liệu mẫu
            </span>
          </div>
          <p className="text-xs text-muted sm:text-sm">
            {hasAnyWidget
              ? "Tình hình sinh hoạt và dữ liệu mẫu theo quyền được cấp."
              : "Chào mừng bạn đến với hệ thống quản lý Thiếu nhi."}
          </p>
        </div>
        {hiddenWidgets.length > 0 && (
          <Popover.Root open={restoreOpen} onOpenChange={setRestoreOpen}>
            <Popover.Trigger asChild>
              <Button variant="outline" aria-expanded={restoreOpen}>
                Khôi phục tiện ích
              </Button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                inert={!restoreOpen}
                aria-label="Khôi phục tiện ích"
                align="end"
                sideOffset={4}
                collisionPadding={8}
                className="eym-popup panel z-50 grid min-w-52 p-2 shadow-md"
              >
                {hiddenWidgets.map((widget) => (
                  <Button
                    key={widget.id}
                    variant="ghost"
                    onClick={() => restore(widget.id)}
                  >
                    {widget.restoreLabel ?? `Hiện ${widget.name}`}
                  </Button>
                ))}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}
      </div>

      {!hasAnyWidget ? (
        <section className="panel mx-auto max-w-xl p-6 text-center sm:mt-8 sm:p-8">
          <h2 className="text-lg font-semibold">
            {access.username
              ? `Xin chào, ${access.username}`
              : "Chưa có phân quyền danh mục"}
          </h2>
          <p className="mt-2 text-sm text-muted">
            Tài khoản của bạn hiện chưa được cấp quyền xem dữ liệu danh mục nào.
            Vui lòng liên hệ quản trị viên nếu bạn cần bổ sung quyền truy cập.
          </p>
          <div className="mt-5 flex justify-center">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void session.signOut();
                void navigate("/login", { replace: true });
              }}
            >
              <LogOut aria-hidden className="mr-2 size-4" />
              Đăng xuất
            </Button>
          </div>
        </section>
      ) : anyEnabledPending ? (
        <AsyncState state="loading" />
      ) : anyEnabledError ? (
        <AsyncState
          state="error"
          retry={() => {
            if (canViewChild) void summary.refetch();
            if (canViewCatechist) void catechistSummary.refetch();
            if (canViewClassroom) {
              if (isLiveClassrooms) void retryClassroomCount();
              else void demoClassroomSummary.refetch();
            }
            if (canViewDivisionChart) void divisionSummary.refetch();
            if (canViewSchedule) void scheduleSummary.refetch();
          }}
        />
      ) : (
        <>
          {visibleStatistics.length > 0 && (
            <WidgetGrid compact>
              {visibleStatistics.map(renderWidget)}
            </WidgetGrid>
          )}
          {visibleWidgets.length > 0 && (
            <WidgetGrid fillHeight>
              {visibleWidgets.map(renderWidget)}
            </WidgetGrid>
          )}
        </>
      )}
    </div>
  );
}
