// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { SelectField } from "@/components/ui/select-field";

const options = [
  { value: "mercy", label: "Đoàn bác ái" },
  { value: "youth", label: "Nghĩa sĩ" },
];

test("searches Vietnamese labels and commits only an explicit choice", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <>
      <label htmlFor="division">Ngành</label>
      <SelectField
        id="division"
        options={options}
        value="mercy"
        searchable
        onValueChange={change}
      />
    </>,
  );
  const trigger = screen.getByRole("button", { name: "Ngành" });
  await user.click(trigger);
  const search = screen.getByRole("combobox", { name: "Tìm lựa chọn" });
  await user.type(search, " DOAN ");
  expect(screen.getByRole("option", { name: "Đoàn bác ái" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await user.clear(search);
  await user.type(search, "khong co");
  await user.keyboard("{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent(
    "Không tìm thấy lựa chọn",
  );
  expect(change).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(trigger).toHaveFocus();
  await user.keyboard("{Enter}");
  const reopened = screen.getByRole("combobox", { name: "Tìm lựa chọn" });
  expect(reopened).toHaveValue("");
  await user.type(reopened, "nghia");
  await user.keyboard("{Enter}");
  expect(change).toHaveBeenCalledExactlyOnceWith("youth");
  expect(trigger).toHaveFocus();
});

test("navigates the compact list independently of its committed value", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <>
      <label htmlFor="compact">Ngành</label>
      <SelectField
        id="compact"
        options={options}
        value="mercy"
        onValueChange={change}
      />
      <button type="button">Tiếp tục</button>
    </>,
  );
  const trigger = screen.getByRole("button", { name: "Ngành" });
  trigger.focus();
  await user.keyboard(" ");
  const list = screen.getByRole("listbox");
  await user.keyboard("{ArrowDown}");
  const active = screen.getByRole("option", { name: "Nghĩa sĩ" });
  expect(list).toHaveAttribute("aria-activedescendant", active.id);
  expect(active).toHaveAttribute("aria-selected", "false");
  await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
  expect(list).not.toBeInTheDocument();
  expect(change).not.toHaveBeenCalled();
  await user.click(trigger);
  await user.keyboard("{ArrowDown}{Enter}");
  expect(change).toHaveBeenCalledExactlyOnceWith("youth");
});

test("supports compact sm size variant while keeping selection behavior", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <>
      <label htmlFor="page-size">Số dòng</label>
      <SelectField
        id="page-size"
        size="sm"
        options={[
          { value: 10, label: "10" },
          { value: 25, label: "25" },
        ]}
        value={25}
        onValueChange={change}
      />
    </>,
  );
  const trigger = screen.getByRole("button", { name: "Số dòng" });
  expect(trigger).toHaveAttribute("data-size", "sm");
  await user.click(trigger);
  await user.click(screen.getByRole("option", { name: "10" }));
  expect(change).toHaveBeenCalledExactlyOnceWith(10);
});
