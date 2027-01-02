// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AcademicYearsWorkspace, createAcademicYearsLiveService } from "@/features/academic-years";
import { createTestAccessSession, renderWorkspace } from "../fixtures/render";

it("omits Excel buttons, enforces non-overlap and duplicate-name rules, and blocks deleting years with classrooms", async () => {
  const { user } = renderWorkspace(<AcademicYearsWorkspace />, {
    path: "/academic-years",
  });
  await screen.findByRole("table");

  const breadcrumb = screen.getByRole("navigation", { name: "Đường dẫn" });
  expect(within(breadcrumb).getByText("Năm học")).toHaveAttribute(
    "aria-current",
    "page",
  );
  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  expect(
    within(toolbar).queryByRole("button", { name: "Nhập Excel" }),
  ).toBeNull();
  expect(
    within(toolbar).queryByRole("button", { name: "Xuất Excel" }),
  ).toBeNull();

  // Attempt to delete 2026–2027 (which has seeded classrooms) -> refused
  await user.click(screen.getByRole("checkbox", { name: "Chọn 2026–2027" }));
  await user.click(within(toolbar).getByRole("button", { name: "Xóa" }));
  const confirm = within(screen.getByRole("alertdialog"));
  await user.click(confirm.getByRole("button", { name: "Xóa" }));
  expect(
    await confirm.findByText(/Không thể xóa năm học đang có lớp học/),
  ).toBeVisible();
  await user.click(confirm.getByRole("button", { name: "Hủy" }));

  // Create overlapping academic year -> inline error, then valid range succeeds
  await user.click(within(toolbar).getByRole("button", { name: "Thêm mới" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.type(
    dialog.getByRole("textbox", { name: "Tên năm học" }),
    "2029–2030",
  );
  fireEvent.change(dialog.getByLabelText("Ngày bắt đầu"), {
    target: { value: "31/08/2029" },
  });
  fireEvent.change(dialog.getByLabelText("Ngày kết thúc"), {
    target: { value: "31/08/2030" },
  });
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await dialog.findByText(/Khoảng thời gian trùng/)).toBeVisible();

  fireEvent.change(dialog.getByLabelText("Ngày bắt đầu"), {
    target: { value: "01/09/2029" },
  });
  await user.click(dialog.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByText("2029–2030")).toBeVisible();
});

it("keeps ordinary edits implicit and sends an explicit designation in the live year editor", async () => {
  const session = createTestAccessSession();
  const year = {
    id: "00000000-0000-4000-8000-000000000101",
    name: "Năm học kiểm thử",
    startDate: "2026-09-01",
    endDate: "2027-05-31",
    isCurrent: false,
  };
  const writes: Record<string, unknown>[] = [];
  const readCurrent = vi.fn(() =>
    year.isCurrent
      ? Response.json(year)
      : Response.json(
          { code: "current_academic_year_not_selected", status: 404, traceId: "year-fixture" },
          { status: 404, headers: { "Content-Type": "application/problem+json" } },
        ),
  );
  const realFetch = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
    const catalog = "/api/catalog/academic-years";
    if (url.pathname === catalog + "/current") return readCurrent();
    if (url.pathname === catalog + "/paged") {
      return Response.json(
        { items: [year], page: Number(url.searchParams.get("page")), pageSize: Number(url.searchParams.get("pageSize")), totalCount: 1 },
        { headers: { "EYM-Year-Scope": "all" } },
      );
    }
    if (url.pathname !== `${catalog}/${year.id}`) return realFetch(input, init);
    if (init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      writes.push(body);
      year.name = String(body.name);
      if (body.isCurrent === true) year.isCurrent = true;
    }
    return Response.json(year);
  });
  try {
    const { user } = renderWorkspace(
      <AcademicYearsWorkspace service={createAcademicYearsLiveService(session)} />,
      { path: "/academic-years", session },
    );
    expect(await screen.findByText(/Chưa có năm học hiện tại được chọn/)).toBeVisible();
    const toolbar = within(screen.getByRole("toolbar", { name: "Thao tác danh sách" }));
    const openEditor = async (name: string) => {
      const row = await screen.findByRole("checkbox", { name: `Chọn ${name}` });
      if (!(row as HTMLInputElement).checked && row.getAttribute("aria-checked") !== "true") await user.click(row);
      await user.click(toolbar.getByRole("button", { name: "Sửa" }));
      return within(await screen.findByRole("dialog"));
    };
    const ordinary = await openEditor(year.name);
    const name = await ordinary.findByRole("textbox", { name: "Tên năm học" });
    await user.clear(name);
    await user.type(name, "Năm học đã chỉnh");
    await user.click(ordinary.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).not.toHaveProperty("isCurrent");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const designation = await openEditor("Năm học đã chỉnh");
    const current = await designation.findByRole("checkbox", { name: /năm học hiện tại/i });
    expect(current).not.toBeChecked();
    await user.click(current);
    await user.click(designation.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]).toHaveProperty("isCurrent", true);
    expect(await screen.findByText("Năm học hiện tại: Năm học đã chỉnh")).toBeVisible();
    expect(readCurrent.mock.calls.length).toBeGreaterThan(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

