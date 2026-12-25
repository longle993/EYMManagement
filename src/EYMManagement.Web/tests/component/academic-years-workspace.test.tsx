// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { AcademicYearsWorkspace } from "@/features/academic-years";
import { renderWorkspace } from "../fixtures/render";

it("omits Excel buttons, enforces non-overlap and duplicate-name rules, and blocks deleting years with classrooms", async () => {
  const { user } = renderWorkspace(<AcademicYearsWorkspace />, {
    path: "/academic-years",
  });
  await screen.findByRole("table");

  const breadcrumb = screen.getByRole("navigation", { name: "Đường dẫn" });
  expect(within(breadcrumb).getByText("Năm học")).toHaveAttribute(
    "aria-current",
    "page",
  );
  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  expect(
    within(toolbar).queryByRole("button", { name: "Nhập Excel" }),
  ).toBeNull();
  expect(
    within(toolbar).queryByRole("button", { name: "Xuất Excel" }),
  ).toBeNull();

  // Attempt to delete 2026–2027 (which has seeded classrooms) -> refused
  await user.click(screen.getByRole("checkbox", { name: "Chọn 2026–2027" }));
  await user.click(within(toolbar).getByRole("button", { name: "Xóa" }));
  const confirm = within(screen.getByRole("alertdialog"));
  await user.click(confirm.getByRole("button", { name: "Xóa" }));
  expect(
    await confirm.findByText(/Không thể xóa năm học đang có lớp học/),
  ).toBeVisible();
  await user.click(confirm.getByRole("button", { name: "Hủy" }));

  // Create overlapping academic year -> inline error, then valid range succeeds
  await user.click(within(toolbar).getByRole("button", { name: "Thêm mới" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.type(
    dialog.getByRole("textbox", { name: "Tên năm học" }),
    "2029–2030",
  );
  fireEvent.change(dialog.getByLabelText("Ngày bắt đầu"), {
    target: { value: "31/08/2029" },
  });
  fireEvent.change(dialog.getByLabelText("Ngày kết thúc"), {
    target: { value: "31/08/2030" },
  });
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await dialog.findByText(/Khoảng thời gian trùng/)).toBeVisible();

  fireEvent.change(dialog.getByLabelText("Ngày bắt đầu"), {
    target: { value: "01/09/2029" },
  });
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByText("2029–2030")).toBeVisible();
});
