// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { ClassroomsWorkspace } from "@/features/classrooms";
import { renderWorkspace } from "../fixtures/render";

it("creates a classroom, rejects duplicate normalized code in the same year, and locks year/code on edit", async () => {
  const { user } = renderWorkspace(<ClassroomsWorkspace />, {
    path: "/classrooms",
  });
  await screen.findByRole("table");
  expect(screen.getByText("25/32 Bản ghi")).toBeVisible();

  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  await user.click(within(toolbar).getByRole("button", { name: "Thêm mới" }));
  const dialog = within(screen.getByRole("dialog"));

  await user.click(dialog.getByRole("button", { name: "Năm học" }));
  await user.click(screen.getByRole("option", { name: "2026–2027" }));
  await user.type(dialog.getByRole("textbox", { name: "Mã lớp" }), " an-01 ");
  await user.type(
    dialog.getByRole("textbox", { name: "Tên lớp" }),
    "Ấu nhi trùng mã",
  );
  await user.click(dialog.getByRole("button", { name: "Ngành" }));
  await user.click(screen.getByRole("option", { name: "Ấu nhi" }));
  await user.click(dialog.getByRole("button", { name: "Lưu" }));

  expect(
    await dialog.findByText(/Mã lớp đã tồn tại trong năm học này/),
  ).toBeVisible();

  const codeInput = dialog.getByRole("textbox", { name: "Mã lớp" });
  await user.clear(codeInput);
  await user.type(codeInput, "AN-99");
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByText("25/33 Bản ghi")).toBeVisible();

  // Select first row and verify year + code are disabled on edit
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  await user.click(within(rows[0]).getByRole("checkbox"));
  await user.click(within(toolbar).getByRole("button", { name: "Sửa" }));
  const editDialog = within(screen.getByRole("dialog"));
  expect(editDialog.getByRole("button", { name: "Năm học" })).toBeDisabled();
  expect(editDialog.getByRole("textbox", { name: "Mã lớp" })).toBeDisabled();
});
