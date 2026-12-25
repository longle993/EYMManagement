// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { TablePagination } from "@/components/tables/TablePagination";

test("renders cumulative record count, handles Enter page jump, and rejects out-of-range input", async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  const onPageSizeChange = vi.fn();

  render(
    <TablePagination
      label="Phân trang mẫu"
      page={2}
      pages={4}
      pageSize={25}
      totalCount={95}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />,
  );

  expect(screen.getByText("50/95 Bản ghi")).toBeVisible();
  const input = screen.getByRole("textbox", { name: "Đến trang" });
  expect(input).toHaveValue("2");

  await user.clear(input);
  await user.type(input, "4{Enter}");
  expect(onPageChange).toHaveBeenCalledExactlyOnceWith(4);

  onPageChange.mockClear();
  await user.clear(input);
  await user.type(input, "9{Enter}");
  expect(onPageChange).not.toHaveBeenCalled();
  expect(input).toHaveValue("2");
});
