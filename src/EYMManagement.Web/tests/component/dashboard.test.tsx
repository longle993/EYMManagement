// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { DashboardWorkspace } from "@/features/dashboard";
import { ChildrenWorkspace } from "@/features/children";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import { childDraft } from "../fixtures/children";
import { labels } from "../fixtures/children";
import { renderWorkspace } from "../fixtures/render";

it("projects fictional child mutations into the dashboard without another repository (AC-15, AC-18)", async () => {
  const service = createChildrenDemoService();
  const { user } = renderWorkspace(
    <>
      <DashboardWorkspace />
      <ChildrenWorkspace />
    </>,
    { service },
  );
  const count = await screen.findByRole("region", { name: "Thiếu nhi" });
  expect(within(count).getByText("100", { exact: true })).toBeVisible();
  await user.click(await screen.findByRole("button", { name: labels.create }));
  const dialog = within(screen.getByRole("dialog"));
  await user.type(
    dialog.getByRole("textbox", { name: labels.name }),
    childDraft.name,
  );

  fireEvent.change(dialog.getByLabelText(labels.birthDate), {
    target: { value: childDraft.birthDate },
  });
  await user.selectOptions(
    dialog.getByRole("combobox", { name: labels.division }),
    childDraft.division,
  );
  await user.click(dialog.getByRole("button", { name: labels.save }));
  expect(await within(count).findByText("101", { exact: true })).toBeVisible();
  const recent = screen.getByRole("region", { name: "Thiếu nhi mới" });
  expect(await within(recent).findByText(childDraft.name)).toBeVisible();
});
