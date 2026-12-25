// @vitest-environment jsdom
import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ChildrenWorkspace } from "@/features/children";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import type { Child, ChildPage } from "@/features/children/childrenTypes";
import { createDivisionsDemoService } from "@/features/divisions/divisionsDemoService";
import { childDraft, childrenFixture } from "../fixtures/children";
import { deferred, renderWorkspace } from "../fixtures/render";
import { labels } from "../fixtures/children";

it("distinguishes loading, localized read errors and empty recovery (AC-11)", async () => {
  const pending = deferred<ChildPage>();
  const service = createChildrenDemoService(childrenFixture);
  const list = vi
    .fn(service.list)
    .mockImplementationOnce(() => pending.promise)
    .mockResolvedValueOnce({ items: [], page: 1, pageSize: 25, totalCount: 0 });
  const { user } = renderWorkspace(<ChildrenWorkspace />, {
    service: { ...service, list },
  });
  expect(screen.getByRole("status", { name: "Đang tải" })).toBeVisible();
  await act(async () => pending.reject(new Error("private diagnostic")));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Không thể tải/);
  expect(screen.queryByText(/private diagnostic/)).toBeNull();
  await user.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText(/Không có kết quả/)).toBeVisible();
  expect(screen.getByText("0/0 Bản ghi")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("renders breadcrumb above the panel, moves heading inside without subtitle, and counts cumulatively", async () => {
  const { user } = renderWorkspace(<ChildrenWorkspace />);
  await screen.findByRole("table");

  const breadcrumb = screen.getByRole("navigation", { name: "Đường dẫn" });
  expect(
    within(breadcrumb).getByRole("link", { name: "Tổng quan" }),
  ).toHaveAttribute("href", "/");
  expect(within(breadcrumb).getByText("Thiếu nhi")).toHaveAttribute(
    "aria-current",
    "page",
  );

  const heading = screen.getByRole("heading", { name: "Thiếu nhi", level: 1 });
  expect(heading.closest("section.panel")).not.toBeNull();
  expect(screen.queryByText("Danh sách và thông tin thiếu nhi.")).toBeNull();

  expect(screen.getByText("25/100 Bản ghi")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Trang sau" }));
  expect(await screen.findByText("50/100 Bản ghi")).toBeVisible();
});

it("waits 300 ms before reading changed search (AC-04)", async () => {
  const service = createChildrenDemoService(childrenFixture);
  const list = vi.fn(service.list);
  renderWorkspace(<ChildrenWorkspace />, { service: { ...service, list } });
  await screen.findByRole("row", { name: /An 00/ });
  vi.useFakeTimers();
  try {
    fireEvent.change(screen.getByRole("searchbox", { name: labels.search }), {
      target: { value: "Người Tìm" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(299));
    expect(list).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(list).toHaveBeenCalledTimes(2);
    expect(list.mock.calls.at(-1)?.[0]).toMatchObject({
      q: "Người Tìm",
      page: 1,
    });
  } finally {
    vi.useRealTimers();
  }
});

it("blocks invalid writes and suppresses duplicate saves while keeping input after a failed write (AC-05, AC-17)", async () => {
  const pending = deferred<Child>();
  const service = createChildrenDemoService(childrenFixture);
  const create = vi
    .fn(service.create)
    .mockImplementationOnce(() => pending.promise);
  const { user } = renderWorkspace(<ChildrenWorkspace />, {
    service: { ...service, create },
  });
  await user.click(await screen.findByRole("button", { name: labels.create }));
  const dialog = within(screen.getByRole("dialog"));
  const save = dialog.getByRole("button", { name: labels.save });
  const name = dialog.getByRole("textbox", { name: labels.name });
  await user.click(save);
  expect(name).toHaveAttribute("aria-invalid", "true");
  expect(create).not.toHaveBeenCalled();

  await user.type(name, childDraft.name);
  fireEvent.change(dialog.getByLabelText(labels.birthDate), {
    target: { value: "10/06/2013" },
  });
  const division = dialog.getByRole("button", { name: labels.division });
  await user.click(save);
  expect(division).toHaveFocus();
  expect(division).toHaveAttribute("aria-invalid", "true");
  await user.click(division);
  await user.click(screen.getByRole("option", { name: childDraft.division }));
  const form = save.closest("form");
  expect(form).not.toBeNull();
  await act(async () => {
    fireEvent.submit(form!);
    fireEvent.submit(form!);
  });
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledWith({
    ...childDraft,
    division: "div-thieu-nhi",
    classroom: "",
  });
  expect(save).toBeDisabled();
  expect(division).toBeDisabled();

  await act(async () => pending.reject(new Error("private write diagnostic")));
  expect(await dialog.findByRole("alert")).toHaveTextContent(/Không thể lưu/);
  expect(dialog.queryByText(/private write diagnostic/)).toBeNull();
  expect(name).toHaveValue(childDraft.name);
  await user.click(save);
  expect(create).toHaveBeenCalledTimes(2);
});

it("preserves orphan child division identity on unrelated edits when a replacement division shares the same label (TC-02)", async () => {
  const divisionsService = createDivisionsDemoService(
    [
      { id: "div-au-nhi", name: "Ấu nhi" },
      { id: "div-chien-con", name: "Chiên con" },
    ],
    () => 0,
  );
  const service = createChildrenDemoService(
    [
      {
        ...childDraft,
        id: "c-orphan",
        name: "Nguyễn Văn Mồ Côi",
        division: "Chiên con",
        classroom: "Lớp cũ",
      },
    ],
    () => divisionsService.snapshot(),
  );

  // Delete original empty division and create a new division with the exact same name
  await divisionsService.remove("div-chien-con");
  const replacement = await divisionsService.create({ name: "Chiên con" });

  const { user } = renderWorkspace(<ChildrenWorkspace />, {
    service,
    divisionsService,
  });

  await screen.findByRole("row", { name: /Nguyễn Văn Mồ Côi/ });
  await user.click(
    screen.getByRole("checkbox", { name: "Chọn Nguyễn Văn Mồ Côi" }),
  );
  await user.click(screen.getByRole("button", { name: labels.edit }));

  const dialog = within(screen.getByRole("dialog"));
  const classroomInput = dialog.getByRole("textbox", { name: "Lớp" });
  await user.clear(classroomInput);
  await user.type(classroomInput, "Lớp cập nhật");
  await user.click(dialog.getByRole("button", { name: labels.save }));

  expect(await screen.findByText("Lớp cập nhật")).toBeVisible();

  // Renaming the replacement division must NOT affect the orphan child
  await divisionsService.update(replacement.id, { name: "Chiên con Mới" });
  const persisted = service.snapshot().find((c) => c.id === "c-orphan");
  expect(persisted?.division).toBe("Chiên con");
  expect(persisted?.divisionId).toBe("div-chien-con");
});
