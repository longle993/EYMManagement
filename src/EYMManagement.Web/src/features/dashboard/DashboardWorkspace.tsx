import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
  ContactRound,
  Layers,
  LogOut,
  Plus,
  Presentation,
  ScanLine,
  School,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  UserRoundCheck,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Popover } from "radix-ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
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
import { divisionBadgeClass } from "@/lib/tones";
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
  pending?: boolean;
}

function showWidgetData(
  queries: readonly {
    data: unknown;
    isPending: boolean;
    isFetching: boolean;
    isError: boolean;
    refetch: () => Promise<unknown>;
  }[],
  content: ReactNode,
) {
  const unavailable = queries.filter((query) => query.data === undefined);
  const failed = queries.filter((query) => query.isError && !query.isFetching);
  const feedback =
    failed.length > 0 ? (
      <AsyncState
        state="error"
        retry={() => {
          for (const query of failed) void query.refetch();
        }}
      />
    ) : null;
  if (unavailable.length > 0) {
    if (feedback) return feedback;
    if (unavailable.some((query) => query.isPending)) {
      return <AsyncState state="loading" />;
    }
  }
  return (
    <>
      {content}
      {feedback ??
        (queries.some((query) => query.isFetching) && (
          <p role="status" className="text-xs text-muted">
            Đang cập nhật
          </p>
        ))}
    </>
  );
}

export function DashboardWorkspace({
  classroomsService: injectedClassroomsService,
}: {
  classroomsService?: Pick<ClassroomsLiveService, "count">;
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

  const isLiveClassrooms = Boolean(injectedClassroomsService?.count);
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
    queryFn: () => injectedClassroomsService!.count!(undefined),
    enabled: canViewClassroom && isLiveClassrooms,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: "always",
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
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [shortcutDialogOpen, setShortcutDialogOpen] = useState(false);
  const defaultHiddenShortcuts = useMemo(
    () =>
      new Set([
        "/divisions",
        "/academic-years",
        "/catechists",
        "/admin/accounts",
        "/admin/roles",
      ]),
    [],
  );
  const [hiddenShortcuts, setHiddenShortcuts] = useState<ReadonlySet<string>>(
    () => {
      try {
        const raw = window.localStorage.getItem(
          "eym.dashboard.hidden-shortcuts.v1",
        );
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          if (
            Array.isArray(parsed) &&
            parsed.every((item): item is string => typeof item === "string")
          ) {
            return new Set(parsed);
          }
        }
      } catch {
        // Ignore storage read errors.
      }
      return new Set([
        "/divisions",
        "/academic-years",
        "/catechists",
        "/admin/accounts",
        "/admin/roles",
      ]);
    },
  );

  function updateHiddenShortcuts(next: ReadonlySet<string>) {
    setHiddenShortcuts(next);
    try {
      window.localStorage.setItem(
        "eym.dashboard.hidden-shortcuts.v1",
        JSON.stringify([...next]),
      );
    } catch {
      // Ignore storage write errors.
    }
  }

  function removeShortcut(to: string) {
    updateHiddenShortcuts(new Set([...hiddenShortcuts, to]));
  }

  function addShortcut(to: string) {
    updateHiddenShortcuts(
      new Set([...hiddenShortcuts].filter((item) => item !== to)),
    );
  }

  function resetShortcuts() {
    updateHiddenShortcuts(new Set(defaultHiddenShortcuts));
  }

  function hide(id: string) {
    setHidden((current) => new Set([...current, id]));
  }

  function restore(id: string) {
    setHidden((current) => new Set([...current].filter((item) => item !== id)));
    setRestoreOpen(false);
  }

  function toggleWidget(id: string, visible: boolean) {
    if (visible) {
      setHidden(
        (current) => new Set([...current].filter((item) => item !== id)),
      );
    } else {
      setHidden((current) => new Set([...current, id]));
    }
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
      body: showWidgetData(
        [summary],
        <Metric
          count={records.length}
          icon={Users}
          tone="blue"
          badge="Đang học"
          progress={82}
        />,
      ),
    });
  }
  if (canViewCatechist) {
    statistics.push({
      id: "catechists",
      name: "Giáo lý viên",
      body: showWidgetData(
        [catechistSummary],
        <Metric
          count={catechistSummary.data?.length ?? dashboardTotals.catechists}
          icon={Presentation}
          tone="teal"
          badge="Hoạt động"
          progress={90}
        />,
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
          <Metric
            count={liveClassroomSummary.data.totalCount}
            icon={School}
            tone="violet"
            badge="Đang mở"
            progress={85}
          />
        ) : (
          <AsyncState state="loading" />
        )
      ) : (
        showWidgetData(
          [demoClassroomSummary],
          <Metric
            count={
              demoClassroomSummary.data?.length ?? dashboardTotals.classrooms
            }
            icon={School}
            tone="violet"
            badge="Đang mở"
            progress={85}
          />,
        )
      ),
    });
  }
  if (canViewSchedule) {
    statistics.push({
      id: "lessons",
      name: "Bài học tuần này",
      body: showWidgetData(
        [scheduleSummary],
        <Metric
          count={dashboardTotals.weeklyLessons}
          icon={BookOpen}
          tone="orange"
          badge="Trong tuần"
          progress={75}
        />,
      ),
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
      pending: summary.isPending || divisionSummary.isPending,
      restoreLabel: "Hiện biểu đồ thiếu nhi theo ngành",
      body: showWidgetData(
        [summary, divisionSummary],
        <DivisionChart
          data={(divisionSummary.data ?? []).map((division) => ({
            name: division.name,
            count: records.filter((child) =>
              child.divisionId
                ? child.divisionId === division.id
                : child.division === division.name,
            ).length,
          }))}
        />,
      ),
    });
  }
  if (canViewSchedule) {
    widgets.push({
      id: "calendar",
      name: "Lịch bài học",
      pending: scheduleSummary.isPending,
      body: showWidgetData(
        [scheduleSummary],
        <LessonCalendar items={activeCalendarLessons} />,
      ),
    });
  }
  if (canViewChild) {
    widgets.push({
      id: "newest",
      name: "Thiếu nhi mới",
      restoreLabel: "Hiện bảng thiếu nhi mới",
      body: showWidgetData(
        [summary],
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
                  <td className="py-2">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${divisionBadgeClass(child.division)}`}
                    >
                      {child.division}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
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
  function renderWidget(
    { id, name, body, pending }: DashboardWidget,
    compact = false,
  ) {
    return (
      !hidden.has(id) && (
        <WidgetFrame
          key={id}
          name={name}
          hide={() => hide(id)}
          pending={pending}
          compact={compact}
        >
          {body}
        </WidgetFrame>
      )
    );
  }

  const allShortcuts: {
    label: string;
    to: string;
    icon: LucideIcon;
    tone: string;
  }[] = [
    ...(access.permissions.has("QR_ATTENDANCE:SCAN")
      ? [
          {
            label: "Điểm danh QR",
            to: "/qr-attendance",
            icon: ScanLine,
            tone: "bg-accent text-primary",
          },
        ]
      : []),
    ...(canViewChild
      ? [
          {
            label: "Thiếu nhi",
            to: "/children",
            icon: Users,
            tone: "bg-widget-blue-surface text-widget-blue",
          },
        ]
      : []),
    ...(canViewClassroom
      ? [
          {
            label: "Lớp học",
            to: "/classrooms",
            icon: School,
            tone: "bg-widget-teal-surface text-widget-teal",
          },
        ]
      : []),
    ...(canViewSchedule
      ? [
          {
            label: "Đăng ký lịch",
            to: "/attendance-schedules",
            icon: CalendarPlus,
            tone: "bg-widget-orange-surface text-widget-orange",
          },
        ]
      : []),
    ...(access.permissions.has("CATECHIST_ASSIGNMENT:VIEW")
      ? [
          {
            label: "Phân công GLV",
            to: "/catechist-assignments",
            icon: UserRoundCheck,
            tone: "bg-widget-violet-surface text-widget-violet",
          },
        ]
      : []),
    ...(canViewCatechist
      ? [
          {
            label: "Giáo lý viên",
            to: "/catechists",
            icon: ContactRound,
            tone: "bg-widget-teal-surface text-widget-teal",
          },
        ]
      : []),
    ...(canViewDivision
      ? [
          {
            label: "Ngành",
            to: "/divisions",
            icon: Layers,
            tone: "bg-widget-orange-surface text-widget-orange",
          },
        ]
      : []),
    ...(access.permissions.has("ACADEMIC_YEAR:VIEW")
      ? [
          {
            label: "Năm học",
            to: "/academic-years",
            icon: CalendarDays,
            tone: "bg-widget-blue-surface text-widget-blue",
          },
        ]
      : []),
    ...(access.isAdministrator
      ? [
          {
            label: "Tài khoản",
            to: "/admin/accounts",
            icon: UserRound,
            tone: "bg-widget-violet-surface text-widget-violet",
          },
          {
            label: "Phân quyền",
            to: "/admin/roles",
            icon: ShieldCheck,
            tone: "bg-accent text-primary",
          },
        ]
      : []),
  ];
  const shortcuts = allShortcuts.filter((item) => !hiddenShortcuts.has(item.to));

  const visibleStatistics = statistics.filter(
    (widget) => !hidden.has(widget.id),
  );
  const visibleWidgets = widgets.filter((widget) => !hidden.has(widget.id));
  const hasAnyWidget = statistics.length > 0 || widgets.length > 0;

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
        <div className="flex flex-wrap items-center gap-1.5">
          {hasAnyWidget && (
            <Popover.Root open={customizeOpen} onOpenChange={setCustomizeOpen}>
              <Popover.Trigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={customizeOpen}
                >
                  <SlidersHorizontal
                    aria-hidden
                    className="size-3.5 text-widget-blue"
                  />
                  Tùy chỉnh tiện ích
                </Button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  inert={!customizeOpen}
                  aria-label="Tùy chỉnh tiện ích"
                  align="end"
                  sideOffset={4}
                  collisionPadding={8}
                  className="eym-popup panel z-50 grid min-w-60 gap-1 p-2.5 shadow-md"
                >
                  <p className="px-2 pb-1 text-xs font-semibold text-muted">
                    Thêm / bỏ bớt tiện ích
                  </p>
                  {[...statistics, ...widgets].map((widget) => {
                    const visible = !hidden.has(widget.id);
                    return (
                      <label
                        key={widget.id}
                        className="flex min-h-9 cursor-pointer items-center gap-2 rounded-field px-2 text-xs font-medium hover:bg-accent"
                      >
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={(event) =>
                            toggleWidget(widget.id, event.currentTarget.checked)
                          }
                          className="accent-primary"
                        />
                        <span>{widget.name}</span>
                      </label>
                    );
                  })}
                  {hiddenWidgets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setHidden(new Set());
                        setCustomizeOpen(false);
                      }}
                      className="mt-1 rounded-field border-t border-border px-2 pt-2 pb-1 text-left text-xs font-medium text-primary hover:bg-accent"
                    >
                      Hiện tất cả tiện ích
                    </button>
                  )}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
          {hiddenWidgets.length > 0 && (
            <Popover.Root open={restoreOpen} onOpenChange={setRestoreOpen}>
              <Popover.Trigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={restoreOpen}
                >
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
                      size="sm"
                      className="justify-start"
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
      ) : (
        <>
          {allShortcuts.length > 0 && (
            <section
              aria-label="Lối tắt nhanh"
              className="panel flex shrink-0 flex-wrap items-center justify-between gap-2 px-3.5 py-2"
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <Zap aria-hidden className="size-3.5 text-primary" />
                Lối tắt
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {shortcuts.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface py-1 pr-3 pl-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/35 hover:bg-accent hover:text-primary"
                  >
                    <span
                      className={`grid size-5 place-items-center rounded-full ${item.tone}`}
                    >
                      <item.icon aria-hidden className="size-3" />
                    </span>
                    {item.label}
                  </Link>
                ))}
                {shortcuts.length === 0 && (
                  <span className="text-xs text-muted">
                    Chưa chọn lối tắt nào
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShortcutDialogOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-border bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:bg-accent hover:text-primary"
                >
                  <Plus aria-hidden className="size-3.5" />
                  Quản lý lối tắt
                </button>
              </div>
            </section>
          )}
          <Dialog.Root
            open={shortcutDialogOpen}
            onOpenChange={setShortcutDialogOpen}
          >
            <DialogContent width="sm">
              <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <Dialog.Title className="text-base font-semibold text-foreground">
                    Quản lý lối tắt
                  </Dialog.Title>
                  <Dialog.Description className="mt-0.5 text-xs text-muted">
                    Thêm hoặc gỡ các lối tắt hiển thị nhanh trên trang Tổng quan.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Đóng"
                    className="grid size-8 shrink-0 place-items-center rounded-field text-muted transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </Dialog.Close>
              </div>
              <div className="divide-y divide-border overflow-y-auto px-5 py-2">
                {allShortcuts.map((item) => {
                  const active = !hiddenShortcuts.has(item.to);
                  return (
                    <div
                      key={item.to}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`grid size-7 shrink-0 place-items-center rounded-full ${item.tone}`}
                        >
                          <item.icon aria-hidden className="size-3.5" />
                        </span>
                        <span className="truncate text-sm font-medium text-foreground">
                          {item.label}
                        </span>
                      </div>
                      {active ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => removeShortcut(item.to)}
                        >
                          <X aria-hidden className="size-3.5 text-danger" />
                          Gỡ
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => addShortcut(item.to)}
                        >
                          <Plus
                            aria-hidden
                            className="size-3.5 text-widget-blue"
                          />
                          Thêm
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3">
                <Button variant="ghost" size="sm" onClick={resetShortcuts}>
                  Khôi phục mặc định
                </Button>
                <Dialog.Close asChild>
                  <Button size="sm">Đóng</Button>
                </Dialog.Close>
              </div>
            </DialogContent>
          </Dialog.Root>
          {visibleStatistics.length > 0 && (
            <WidgetGrid compact>
              {visibleStatistics.map((widget) => renderWidget(widget, true))}
            </WidgetGrid>
          )}
          {visibleWidgets.length > 0 && (
            <WidgetGrid fillHeight>
              {visibleWidgets.map((widget) => renderWidget(widget, false))}
            </WidgetGrid>
          )}
        </>
      )}
    </div>
  );
}
