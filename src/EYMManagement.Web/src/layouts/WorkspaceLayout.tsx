import { Outlet } from "react-router-dom";
import {
  WorkspaceHeader,
  type NavigationGroup,
  type NavigationItem,
} from "@/components/navigation/WorkspaceHeader";

export function WorkspaceLayout({
  overview,
  groups,
}: {
  overview: NavigationItem;
  groups: NavigationGroup[];
}) {
  return (
    <>
      <a
        href="#workspace"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:bg-surface focus:p-2"
      >
        Đến nội dung chính
      </a>
      <WorkspaceHeader overview={overview} groups={groups} />
      <main
        id="workspace"
        tabIndex={-1}
        className="mx-auto min-w-0 max-w-[1600px] px-4 py-6 lg:px-6 lg:py-8"
      >
        <Outlet />
      </main>
    </>
  );
}
