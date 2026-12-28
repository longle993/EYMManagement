// @vitest-environment jsdom
import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DashboardWorkspace } from "@/features/dashboard";
import { ChildrenWorkspace, childSummaryKey } from "@/features/children";
import { createAttendanceSchedulesDemoService } from "@/features/attendance-schedules/attendanceSchedulesDemoService";
import { createCatechistsDemoService } from "@/features/catechists/catechistsDemoService";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import type { ChildrenLiveService } from "@/features/children/childrenTypes";
import { createClassroomsDemoService } from "@/features/classrooms/classroomsDemoService";
import { createDivisionsDemoService } from "@/features/divisions/divisionsDemoService";
import { childDraft, labels } from "../fixtures/children";
import { renderWorkspace } from "../fixtures/render";

it("projects fictional child mutations from the demo service with demo labeling and isolates live workspace mutations (AC-15, AC-18, cutover AC-14)", async () => {
  const demoService = createChildrenDemoService();
  const liveCreate = vi.fn().mockResolvedValue({
    id: "live-child-1",
    saintName: "Giuse",
    surnameAndMiddleName: "Lê Văn",
    givenName: "Thực",
    fullName: "Lê Văn Thực",
    dateOfBirth: "2014-05-10",
    parentPhone: "0901234567",
  });
  const liveService: ChildrenLiveService = {
    list: vi.fn().mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 25,
      totalCount: 0,
    }),
    create: liveCreate,
    update: vi.fn(),
    deleteSelected: vi.fn(),
    listImportTemplates: vi.fn().mockResolvedValue([]),
    downloadBlankTemplate: vi.fn(),
    previewImport: vi.fn(),
    confirmImport: vi.fn(),
    exportWorkbook: vi.fn(),
  };

  const { user, queryClient } = renderWorkspace(
    <>
      <DashboardWorkspace />
      <ChildrenWorkspace service={liveService} />
    </>,
    { service: demoService },
  );

  // Dashboard clearly labels retained demo data.
  expect(await screen.findByText("Dữ liệu mẫu")).toBeVisible();

  const count = await screen.findByRole("region", { name: "Thiếu nhi" });
  expect(within(count).getByText("100", { exact: true })).toBeVisible();

  // Live workspace creation must remain isolated from Dashboard's demo records.
  await user.click(await screen.findByRole("button", { name: labels.create }));
  const dialog = within(screen.getByRole("dialog"));
  await user.type(
    dialog.getByRole("textbox", { name: "Họ và tên đệm" }),
    "Lê Văn",
  );
  await user.type(dialog.getByRole("textbox", { name: "Tên" }), "Thực");
  fireEvent.change(dialog.getByLabelText(labels.birthDate), {
    target: { value: "10/05/2014" },
  });
  await user.click(dialog.getByRole("button", { name: labels.save }));
  expect(liveCreate).toHaveBeenCalledTimes(1);
  expect(demoService.snapshot()).toHaveLength(100);
  expect(within(count).getByText("100", { exact: true })).toBeVisible();

  // Fictional demo mutation projects into Dashboard count and recent list without another repository.
  await act(async () => {
    await demoService.create(childDraft);
    await queryClient.invalidateQueries({ queryKey: childSummaryKey });
  });
  expect(await within(count).findByText("101", { exact: true })).toBeVisible();
  const recent = screen.getByRole("region", { name: "Thiếu nhi mới" });
  expect(await within(recent).findByText(childDraft.name)).toBeVisible();
});

it("does not attribute an orphan child to a replacement division with the same label in Dashboard counts (TC-02)", async () => {
  const divisionsService = createDivisionsDemoService(
    [
      { id: "div-au-nhi", name: "Ấu nhi" },
      { id: "div-chien-con", name: "Chiên con" },
    ],
    () => 0,
  );
  const service = createChildrenDemoService(
    [
      { ...childDraft, id: "c-1", name: "Em Ấu nhi", division: "Ấu nhi" },
      {
        ...childDraft,
        id: "c-orphan",
        name: "Em Chiên con cũ",
        division: "Chiên con",
      },
    ],
    () => divisionsService.snapshot(),
  );

  // Delete empty division "div-chien-con" and recreate "Chiên con" with a new ID
  await divisionsService.remove("div-chien-con");
  await divisionsService.create({ name: "Chiên con" });

  renderWorkspace(<DashboardWorkspace />, {
    service,
    divisionsService,
  });

  const divisionWidget = await screen.findByRole("region", {
    name: "Thiếu nhi theo ngành",
  });
  const table = within(divisionWidget).getByRole("table", {
    name: "Số thiếu nhi theo ngành",
  });
  const headers = within(table).getAllByRole("columnheader");
  const cells = within(table).getAllByRole("cell");
  const chienConIdx = headers.findIndex(
    (header) => header.textContent?.trim() === "Chiên con",
  );
  expect(chienConIdx).toBeGreaterThanOrEqual(0);
  expect(cells[chienConIdx]).toHaveTextContent("0");
});

it("starts zero summary queries for unauthorized widgets and filters recent activity by source (AC-07)", async () => {
  const childrenService = createChildrenDemoService();
  const catechistsService = createCatechistsDemoService();
  const classroomsService = createClassroomsDemoService();
  const divisionsService = createDivisionsDemoService();
  const schedulesService = createAttendanceSchedulesDemoService();

  const childSpy = vi.spyOn(childrenService, "snapshot");
  const catechistSpy = vi.spyOn(catechistsService, "snapshot");
  const classroomSpy = vi.spyOn(classroomsService, "snapshot");
  const divisionSpy = vi.spyOn(divisionsService, "snapshot");
  const scheduleSpy = vi.spyOn(schedulesService, "snapshot");

  renderWorkspace(<DashboardWorkspace />, {
    service: childrenService,
    catechistsService,
    classroomsService,
    divisionsService,
    attendanceSchedulesService: schedulesService,
    access: {
      username: "class.viewer",
      isAdministrator: false,
      permissions: [{ function: "CLASS", action: "VIEW" }],
    },
    path: "/",
  });

  // Permitted CLASS:VIEW metric renders and queries only classrooms.
  expect(
    await screen.findByRole("region", { name: "Lớp học" }),
  ).toBeVisible();
  expect(classroomSpy).toHaveBeenCalled();

  // Unauthorized projections start ZERO queries before mount and never render.
  expect(childSpy).not.toHaveBeenCalled();
  expect(catechistSpy).not.toHaveBeenCalled();
  expect(divisionSpy).not.toHaveBeenCalled();
  expect(scheduleSpy).not.toHaveBeenCalled();

  expect(screen.queryByRole("region", { name: "Thiếu nhi" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Giáo lý viên" })).toBeNull();
  expect(
    screen.queryByRole("region", { name: "Thiếu nhi theo ngành" }),
  ).toBeNull();
  expect(screen.queryByRole("region", { name: "Lịch bài học" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Thiếu nhi mới" })).toBeNull();

  // Mixed recent activity filters by source: CLASS item visible, LESSON_SCHEDULE items hidden.
  const activity = await screen.findByRole("region", {
    name: "Hoạt động gần đây",
  });
  expect(
    within(activity).getByText(/Đã bổ sung danh sách lớp Thiếu nhi 1/i),
  ).toBeVisible();
  expect(
    within(activity).queryByText(/Đã cập nhật lịch sinh hoạt cuối tháng/i),
  ).toBeNull();
  expect(
    within(activity).queryByText(/Đã chuẩn bị nội dung giáo lý tuần này/i),
  ).toBeNull();
});

it("renders a safe neutral home with sign-out and zero summary queries for a zero-role account (AC-01, AC-07)", async () => {
  const childrenService = createChildrenDemoService();
  const classroomsService = createClassroomsDemoService();
  const childSpy = vi.spyOn(childrenService, "snapshot");
  const classroomSpy = vi.spyOn(classroomsService, "snapshot");

  renderWorkspace(<DashboardWorkspace />, {
    service: childrenService,
    classroomsService,
    access: {
      username: "zero.role",
      isAdministrator: false,
      permissions: [],
    },
    path: "/",
  });

  expect(
    await screen.findByRole("heading", { name: /^Tổng quan$/ }),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: /^Đăng xuất$/ }),
  ).toBeVisible();
  expect(childSpy).not.toHaveBeenCalled();
  expect(classroomSpy).not.toHaveBeenCalled();
  expect(screen.queryByRole("region", { name: "Hoạt động gần đây" })).toBeNull();
});
