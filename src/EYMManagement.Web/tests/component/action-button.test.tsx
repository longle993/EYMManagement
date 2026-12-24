// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ActionButton } from "@/components/buttons/ActionButton";

it("names icon-only controls and shows keyboard and pointer tooltips (AC-03, AC-07)", async () => {
  const user = userEvent.setup();
  const action = vi.fn();
  render(<ActionButton action="edit" display="icon" onClick={action} />);
  const button = screen.getByRole("button", { name: "Sửa" });
  await user.tab();
  expect(button).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Sửa");
  await user.keyboard("{Enter}");
  expect(action).toHaveBeenCalledTimes(1);
  await user.tab();
  await user.hover(button);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Sửa");
});

it("suppresses disabled and pending actions (AC-03)", async () => {
  const user = userEvent.setup();
  const action = vi.fn();
  render(
    <>
      <ActionButton action="save" loading onClick={action} />
      <ActionButton action="delete" disabled onClick={action} />
    </>,
  );
  const pending = screen.getByRole("button", { name: /Lưu/ });
  const disabled = screen.getByRole("button", { name: "Xóa" });
  expect(pending).toBeDisabled();
  expect(pending).toHaveAttribute("aria-busy", "true");
  expect(disabled).toBeDisabled();
  await user.click(pending);
  await user.click(disabled);
  expect(action).not.toHaveBeenCalled();
});
