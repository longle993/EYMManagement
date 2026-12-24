import { useQuery } from "@tanstack/react-query";
import { BookOpen, Presentation, School, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { WidgetFrame } from "@/components/widgets/WidgetFrame";
import { WidgetGrid } from "@/components/widgets/WidgetGrid";
import { useDemoChildren } from "@/context/DemoDataContext";
import { childSummaryKey, divisions } from "@/features/children";
import { dashboardTotals } from "@/data/mocks/dashboardFixtures";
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
  const service = useDemoChildren();
  const summary = useQuery({
    queryKey: childSummaryKey,
    queryFn: () => service.snapshot(),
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

  const records = summary.data ?? [];
  const newest = records.slice(-5).reverse();
  const statistics: DashboardWidget[] = [
    {
      id: "children",
      name: "Thiếu nhi",
      body: <Metric count={records.length} icon={Users} />,
    },
    {
      id: "catechists",
      name: "Giáo lý viên",
      body: <Metric count={dashboardTotals.catechists} icon={Presentation} />,
    },
    {
      id: "classrooms",
      name: "Lớp học",
      body: <Metric count={dashboardTotals.classrooms} icon={School} />,
    },
    {
      id: "lessons",
      name: "Bài học tuần này",
      body: <Metric count={dashboardTotals.weeklyLessons} icon={BookOpen} />,
    },
  ];
  const widgets: DashboardWidget[] = [
    {
      id: "division",
      name: "Thiếu nhi theo ngành",
      restoreLabel: "Hiện biểu đồ thiếu nhi theo ngành",
      body: (
        <DivisionChart
          data={divisions.map((name) => ({
            name,
            count: records.filter((child) => child.division === name).length,
          }))}
        />
      ),
    },
    { id: "calendar", name: "Lịch bài học", body: <LessonCalendar /> },
    {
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
                  <td className="py-2.5 pr-3">{child.name}</td>
                  <td className="py-2.5 text-muted">{child.division}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    { id: "activity", name: "Hoạt động gần đây", body: <ActivityList /> },
  ];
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Tổng quan</h1>
          <p className="mt-1 text-sm text-muted">
            Tình hình sinh hoạt và dữ liệu thiếu nhi.
          </p>
        </div>
        {hiddenWidgets.length > 0 && (
          <div className="relative">
            <Button
              variant="outline"
              aria-expanded={restoreOpen}
              onClick={() => setRestoreOpen(!restoreOpen)}
            >
              Khôi phục tiện ích
            </Button>
            {restoreOpen && (
              <div className="panel absolute left-0 top-full z-30 mt-1 grid min-w-52 p-2 shadow-md sm:left-auto sm:right-0">
                {hiddenWidgets.map((widget) => (
                  <Button
                    key={widget.id}
                    variant="ghost"
                    onClick={() => restore(widget.id)}
                  >
                    {widget.restoreLabel ?? `Hiện ${widget.name}`}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {summary.isPending ? (
        <AsyncState state="loading" />
      ) : summary.isError ? (
        <AsyncState
          state="error"
          retry={() => {
            void summary.refetch();
          }}
        />
      ) : (
        <>
          <WidgetGrid compact>{statistics.map(renderWidget)}</WidgetGrid>
          <WidgetGrid>{widgets.map(renderWidget)}</WidgetGrid>
        </>
      )}
    </div>
  );
}
