// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { CatechistsWorkspace } from "@/features/catechists";
import { renderWorkspace } from "../fixtures/render";

it("rejects future birth dates, allows blank saint names, and paginates cumulatively", async () => {
  const { user } = renderWorkspace(<CatechistsWorkspace />, {
    path: "/catechists",
  });
  await screen.findByRole("table");
  expect(screen.getByText("25/32 Bản ghi")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Trang sau" }));
  expect(await screen.findByText("32/32 Bản ghi")).toBeVisible();

  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  await user.click(within(toolbar).getByRole("button", { name: "Thêm mới" }));
  const dialog = within(screen.getByRole("dialog"));

  await user.type(
    dialog.getByRole("textbox", { name: "Họ và tên đệm" }),
    "Nguyễn",
  );
  await user.type(dialog.getByRole("textbox", { name: "Tên" }), "Tân");
  fireEvent.change(dialog.getByLabelText("Ngày sinh"), {
    target: { value: "01/01/2999" },
  });
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(
    await dialog.findByText(/Ngày sinh không được lớn hơn ngày hiện tại/),
  ).toBeVisible();

  fireEvent.change(dialog.getByLabelText("Ngày sinh"), {
    target: { value: "15/05/2001" },
  });
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByText("33/33 Bản ghi")).toBeVisible();
});
