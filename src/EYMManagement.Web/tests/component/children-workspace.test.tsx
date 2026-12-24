// @vitest-environment jsdom
import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ChildrenWorkspace } from "@/features/children";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import type { Child, ChildPage } from "@/features/children/childrenTypes";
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
  expect(screen.queryByRole("alert")).toBeNull();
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
    target: { value: childDraft.birthDate },
  });
  await user.selectOptions(
    dialog.getByRole("combobox", { name: labels.division }),
    childDraft.division,
  );
  const form = save.closest("form");
  expect(form).not.toBeNull();
  await act(async () => {
    fireEvent.submit(form!);
    fireEvent.submit(form!);
  });
  expect(create).toHaveBeenCalledTimes(1);
  expect(save).toBeDisabled();

  await act(async () => pending.reject(new Error("private write diagnostic")));
  expect(await dialog.findByRole("alert")).toHaveTextContent(/Không thể lưu/);
  expect(dialog.queryByText(/private write diagnostic/)).toBeNull();
  expect(name).toHaveValue(childDraft.name);
  await user.click(save);
  expect(create).toHaveBeenCalledTimes(2);
});
