// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { DateField } from "@/components/ui/date-field";

it("jumps to a year and month without committing until a day is chosen", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<DateField id="date" value="06/12/2026" onChange={change} />);
  await user.click(screen.getByRole("button", { name: "Mở lịch" }));
  const year = screen.getByRole("textbox", { name: "Năm" });
  await user.clear(year);
  await user.type(year, "2024{Enter}");
  await user.click(screen.getByRole("button", { name: /^Tháng$/ }));
  await user.click(screen.getByRole("option", { name: /^Tháng 2$/ }));
  expect(change).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "29/02/2024" }));
  expect(change).toHaveBeenCalledExactlyOnceWith("29/02/2024");
});

it("moves by day across a year boundary and commits from the keyboard", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(<DateField id="date" value="31/12/2026" onChange={change} />);
  await user.click(screen.getByRole("button", { name: "Mở lịch" }));
  expect(screen.getByRole("button", { name: "31/12/2026" })).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("button", { name: "01/01/2027" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(change).toHaveBeenCalledExactlyOnceWith("01/01/2027");
});
