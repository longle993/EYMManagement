// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { ChildrenWorkspace } from "@/features/children";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import { ClassroomsWorkspace } from "@/features/classrooms";
import { DivisionsWorkspace } from "@/features/divisions";
import { createDivisionsDemoService } from "@/features/divisions/divisionsDemoService";
import { seedChildren } from "@/data/mocks/seedChildren";
import { seedClassrooms } from "@/data/mocks/seedClassrooms";
import { seedDivisions } from "@/data/mocks/seedDivisions";
import { childDraft } from "../fixtures/children";
import { renderWorkspace } from "../fixtures/render";

it("manages divisions, rejects duplicates, guards classroom deletion, and omits Excel actions", async () => {
  const { user } = renderWorkspace(<DivisionsWorkspace />, {
    path: "/divisions",
  });
  await screen.findByRole("table");

  const breadcrumb = screen.getByRole("navigation", { name: "Đường dẫn" });
  expect(
    within(breadcrumb).getByRole("link", { name: "Tổng quan" }),
  ).toHaveAttribute("href", "/");
  expect(within(breadcrumb).getByText("Danh mục")).toBeVisible();
  expect(within(breadcrumb).getByText("Ngành")).toHaveAttribute(
    "aria-current",
    "page",
  );

  const heading = screen.getByRole("heading", { name: "Ngành", level: 1 });
  expect(heading.closest("section.panel")).not.toBeNull();

  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  expect(
    within(toolbar).queryByRole("button", { name: "Nhập Excel" }),
  ).toBeNull();
  expect(
    within(toolbar).queryByRole("button", { name: "Xuất Excel" }),
  ).toBeNull();
  expect(screen.getByText("5/5 Bản ghi")).toBeVisible();

  // Create duplicate trimmed/case-insensitive name -> rejected inline
  await user.click(within(toolbar).getByRole("button", { name: "Thêm mới" }));
  const dialog = within(screen.getByRole("dialog"));
  const nameInput = dialog.getByRole("textbox", { name: "Tên ngành" });
  await user.type(nameInput, " ấu nhi ");
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await dialog.findByText(/Tên ngành đã tồn tại/)).toBeVisible();

  // Create valid division
  await user.clear(nameInput);
  await user.type(nameInput, "Dự trưởng");
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByText("6/6 Bản ghi")).toBeVisible();
  expect(screen.getByRole("cell", { name: "Dự trưởng" })).toBeVisible();

  // Protected delete: Ấu nhi has classrooms
  await user.click(screen.getByRole("checkbox", { name: "Chọn Ấu nhi" }));
  await user.click(within(toolbar).getByRole("button", { name: "Xóa" }));
  const deleteDialog = within(screen.getByRole("alertdialog"));
  await user.click(deleteDialog.getByRole("button", { name: "Xóa" }));
  expect(
    await deleteDialog.findByText(
      /Không thể xóa ngành đang có lớp học\. Hãy chuyển hoặc xóa các lớp thuộc ngành này trước\./,
    ),
  ).toBeVisible();
  await user.click(deleteDialog.getByRole("button", { name: "Hủy" }));

  // Allowed delete: Chiên con has 0 classrooms
  await user.click(screen.getByRole("checkbox", { name: "Chọn Ấu nhi" }));
  await user.click(screen.getByRole("checkbox", { name: "Chọn Chiên con" }));
  await user.click(within(toolbar).getByRole("button", { name: "Xóa" }));
  const allowDialog = within(screen.getByRole("alertdialog"));
  await user.click(allowDialog.getByRole("button", { name: "Xóa" }));
  expect(await screen.findByText("5/5 Bản ghi")).toBeVisible();
  expect(screen.queryByRole("cell", { name: "Chiên con" })).toBeNull();
});

it("propagates division rename to classrooms and retained fictional child data while omitting division and classroom from the live child view", async () => {
  const divisionsService = createDivisionsDemoService(
    seedDivisions,
    (divisionId) =>
      seedClassrooms.filter((classroom) => classroom.divisionId === divisionId)
        .length,
  );
  const childrenService = createChildrenDemoService(
    [
      ...seedChildren,
      {
        ...childDraft,
        id: "c-chien-con-demo",
        name: "Nguyễn Văn Chiên Con",
        division: "Chiên con",
      },
    ],
    () => divisionsService.snapshot(),
  );

  const { user } = renderWorkspace(
    <>
      <DivisionsWorkspace />
      <ClassroomsWorkspace />
      <ChildrenWorkspace />
    </>,
    {
      path: "/divisions",
      divisionsService,
      service: childrenService,
    },
  );

  const divisionsRegion = await screen.findByRole("region", {
    name: "Danh sách ngành",
  });
  await user.click(
    within(divisionsRegion).getByRole("checkbox", { name: "Chọn Ấu nhi" }),
  );

  const toolbars = screen.getAllByRole("toolbar", {
    name: "Thao tác danh sách",
  });
  await user.click(within(toolbars[0]).getByRole("button", { name: "Sửa" }));
  const editDialog = within(screen.getByRole("dialog"));
  const input = editDialog.getByRole("textbox", { name: "Tên ngành" });
  await user.clear(input);
  await user.type(input, "Ấu nhi Mới");
  await user.click(editDialog.getByRole("button", { name: "Lưu" }));

  const classroomsRegion = await screen.findByRole("region", {
    name: "Danh sách lớp học",
  });
  expect(
    await within(classroomsRegion).findAllByText("Ấu nhi Mới"),
  ).not.toHaveLength(0);

  // Retained fictional child demo data reflects the renamed division and preserves deleted empty division labels.
  expect(
    childrenService
      .snapshot()
      .some((child) => child.division === "Ấu nhi Mới"),
  ).toBe(true);

  await divisionsService.remove("div-chien-con");
  const preservedDemoChild = childrenService
    .snapshot()
    .find((child) => child.id === "c-chien-con-demo");
  expect(preservedDemoChild?.division).toBe("Chiên con");
  expect(preservedDemoChild?.divisionId).toBe("div-chien-con");

  // Live Child view omits Division and Classroom columns.
  const childrenRegion = await screen.findByRole("region", {
    name: "Danh sách thiếu nhi",
  });
  expect(
    within(childrenRegion).queryByRole("columnheader", { name: "Ngành" }),
  ).toBeNull();
  expect(
    within(childrenRegion).queryByRole("columnheader", { name: "Lớp" }),
  ).toBeNull();
});
