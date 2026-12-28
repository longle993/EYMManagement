// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { ChildrenWorkspace } from "@/features/children";
import { labels } from "../fixtures/children";
import { renderWorkspace } from "../fixtures/render";

it("exposes configurable columns and selection-aware toolbar actions (AC-10, AC-16)", async () => {
  const { user } = renderWorkspace(<ChildrenWorkspace />);
  const table = await screen.findByRole("table");
  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  const edit = within(toolbar).getByRole("button", { name: labels.edit });
  const remove = within(toolbar).getByRole("button", { name: labels.delete });
  expect(edit).toBeDisabled();
  expect(remove).toBeDisabled();

  const rows = within(table).getAllByRole("row").slice(1);
  await user.click(within(rows[0]).getByRole("checkbox"));
  expect(edit).toBeEnabled();
  expect(remove).toBeEnabled();
  await user.click(within(rows[1]).getByRole("checkbox"));
  expect(edit).toBeDisabled();
  expect(remove).toBeEnabled();
  for (const name of [labels.create, labels.import, labels.export]) {
    expect(within(toolbar).getByRole("button", { name })).toBeEnabled();
  }

  await user.click(screen.getByRole("button", { name: "Hiển thị cột" }));
  const parentPhone = screen.getByRole("checkbox", { name: "SĐT phụ huynh" });
  await user.click(parentPhone);
  expect(
    within(table).queryByRole("columnheader", { name: "SĐT phụ huynh" }),
  ).toBeNull();
  await user.click(parentPhone);
  expect(
    within(table).getByRole("columnheader", { name: "SĐT phụ huynh" }),
  ).toBeVisible();
});
