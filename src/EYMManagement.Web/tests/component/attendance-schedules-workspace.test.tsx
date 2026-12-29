// @vitest-environment jsdom
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  AttendanceSchedulesWorkspace,
  createAttendanceSchedulesDemoService,
} from "@/features/attendance-schedules";
import { DashboardWorkspace } from "@/features/dashboard";
import { renderWorkspace } from "../fixtures/render";
import { createAttendanceSchedulesApi, matchesAttendanceScheduleApi } from "../fixtures/attendanceSchedulesApi";

function stubScheduleRequests() {
  const fixture = createAttendanceSchedulesApi(() => new Date());
  const original = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
    if (!matchesAttendanceScheduleApi(url)) return original(input, init);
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
  expect(within(breadcrumb).getByText("Giảng dạy")).toBeVisible();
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

  // 1. Already-started active schedule -> View enabled, Edit & Cancel disabled
  await user.click(
    await screen.findByRole("checkbox", {
      name: "Chọn Sinh hoạt học kỳ I — Khai giảng",
    }),
  );
  expect(viewBtn).toBeEnabled();
  expect(editBtn).toBeDisabled();
  expect(cancelBtn).toBeDisabled();

  // 2. Cancelled schedule -> View enabled, Edit & Cancel disabled
  await user.click(
    screen.getByRole("checkbox", {
      name: "Chọn Sinh hoạt học kỳ I — Khai giảng",
    }),
  );
  await user.click(
    screen.getByRole("checkbox", {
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

it("re-arms long cutoff timers (> 2^31-1 ms) and locks actions at exact cutoff (AC-07)", async () => {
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

    // Exact cutoff: actions disable automatically without changing selection
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(editBtn).toBeDisabled();
    expect(cancelBtn).toBeDisabled();

    // Wall-clock jump / visibility resume disables actions even without waiting for a timer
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
    expect(cancelBtn).toBeDisabled();
  } finally {
    vi.useRealTimers();
  }
});
