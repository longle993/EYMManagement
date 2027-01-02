// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { CatechistAssignmentsWorkspace } from "@/features/catechist-assignments";
import { renderWorkspace } from "../fixtures/render";

it("scopes classrooms to selected year, rejects duplicate pairing, allows add/remove, and omits Edit/Excel", async () => {
  const { user } = renderWorkspace(<CatechistAssignmentsWorkspace />, {
    path: "/catechist-assignments",
  });
  await screen.findByRole("table");

  const breadcrumb = screen.getByRole("navigation", { name: "Đường dẫn" });
  expect(
    within(breadcrumb).getByRole("link", { name: "Tổng quan" }),
  ).toHaveAttribute("href", "/");
  expect(within(breadcrumb).getByText("Quản lý")).toBeVisible();
  expect(within(breadcrumb).getByText("Phân công giáo lý viên")).toHaveAttribute(
    "aria-current",
    "page",
  );

  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  expect(within(toolbar).queryByRole("button", { name: "Sửa" })).toBeNull();
  expect(
    within(toolbar).queryByRole("button", { name: "Nhập Excel" }),
  ).toBeNull();
  expect(
    within(toolbar).queryByRole("button", { name: "Xuất Excel" }),
  ).toBeNull();
  expect(screen.getByText("13/13 Bản ghi")).toBeVisible();

  // Open add dialog: defaults to current academic year so classroom is immediately enabled
  await user.click(within(toolbar).getByRole("button", { name: "Thêm mới" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByRole("button", { name: "Năm học" })).toHaveTextContent(
    "2024–2025",
  );
  expect(dialog.getByRole("button", { name: "Lớp học" })).toBeEnabled();

  // Select year 2026–2027, select AN-01, select cat-001 (already assigned) -> duplicate error
  await user.click(dialog.getByRole("button", { name: "Năm học" }));
  await user.click(screen.getByRole("option", { name: "2026–2027" }));
  await user.click(dialog.getByRole("button", { name: "Lớp học" }));
  await user.click(screen.getByRole("option", { name: "AN-01 — Ấu nhi 1" }));
  await user.click(dialog.getByRole("button", { name: "Giáo lý viên" }));
  await user.click(
    screen.getByRole("option", { name: "Giuse Nguyễn Văn An 01" }),
  );
  await user.click(dialog.getByRole("button", { name: "Lưu" }));

  expect(
    await dialog.findByText(
      /Giáo lý viên này đã được phân công vào lớp đã chọn\./,
    ),
  ).toBeVisible();

  // Switching year clears classroom
  await user.click(dialog.getByRole("button", { name: "Năm học" }));
  await user.click(screen.getByRole("option", { name: "2027–2028" }));
  expect(dialog.getByRole("button", { name: "Lớp học" })).toHaveTextContent(
    "Chọn lớp học",
  );

  // Pick a new classroom + catechist pair in 2027–2028
  await user.click(dialog.getByRole("button", { name: "Lớp học" }));
  await user.click(screen.getByRole("option", { name: "NS-01 — Nghĩa sĩ 1" }));
  await user.click(dialog.getByRole("button", { name: "Lưu" }));

  expect(await screen.findByText("14/14 Bản ghi")).toBeVisible();

  // Select newly created row and delete it
  const checkbox = screen.getByRole("checkbox", {
    name: "Chọn NS-01 Giuse Nguyễn Văn An 01",
  });
  await user.click(checkbox);
  await user.click(within(toolbar).getByRole("button", { name: "Xóa" }));
  const confirmDialog = within(screen.getByRole("alertdialog"));
  await user.click(confirmDialog.getByRole("button", { name: "Xóa" }));

  expect(await screen.findByText("13/13 Bản ghi")).toBeVisible();
});
