// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  AttendanceSchedulesWorkspace,
  createAttendanceSchedulesDemoService,
} from "@/features/attendance-schedules";
import type { PermissionPair } from "@/features/access/accessTypes";
import { DashboardWorkspace } from "@/features/dashboard";
import { renderWorkspace } from "../fixtures/render";
import { createAttendanceSchedulesApi, matchesAttendanceScheduleApi } from "../fixtures/attendanceSchedulesApi";

function stubScheduleRequests(catalogRead?: (url: URL) => Response | undefined) {
  const fixture = createAttendanceSchedulesApi(() => new Date());
  const original = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
    if (!matchesAttendanceScheduleApi(url)) return catalogRead?.(url) ?? original(input, init);
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const result = await fixture.handle(init?.method ?? "GET", url, body);
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { "Content-Type": result.status >= 400 ? "application/problem+json" : "application/json" },
    });
  });
  return fixture;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("gates actions by state/cutoff, shows detail modal, validates/detects conflicts, and cancels with slot release", async () => {
  vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  stubScheduleRequests();
  const { user } = renderWorkspace(<AttendanceSchedulesWorkspace />, {
    path: "/attendance-schedules",
  });
  await screen.findByRole("table");

  const breadcrumb = screen.getByRole("navigation", { name: "Đường dẫn" });
  expect(
    within(breadcrumb).getByRole("link", { name: "Tổng quan" }),
  ).toHaveAttribute("href", "/");
  expect(within(breadcrumb).getByText("Điểm danh")).toBeVisible();
  expect(
    within(breadcrumb).getByText("Đăng ký lịch điểm danh"),
  ).toHaveAttribute("aria-current", "page");

  const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
  expect(within(toolbar).queryByRole("button", { name: "Xóa" })).toBeNull();
  expect(
    within(toolbar).queryByRole("button", { name: "Nhập Excel" }),
  ).toBeNull();
  expect(
    within(toolbar).queryByRole("button", { name: "Xuất Excel" }),
  ).toBeNull();

  const viewBtn = within(toolbar).getByRole("button", { name: "Xem" });
  const editBtn = within(toolbar).getByRole("button", { name: "Sửa" });
  const cancelBtn = within(toolbar).getByRole("button", { name: "Hủy lịch" });

  // Default status filter is Active ("Đang áp dụng"), so cancelled schedules are hidden initially
  const statusFilter = screen.getByLabelText("Trạng thái");
  expect(statusFilter).toHaveTextContent("Đang áp dụng");
  expect(
    screen.queryByRole("checkbox", {
      name: "Chọn Tập huấn hè 2027 (Đã hủy)",
    }),
  ).toBeNull();

  // 1. Already-started active schedule -> View enabled, Edit & Cancel disabled
  await user.click(
    await screen.findByRole("checkbox", {
      name: "Chọn Sinh hoạt học kỳ I — Khai giảng",
    }),
  );
  expect(viewBtn).toBeEnabled();
  expect(editBtn).toBeDisabled();
  expect(cancelBtn).toBeDisabled();

  // 2. Switch status filter to All ("Tất cả") to inspect cancelled schedule
  await user.click(statusFilter);
  await user.click(screen.getByRole("option", { name: "Tất cả trạng thái" }));
  await user.click(
    await screen.findByRole("checkbox", {
      name: "Chọn Tập huấn hè 2027 (Đã hủy)",
    }),
  );
  expect(viewBtn).toBeEnabled();
  expect(editBtn).toBeDisabled();
  expect(cancelBtn).toBeDisabled();

  // 3. Future eligible active schedule -> View, Edit, Cancel all enabled
  await user.click(
    screen.getByRole("checkbox", {
      name: "Chọn Tập huấn hè 2027 (Đã hủy)",
    }),
  );
  await user.click(
    screen.getByRole("checkbox", { name: "Chọn Giáo lý Mùa Chay 2027" }),
  );
  expect(viewBtn).toBeEnabled();
  expect(editBtn).toBeEnabled();
  expect(cancelBtn).toBeEnabled();

  // Open detail dialog
  await user.click(viewBtn);
  const detail = within(screen.getByRole("dialog"));
  expect(await detail.findByText("07:45 – 08:10")).toBeVisible();
  expect(detail.getByText("07/03/2027")).toBeVisible();
  expect(detail.getByText("28/03/2027")).toBeVisible();
  await user.click(detail.getByRole("button", { name: "Đóng" }));

  // Create dialog: live preview + conflict detection against 07/03/2027 08:00–10:00
  await user.click(within(toolbar).getByRole("button", { name: "Thêm mới" }));
  const editor = within(screen.getByRole("dialog"));
  await user.type(
    editor.getByRole("textbox", { name: "Tên lịch điểm danh" }),
    "Lịch trùng Mùa Chay",
  );
  fireEvent.change(editor.getByLabelText("Từ ngày"), {
    target: { value: "07/03/2027" },
  });
  fireEvent.change(editor.getByLabelText("Đến ngày"), {
    target: { value: "21/03/2027" },
  });
  expect(await editor.findByRole("status")).toHaveTextContent(
    /3 buổi.*07\/03\/2027.*21\/03\/2027/,
  );

  await user.click(editor.getByRole("button", { name: "Lưu" }));
  expect(
    await editor.findByText(/07\/03\/2027.*08:00–10:00/),
  ).toBeVisible();

  // Change hours to touching endpoint 10:00–11:30 -> succeeds
  const startTime = editor.getByRole("textbox", { name: "Giờ bắt đầu" });
  const endTime = editor.getByRole("textbox", { name: "Giờ kết thúc" });
  await user.clear(startTime);
  await user.type(startTime, "10:00");
  await user.clear(endTime);
  await user.type(endTime, "11:30");
  await user.click(editor.getByRole("button", { name: "Lưu" }));

  expect(await screen.findByText("6/6 Bản ghi")).toBeVisible();

  // Cancel the future schedule "Giáo lý Mùa Chay 2027"
  await user.click(cancelBtn);
  const confirm = within(screen.getByRole("alertdialog"));
  await user.click(confirm.getByRole("button", { name: "Hủy lịch" }));
  expect(editBtn).toBeDisabled();
  expect(cancelBtn).toBeDisabled();
});

it("keeps demo rows out of a failed API read and loads saved rows on retry", async () => {
  vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  const fixture = stubScheduleRequests();
  fixture.failNextRead();
  const { user } = renderWorkspace(<AttendanceSchedulesWorkspace />, { path: "/attendance-schedules" });
  const retry = await screen.findByRole("button", { name: /thử lại/i });
  expect(screen.queryByText("Giáo lý Mùa Chay 2027")).not.toBeInTheDocument();
  await user.click(retry);
  expect(await screen.findByText("Giáo lý Mùa Chay 2027")).toBeVisible();
});

it("projects active attendance schedule sessions into Dashboard LessonCalendar", async () => {
  const attendanceSchedulesService = createAttendanceSchedulesDemoService(
    undefined,
    () => new Date("2026-12-25T10:00:00+07:00"),
  );
  renderWorkspace(<DashboardWorkspace />, {
    path: "/",
    attendanceSchedulesService,
  });

  const calendar = await screen.findByRole("region", { name: "Lịch bài học" });
  expect(within(calendar).getByText("06/12/2026")).toBeVisible();
  expect(within(calendar).getByText("13/12/2026")).toBeVisible();
  expect(within(calendar).getByText("20/12/2026")).toBeVisible();
  expect(within(calendar).getByText("27/12/2026")).toBeVisible();
});

it("re-arms long cutoff timers and independently disables edit at first start and cancellation at final end", async () => {
  vi.useFakeTimers();
  try {
    const startNow = new Date("2026-12-25T10:00:00+07:00");
    vi.setSystemTime(startNow);
    stubScheduleRequests();

    renderWorkspace(<AttendanceSchedulesWorkspace />, {
      path: "/attendance-schedules",
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    const toolbar = screen.getByRole("toolbar", { name: "Thao tác danh sách" });
    const editBtn = within(toolbar).getByRole("button", { name: "Sửa" });
    const cancelBtn = within(toolbar).getByRole("button", { name: "Hủy lịch" });

    // "Giáo lý Mùa Chay 2027" starts 2027-03-07T08:00:00+07:00 (~72 days > 2^31 - 1 ms away)
    const cutoffMs = Date.parse("2027-03-07T08:00:00+07:00");
    const totalDelay = cutoffMs - startNow.getTime();
    expect(totalDelay).toBeGreaterThan(2_147_483_647);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Chọn Giáo lý Mùa Chay 2027" }),
    );
    expect(editBtn).toBeEnabled();
    expect(cancelBtn).toBeEnabled();

    // 1 ms before cutoff: still eligible
    await act(async () => {
      await vi.advanceTimersByTimeAsync(totalDelay - 1);
    });
    expect(editBtn).toBeEnabled();
    expect(cancelBtn).toBeEnabled();

    // The first occurrence still ends editing, while cancellation stays available.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(editBtn).toBeDisabled();
    expect(cancelBtn).toBeEnabled();

    const finalEnd = Date.parse("2027-03-28T10:00:00+07:00");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(finalEnd - cutoffMs - 1);
    });
    expect(cancelBtn).toBeEnabled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(cancelBtn).toBeDisabled();

    // Wall-clock jumps also update the independent cutoffs on visibility resume.
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Chọn Giáo lý Mùa Chay 2027" }),
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Chọn Sinh hoạt Mùa Phục Sinh 2027" }),
    );
    expect(editBtn).toBeEnabled();
    expect(cancelBtn).toBeEnabled();

    vi.setSystemTime(new Date("2027-04-04T14:00:00+07:00"));
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(editBtn).toBeDisabled();
    expect(cancelBtn).toBeEnabled();

    vi.setSystemTime(new Date("2027-04-25T16:00:00+07:00"));
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(cancelBtn).toBeDisabled();
  } finally {
    vi.useRealTimers();
  }
});

it.each([true, false])("refreshes schedule state after stale cancellation with create grant %s", async (canCreate) => {
  vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  const fixture = stubScheduleRequests();
  const { user } = renderWorkspace(<AttendanceSchedulesWorkspace />, {
    path: "/attendance-schedules",
    access: {
      isAdministrator: false,
      permissions: [
        { function: "LESSON_SCHEDULE", action: "VIEW" },
        { function: "LESSON_SCHEDULE", action: "UPDATE" },
        { function: "LESSON_SCHEDULE", action: "CANCEL" },
        ...(canCreate ? [{ function: "LESSON_SCHEDULE", action: "CREATE" } as const] : []),
      ],
    },
  });
  await user.click(await screen.findByRole("checkbox", { name: "Chọn Giáo lý Mùa Chay 2027" }));
  const toolbar = within(screen.getByRole("toolbar", { name: "Thao tác danh sách" }));
  const listReads = () => fixture.requests.filter(({ method, url }) =>
    method === "GET" && url.pathname === "/api/catalog/lesson-schedules").length;
  const oldReads = listReads();
  const cancel = toolbar.getByRole("button", { name: "Hủy lịch" });
  fixture.rejectNextCancellation();
  await user.click(cancel);
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Hủy lịch" }));

  expect(await screen.findByText(/lịch.*(đã kết thúc|đã hết)/i)).toBeVisible();
  await waitFor(() => expect(listReads()).toBeGreaterThan(oldReads));
  await waitFor(() => expect(cancel).toBeDisabled());
  expect(toolbar.getByRole("button", { name: "Sửa" })).toBeEnabled();
});

async function openRestrictedRegistration(permissions: PermissionPair[] = []) {
  const rendered = renderWorkspace(<AttendanceSchedulesWorkspace />, {
    path: "/attendance-schedules",
    access: {
      isAdministrator: false,
      permissions: [
        { function: "LESSON_SCHEDULE", action: "VIEW" },
        { function: "LESSON_SCHEDULE", action: "CREATE" },
        ...permissions,
      ],
    },
  });
  await screen.findByRole("table");
  const toolbar = within(screen.getByRole("toolbar", { name: "Thao tác danh sách" }));
  await rendered.user.click(toolbar.getByRole("button", { name: "Thêm mới" }));
  return { user: rendered.user, editor: within(await screen.findByRole("dialog")) };
}

function fillRegistration(editor: ReturnType<typeof within>) {
  fireEvent.change(editor.getByRole("textbox", { name: "Tên lịch điểm danh" }), {
    target: { value: "Đăng ký lần đầu" },
  });
  for (const label of ["Từ ngày", "Đến ngày"]) {
    fireEvent.change(editor.getByLabelText(label), { target: { value: "17/01/2027" } });
  }
}

it("a schedule creator without year or roster access can register against the current context", async () => {
  vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  const fixture = stubScheduleRequests();
  const academicYearId = "00000000-0000-4000-8000-000000000101";
  const { user, editor } = await openRestrictedRegistration();
  expect(editor.queryByRole("combobox", { name: /năm học/i })).toBeNull();
  await waitFor(() => expect(fixture.requests.some(({ method, url }) =>
    method === "GET" && url.pathname.endsWith("/registration-context"))).toBe(true));
  fillRegistration(editor);
  await user.click(editor.getByRole("button", { name: "Lưu" }));
  await waitFor(() => expect(fixture.requests.filter(({ method }) => method === "POST")).toHaveLength(1));
  const body = fixture.requests.find(({ method }) => method === "POST")?.body as Record<string, unknown>;
  expect(body).toHaveProperty("expectedCurrentAcademicYearId", academicYearId);
  expect(body.roster ?? null).toBeNull();
});

it("explains missing setup, offers a retry for failed lookup, and blocks writes while context is unavailable", async () => {
  vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  const fixture = stubScheduleRequests();
  fixture.setRegistrationYear(null);
  fixture.failNextRegistrationLookup();
  const { user, editor } = await openRestrictedRegistration();
  const retry = await editor.findByRole("button", { name: /thử lại/i });
  expect(editor.getByRole("button", { name: "Lưu" })).toBeDisabled();
  await user.click(retry);

  expect(await editor.findByText(/chưa có năm học hiện tại.*quản trị viên/i)).toBeVisible();
  expect(editor.getByRole("button", { name: "Lưu" })).toBeDisabled();
  expect(fixture.requests.filter(({ method }) => method === "POST")).toEqual([]);
});

it("preserves schedule fields and requires refreshed context and a new submit after a year change", async () => {
  vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  const previous = "00000000-0000-4000-8000-000000000101";
  const replacement = "00000000-0000-4000-8000-000000000102";
  const firstDivision = { id: "00000000-0000-4000-8000-000000000201", name: "Ngành năm trước" };
  const secondDivision = { id: "00000000-0000-4000-8000-000000000202", name: "Ngành năm mới" };
  const choiceReads: (string | null)[] = [];
  const fixture = stubScheduleRequests((url) => {
    if (url.pathname !== "/api/catalog/divisions") return undefined;
    const year = url.searchParams.get("academicYearId");
    choiceReads.push(year);
    return Response.json(year === previous ? [firstDivision] : year === replacement ? [secondDivision] : []);
  });
  const { user, editor } = await openRestrictedRegistration([
    { function: "CATECHIST", action: "VIEW" },
    { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
    { function: "DIVISION", action: "VIEW" },
  ]);
  const name = editor.getByRole("textbox", { name: "Tên lịch điểm danh" });
  const save = editor.getByRole("button", { name: "Lưu" });
  await waitFor(() => expect(fixture.requests.some(({ url }) => url.pathname.endsWith("/registration-context"))).toBe(true));
  fillRegistration(editor);
  const chooseDivisions = async () => {
    const mode = await editor.findByRole("combobox", { name: "Đối tượng điểm danh" });
    if (!mode.textContent?.includes("Theo ngành")) {
      await user.click(mode);
      await user.click(await screen.findByRole("option", { name: "Theo ngành" }));
    }
  };
  await chooseDivisions();
  await user.click(await editor.findByRole("checkbox", { name: firstDivision.name }));
  expect(choiceReads).toContain(previous);
  fixture.setRegistrationYear(replacement);
  await user.click(save);

  const refresh = await editor.findByRole("button", { name: /tải lại|làm mới/i });
  expect(save).toBeDisabled();
  expect(name).toHaveValue("Đăng ký lần đầu");
  await user.click(refresh);
  expect(name).toHaveValue("Đăng ký lần đầu");
  expect(editor.getByLabelText("Từ ngày")).toHaveValue("17/01/2027");
  await chooseDivisions();
  expect(await editor.findByRole("checkbox", { name: secondDivision.name })).not.toBeChecked();
  expect(editor.queryByRole("checkbox", { name: firstDivision.name })).toBeNull();
  expect(choiceReads).toContain(replacement);
  await user.click(editor.getByRole("checkbox", { name: secondDivision.name }));
  const writes = () => fixture.requests.filter(({ method }) => method === "POST");
  expect(writes()).toHaveLength(1);
  await user.click(save);
  await waitFor(() => expect(writes()).toHaveLength(2));
  expect(writes()[1].body).toMatchObject({
    expectedCurrentAcademicYearId: replacement,
    roster: { academicYearId: replacement, mode: "divisions", ids: [secondDivision.id] },
  });
});

