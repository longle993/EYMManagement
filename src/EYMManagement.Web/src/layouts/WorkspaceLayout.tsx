import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  WorkspaceHeader,
  type NavigationGroup,
  type NavigationItem,
} from "@/components/navigation/WorkspaceHeader";
import { meetsAccessRequirement, useAccessState } from "@/features/access";

export function WorkspaceLayout({
  overview,
  groups,
}: {
  overview: NavigationItem;
  groups: NavigationGroup[];
}) {
  const state = useAccessState();
  const location = useLocation();

  if (state.status === "signed_out") {
    const returnTo = `${location.pathname}${location.search}`;
    const target =
      returnTo && returnTo !== "/"
        ? `/login?returnTo=${encodeURIComponent(returnTo)}`
        : "/login";
    return <Navigate to={target} replace />;
  }

  const visibleGroups =
    state.status === "verified"
      ? groups
          .map((group) => ({
            ...group,
            items: group.items.filter(
              (item) =>
                !item.requirement ||
                meetsAccessRequirement(
                  item.requirement,
                  state.isAdministrator,
                  state.permissions,
                ),
            ),
          }))
          .filter((group) => group.items.length > 0)
      : [];

  return (
    <div className="md:flex md:h-dvh md:flex-col md:overflow-hidden">
      <a
        href="#workspace"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:bg-surface focus:p-2"
      >
        Đến nội dung chính
      </a>
      <WorkspaceHeader overview={overview} groups={visibleGroups} />
      <main
        id="workspace"
        tabIndex={-1}
        className="mx-auto w-full min-w-0 max-w-[1600px] px-4 py-3 md:flex md:min-h-0 md:flex-1 md:flex-col md:overflow-hidden lg:px-6 lg:py-4"
      >
        <Outlet />
      </main>
    </div>
  );
}
