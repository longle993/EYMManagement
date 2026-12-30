import type { ReactNode } from "react";
import { createBrowserRouter, type RouteObject } from "react-router-dom";
import { AsyncState } from "@/components/feedback/AsyncState";
import { RouteFeedback } from "@/components/feedback/RouteFeedback";
import type {
  NavigationGroup,
  NavigationItem,
} from "@/components/navigation/WorkspaceHeader";
import { AccessBoundary, type AccessRequirement } from "@/features/access";
import { WorkspaceLayout } from "@/layouts/WorkspaceLayout";
import { AcademicYearsPage } from "@/pages/AcademicYearsPage";
import { AdminAccountsPage } from "@/pages/AdminAccountsPage";
import { AdminRolesPage } from "@/pages/AdminRolesPage";
import { AttendanceSchedulesPage } from "@/pages/AttendanceSchedulesPage";
import { CatechistAssignmentsPage } from "@/pages/CatechistAssignmentsPage";
import { CatechistAttendancePage } from "@/pages/CatechistAttendancePage";
import { CatechistsPage } from "@/pages/CatechistsPage";
import { ChildrenPage } from "@/pages/ChildrenPage";
import { ClassroomsPage } from "@/pages/ClassroomsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DivisionsPage } from "@/pages/DivisionsPage";
import { LoginPage } from "@/pages/LoginPage";

function protect(requirement: AccessRequirement, element: ReactNode) {
  return <AccessBoundary requirement={requirement}>{element}</AccessBoundary>;
}

const overview: NavigationItem = { label: "Tổng quan", to: "/" };
const divisions: NavigationItem = {
  label: "Ngành",
  to: "/divisions",
  requirement: { kind: "catalog", permission: "DIVISION:VIEW" },
};
const academicYears: NavigationItem = {
  label: "Năm học",
  to: "/academic-years",
  requirement: { kind: "catalog", permission: "ACADEMIC_YEAR:VIEW" },
};
const classrooms: NavigationItem = {
  label: "Lớp học",
  to: "/classrooms",
  requirement: { kind: "catalog", permission: "CLASS:VIEW" },
};
const children: NavigationItem = {
  label: "Thiếu nhi",
  to: "/children",
  requirement: { kind: "catalog", permission: "CHILD:VIEW" },
};
const catechists: NavigationItem = {
  label: "Giáo lý viên",
  to: "/catechists",
  requirement: { kind: "catalog", permission: "CATECHIST:VIEW" },
};
const catechistAssignments: NavigationItem = {
  label: "Phân công giáo lý viên",
  to: "/catechist-assignments",
  requirement: { kind: "catalog", permission: "CATECHIST_ASSIGNMENT:VIEW" },
};
const attendanceSchedules: NavigationItem = {
  label: "Đăng ký lịch điểm danh",
  to: "/attendance-schedules",
  requirement: { kind: "catalog", permission: "LESSON_SCHEDULE:VIEW" },
};
const catechistAttendance: NavigationItem = {
  label: "Sổ điểm danh giáo lý viên",
  to: "/catechist-attendance",
  requirement: { kind: "catechist-attendance" },
};
const catechistQr: NavigationItem = {
  label: "Mã QR giáo lý viên",
  to: "/catechist-qr-management",
  requirement: { kind: "catechist-qr-roster" },
};
const qrAttendance: NavigationItem = {
  label: "Điểm danh QR",
  to: "/qr-attendance",
  requirement: { kind: "catalog", permission: "QR_ATTENDANCE:SCAN" },
};
const adminAccounts: NavigationItem = {
  label: "Tài khoản",
  to: "/admin/accounts",
  requirement: { kind: "administrator" },
};
const adminRoles: NavigationItem = {
  label: "Vai trò và phân quyền",
  to: "/admin/roles",
  requirement: { kind: "administrator" },
};

export function createWorkspaceRouter() {
  const groups: NavigationGroup[] = [
    { label: "Danh mục", items: [divisions, academicYears, classrooms] },
    {
      label: "Quản lý",
      items: [children, catechists, catechistAssignments, catechistQr],
    },
    {
      label: "Giảng dạy",
      items: [attendanceSchedules, catechistAttendance, qrAttendance],
    },
    { label: "Quản trị", items: [adminAccounts, adminRoles] },
  ];
  const routes: RouteObject[] = [
    {
      index: true,
      element: protect({ kind: "session" }, <DashboardPage />),
    },
    {
      path: divisions.to,
      element: protect(divisions.requirement!, <DivisionsPage />),
    },
    {
      path: academicYears.to,
      element: protect(academicYears.requirement!, <AcademicYearsPage />),
    },
    {
      path: classrooms.to,
      element: protect(classrooms.requirement!, <ClassroomsPage />),
    },
    {
      path: children.to,
      element: protect(children.requirement!, <ChildrenPage />),
    },
    {
      path: catechists.to,
      element: protect(catechists.requirement!, <CatechistsPage />),
    },
    {
      path: catechistAssignments.to,
      element: protect(
        catechistAssignments.requirement!,
        <CatechistAssignmentsPage />,
      ),
    },
    {
      path: attendanceSchedules.to,
      element: protect(
        attendanceSchedules.requirement!,
        <AttendanceSchedulesPage />,
      ),
    },
    {
      path: catechistAttendance.to,
      element: protect(
        catechistAttendance.requirement!,
        <CatechistAttendancePage />,
      ),
    },
    {
      path: catechistQr.to,
      lazy: async () => {
        const { CatechistQrManagementPage } =
          await import("@/pages/CatechistQrManagementPage");
        return {
          Component: () =>
            protect(catechistQr.requirement!, <CatechistQrManagementPage />),
        };
      },
    },
    {
      path: qrAttendance.to,
      lazy: async () => {
        const { QrAttendancePage } = await import("@/pages/QrAttendancePage");
        return {
          Component: () =>
            protect(qrAttendance.requirement!, <QrAttendancePage />),
        };
      },
    },
    {
      path: adminAccounts.to,
      element: protect(adminAccounts.requirement!, <AdminAccountsPage />),
    },
    {
      path: adminRoles.to,
      element: protect(adminRoles.requirement!, <AdminRolesPage />),
    },
    {
      path: "*",
      element: protect({ kind: "session" }, <RouteFeedback status={404} />),
    },
  ];
  if (import.meta.env.DEV) {
    const showcase: NavigationItem = {
      label: "Hệ thống thiết kế",
      to: "/design-system",
      requirement: { kind: "session" },
    };
    groups.push({ label: "Hệ thống", items: [showcase] });
    routes.push({
      path: showcase.to,
      lazy: async () => {
        const { DesignSystemPage } = await import("@/pages/DesignSystemPage");
        return {
          Component: () => protect({ kind: "session" }, <DesignSystemPage />),
        };
      },
    });
  }
  return createBrowserRouter([
    {
      path: "/login",
      element: <LoginPage />,
      errorElement: <RouteFeedback status={500} />,
    },
    {
      element: <WorkspaceLayout overview={overview} groups={groups} />,
      errorElement: <RouteFeedback status={500} />,
      hydrateFallbackElement: <AsyncState state="loading" />,
      children: routes,
    },
  ]);
}
