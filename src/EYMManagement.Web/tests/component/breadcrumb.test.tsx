// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";

test("renders semantic breadcrumb links, non-link group labels, and current page", () => {
  render(
    <MemoryRouter initialEntries={["/children"]}>
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Quản lý" },
          { label: "Thiếu nhi" },
        ]}
      />
    </MemoryRouter>,
  );

  const nav = screen.getByRole("navigation", { name: "Đường dẫn" });
  const list = within(nav).getByRole("list");
  const items = within(list).getAllByRole("listitem");
  expect(items).toHaveLength(3);

  const homeLink = within(items[0]).getByRole("link", { name: "Tổng quan" });
  expect(homeLink).toHaveAttribute("href", "/");

  expect(within(items[1]).queryByRole("link")).toBeNull();
  expect(items[1]).toHaveTextContent("Quản lý");

  const current = within(items[2]).getByText("Thiếu nhi");
  expect(current).toHaveAttribute("aria-current", "page");
  expect(within(items[2]).queryByRole("link")).toBeNull();
});
