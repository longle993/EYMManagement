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
  const surname = within(editor).getByRole("textbox", {
    name: "Họ và tên đệm",
  });
  await user.type(surname, "Trần Minh");
  await user.keyboard("{Escape}");
  const warning = screen.getByRole("alertdialog");
  expect(warning).toHaveTextContent(/thay đổi chưa lưu/i);
  await user.click(
    within(warning).getByRole("button", { name: "Tiếp tục chỉnh sửa" }),
  );
  expect(surname).toHaveValue("Trần Minh");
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
