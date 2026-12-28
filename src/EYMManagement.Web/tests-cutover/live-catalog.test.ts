import { describe, expect, it } from "vitest";
import {
  defaultChildListQuery,
  parseChildListQuery,
  serializeChildListQuery,
} from "@/features/children/childrenListQuery";
import {
  defaultClassroomListQuery,
  parseClassroomListQuery,
  serializeClassroomListQuery,
} from "@/features/classrooms/classroomsListQuery";
import { ChildrenWorkspace } from "@/features/children/ChildrenWorkspace";
import { CatechistsWorkspace } from "@/features/catechists/CatechistsWorkspace";
import { ClassroomsWorkspace } from "@/features/classrooms/ClassroomsWorkspace";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { DemoDataProvider } from "@/context/DemoDataContext";
import { AccessProvider, createWebAccessSession } from "@/features/access";
import React from "react";

const ALL_PERMISSIONS = [
  { function: "CHILD", action: "VIEW" },
  { function: "CHILD", action: "CREATE" },
  { function: "CHILD", action: "UPDATE" },
  { function: "CHILD", action: "DELETE" },
  { function: "CHILD", action: "IMPORT" },
  { function: "CHILD", action: "EXPORT" },
  { function: "CATECHIST", action: "VIEW" },
  { function: "CATECHIST", action: "CREATE" },
  { function: "CATECHIST", action: "UPDATE" },
  { function: "CATECHIST", action: "DELETE" },
  { function: "CATECHIST", action: "IMPORT" },
  { function: "CATECHIST", action: "EXPORT" },
  { function: "CLASS", action: "VIEW" },
  { function: "CLASS", action: "CREATE" },
  { function: "CLASS", action: "UPDATE" },
  { function: "CLASS", action: "DELETE" },
  { function: "CLASS", action: "IMPORT" },
  { function: "CLASS", action: "EXPORT" },
  { function: "ACADEMIC_YEAR", action: "VIEW" },
  { function: "DIVISION", action: "VIEW" },
];

function renderWithProviders(element: React.ReactElement, route: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const session = createWebAccessSession({
    initialVerified: {
      username: "cutover-admin",
      isAdministrator: true,
      permissions: ALL_PERMISSIONS,
    },
  });
  return render(
    React.createElement(
      QueryClientProvider,
      { client: queryClient },
      React.createElement(
        AccessProvider,
        { session },
        React.createElement(
          DemoDataProvider,
          null,
          React.createElement(MemoryRouter, { initialEntries: [route] }, element),
        ),
      ),
    ),
  );
}

describe("Cutover live catalog query codecs and workspace contracts (AC-10–AC-16, TC-07–TC-10)", () => {
  it("excludes demo-only division filter from live Child URL query codec (AC-11, TC-08)", () => {
    expect("division" in defaultChildListQuery).toBe(false);
    const parsed = parseChildListQuery(
      new URLSearchParams("q=dat&division=demo-div&bornFrom=2015-01-01&bornTo=2016-12-31&sort=birth-date-desc&page=2"),
    );
    const serialized = serializeChildListQuery(parsed);
    expect(serialized.has("division")).toBe(false);
    expect(serialized.get("q")).toBe("dat");
    expect(serialized.get("sort")).toBe("birth-date-desc");
  });

  it("uses divisionId UUID filter in live Classroom URL query codec (AC-10, AC-12, TC-08)", () => {
    expect("divisionId" in defaultClassroomListQuery).toBe(true);
    const uuid = "11111111-2222-3333-4444-555555555555";
    const parsed = parseClassroomListQuery(
      new URLSearchParams(`q=TN&divisionId=${uuid}&sort=code-desc&page=1`),
    );
    const serialized = serializeClassroomListQuery(parsed);
    expect(serialized.get("divisionId")).toBe(uuid);
  });

  it("removes demo badge and demo-only Division/Classroom columns from live Children workspace (AC-11, AC-14)", () => {
    renderWithProviders(React.createElement(ChildrenWorkspace), "/children");
    expect(screen.queryByText("Dữ liệu mẫu")).toBeNull();
    expect(screen.queryByLabelText("Ngành")).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Ngành" })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Lớp" })).toBeNull();
  });

  it("removes demo badge from live Catechists and Classrooms workspaces (AC-10, AC-14)", () => {
    const first = renderWithProviders(React.createElement(CatechistsWorkspace), "/catechists");
    expect(screen.queryByText("Dữ liệu mẫu")).toBeNull();
    first.unmount();

    renderWithProviders(React.createElement(ClassroomsWorkspace), "/classrooms");
    expect(screen.queryByText("Dữ liệu mẫu")).toBeNull();
  });

  it("enables Delete for multi-row selection while keeping Edit restricted to exactly one row (AC-15, AC-16)", async () => {
    const user = userEvent.setup();
    renderWithProviders(React.createElement(ChildrenWorkspace), "/children");

    const rowCheckboxes = await screen.findAllByRole("checkbox", {
      name: /^Chọn (?!tất cả)/,
    });
    expect(rowCheckboxes.length).toBeGreaterThanOrEqual(2);
    await user.click(rowCheckboxes[0]);
    await user.click(rowCheckboxes[1]);

    const editButton = screen.getByRole("button", { name: /Sửa/i });
    const deleteButton = screen.getByRole("button", { name: /Xóa/i });
    expect(editButton).toBeDisabled();
    expect(deleteButton).not.toBeDisabled();
  });
});
