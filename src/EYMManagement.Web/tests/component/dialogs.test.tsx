// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { ChildrenWorkspace } from "@/features/children";
import { labels } from "../fixtures/children";
import { renderWorkspace } from "../fixtures/render";

it("warns before discarding dirty edits and restores focus after confirmation (AC-17)", async () => {
  const { user } = renderWorkspace(<ChildrenWorkspace />);
  const trigger = await screen.findByRole("button", { name: labels.create });
  await user.click(trigger);
  const editor = screen.getByRole("dialog");
  const name = within(editor).getByRole("textbox", { name: labels.name });
  await user.type(name, "Tên đang chỉnh sửa");
  await user.keyboard("{Escape}");
  const warning = screen.getByRole("alertdialog");
  expect(warning).toHaveTextContent(/thay đổi chưa lưu/i);
  await user.click(
    within(warning).getByRole("button", { name: "Tiếp tục chỉnh sửa" }),
  );
  expect(name).toHaveValue("Tên đang chỉnh sửa");
  expect(editor).toContainElement(document.activeElement as HTMLElement);
  await user.keyboard("{Escape}");
  await user.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Bỏ thay đổi",
    }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
});
