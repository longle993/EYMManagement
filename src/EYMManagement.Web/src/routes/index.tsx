import { createBrowserRouter, type RouteObject } from "react-router-dom";
import { AsyncState } from "@/components/feedback/AsyncState";
import { RouteFeedback } from "@/components/feedback/RouteFeedback";
import type { NavigationGroup } from "@/components/navigation/WorkspaceHeader";
import { WorkspaceLayout } from "@/layouts/WorkspaceLayout";
import { ChildrenPage } from "@/pages/ChildrenPage";
import { DashboardPage } from "@/pages/DashboardPage";

const overview = { label: "Tổng quan", to: "/" };
const children = { label: "Thiếu nhi", to: "/children" };

export function createWorkspaceRouter() {
  const groups: NavigationGroup[] = [{ label: "Quản lý", items: [children] }];
  const routes: RouteObject[] = [
    { index: true, element: <DashboardPage /> },
    { path: children.to, element: <ChildrenPage /> },
    { path: "*", element: <RouteFeedback status={404} /> },
  ];
  if (import.meta.env.DEV) {
    const showcase = { label: "Hệ thống thiết kế", to: "/design-system" };
    groups.push({ label: "Hệ thống", items: [showcase] });
    routes.push({
      path: showcase.to,
      lazy: async () => {
        const { DesignSystemPage } = await import("@/pages/DesignSystemPage");
        return { Component: DesignSystemPage };
      },
    });
  }
  return createBrowserRouter([
    {
      element: <WorkspaceLayout overview={overview} groups={groups} />,
      errorElement: <RouteFeedback status={500} />,
      hydrateFallbackElement: <AsyncState state="loading" />,
      children: routes,
    },
  ]);
}
