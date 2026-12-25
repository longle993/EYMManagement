import type { AttendanceSchedule } from "@/features/attendance-schedules/attendanceScheduleTypes";
import { generateScheduleSessions } from "@/features/attendance-schedules/scheduleRecurrence";

function makeSeed(
  input: Omit<AttendanceSchedule, "sessions">,
): AttendanceSchedule {
  return {
    ...input,
    sessions: generateScheduleSessions({
      startDate: input.startDate,
      endDate: input.endDate,
      weekdays: input.weekdays,
      startTime: input.startTime,
      endTime: input.endTime,
    }),
  };
}

export const seedAttendanceSchedules: readonly AttendanceSchedule[] = [
  // Already-started active schedule (locked from edit/cancel)
  makeSeed({
    id: "sch-2026-fall",
    name: "Sinh hoạt học kỳ I — Khai giảng",
    note: "Lịch điểm danh đầu năm học 2026–2027.",
    startDate: "2026-09-06",
    endDate: "2026-10-25",
    weekdays: [7],
    startTime: "07:30",
    endTime: "09:30",
    earlyMinutes: 15,
    lateMinutes: 10,
    status: "Active",
  }),
  // December 2026 – January 2027 Sunday schedule preserving Dashboard dates:
  // 06/12/2026, 13/12/2026, 20/12/2026, 27/12/2026, 03/01/2027
  makeSeed({
    id: "sch-2026-advent",
    name: "Giáo lý Mùa Vọng & Đầu năm",
    note: "Sinh hoạt Chúa Nhật tháng 12/2026 và đầu năm 2027.",
    startDate: "2026-12-06",
    endDate: "2027-01-03",
    weekdays: [7],
    startTime: "08:00",
    endTime: "10:00",
    earlyMinutes: 15,
    lateMinutes: 15,
    status: "Active",
  }),
  // Future eligible active schedules in 2027 (ready for edit, cancel, conflict checks)
  makeSeed({
    id: "sch-2027-lent",
    name: "Giáo lý Mùa Chay 2027",
    note: "Điểm danh Chúa Nhật sáng tại nhà giáo lý.",
    startDate: "2027-03-07",
    endDate: "2027-03-28",
    weekdays: [7],
    startTime: "08:00",
    endTime: "10:00",
    earlyMinutes: 15,
    lateMinutes: 10,
    status: "Active",
  }),
  makeSeed({
    id: "sch-2027-easter",
    name: "Sinh hoạt Mùa Phục Sinh 2027",
    note: "Lịch sinh hoạt chiều Chúa Nhật cho các ngành lớn.",
    startDate: "2027-04-04",
    endDate: "2027-04-25",
    weekdays: [7],
    startTime: "14:00",
    endTime: "16:00",
    earlyMinutes: 20,
    lateMinutes: 15,
    status: "Active",
  }),
  // Cancelled schedule (read-only detail view, slots free)
  makeSeed({
    id: "sch-2027-cancelled",
    name: "Tập huấn hè 2027 (Đã hủy)",
    note: "Chuyển sang lịch tập huấn tháng 6.",
    startDate: "2027-05-02",
    endDate: "2027-05-23",
    weekdays: [7],
    startTime: "08:00",
    endTime: "10:00",
    earlyMinutes: 15,
    lateMinutes: 10,
    status: "Cancelled",
  }),
];
