import { useQuery } from "@tanstack/react-query";
import { BookOpen, LogOut, Presentation, School, Users } from "lucide-react";
import { Popover } from "radix-ui";
import { useState, type ReactNode } from "react";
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
  permissionKey,
  useAccessSession,
  useAccessState,
} from "@/features/access";
import { attendanceScheduleSummaryKey } from "@/features/attendance-schedules";
import { catechistSummaryKey } from "@/features/catechists";
import { childSummaryKey } from "@/features/children";
import { classroomSummaryKey } from "@/features/classrooms";
import { divisionSummaryKey } from "@/features/divisions";
import {
  ActivityList,
  DivisionChart,
  LessonCalendar,
  Metric,
} from "./DashboardWidgets";

interface DashboardWidget {
  id: string;
  name: string;
  body: ReactNode;
  restoreLabel?: string;
}

export function DashboardWorkspace() {
  const session = useAccessSession();
  const access = useAccessState();
  const navigate = useNavigate();

  const canViewChild = access.permissions.has("CHILD:VIEW");
  const canViewCatechist = access.permissions.has("CATECHIST:VIEW");
  const canViewClassroom = access.permissions.has("CLASS:VIEW");
  const canViewDivision = access.permissions.has("DIVISION:VIEW");
  const canViewSchedule = access.permissions.has("LESSON_SCHEDULE:VIEW");
  const canViewDivisionChart = canViewChild && canViewDivision;

  const service = useDemoChildren();
  const catechistsService = useDemoCatechists();
  const classroomsService = useDemoClassrooms();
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
  const classroomSummary = useQuery({
    queryKey: classroomSummaryKey,
    queryFn: () => classroomsService.snapshot(),
    enabled: canViewClassroom,
  });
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
      body: (
        <Metric
          count={classroomSummary.data?.length ?? dashboardTotals.classrooms}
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
    (canViewClassroom && classroomSummary.isPending) ||
    (canViewDivisionChart && divisionSummary.isPending) ||
    (canViewSchedule && scheduleSummary.isPending);

  const anyEnabledError =
    (canViewChild && summary.isError) ||
    (canViewCatechist && catechistSummary.isError) ||
    (canViewClassroom && classroomSummary.isError) ||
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
            if (canViewClassroom) void classroomSummary.refetch();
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
