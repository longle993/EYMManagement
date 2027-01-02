import {
  CalendarDays,
  CalendarPlus,
  ContactRound,
  Layers,
  LayoutDashboard,
  ScanLine,
  School,
  ShieldCheck,
  UserRound,
  UserRoundCheck,
  Users,
} from "lucide-react";
import { useMemo } from "react";
import {
  QuickShortcutsBar,
  type QuickShortcutItem,
} from "@/components/widgets/QuickShortcutsBar";
import { useAccessState } from "@/features/access";

const DEFAULT_HIDDEN_SHORTCUTS = [
  "/divisions",
  "/academic-years",
  "/catechists",
  "/admin/accounts",
  "/admin/roles",
] as const;

export function DashboardShortcuts() {
  const access = useAccessState();

  const items = useMemo<QuickShortcutItem[]>(() => {
    const canViewChild = access.permissions.has("CHILD:VIEW");
    const canViewCatechist = access.permissions.has("CATECHIST:VIEW");
    const canViewClassroom = access.permissions.has("CLASS:VIEW");
    const canViewDivision = access.permissions.has("DIVISION:VIEW");
    const canViewSchedule = access.permissions.has("LESSON_SCHEDULE:VIEW");

    return [
      ...(access.isAdministrator
        ? [
            {
              label: "Cấu hình Dashboard",
              to: "/admin/dashboards",
              icon: LayoutDashboard,
              tone: "bg-accent text-primary",
            },
          ]
        : []),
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
  }, [access.isAdministrator, access.permissions]);

  return (
    <QuickShortcutsBar
      items={items}
      storageKey="eym.dashboard.hidden-shortcuts.v1"
      defaultHiddenPaths={DEFAULT_HIDDEN_SHORTCUTS}
    />
  );
}
