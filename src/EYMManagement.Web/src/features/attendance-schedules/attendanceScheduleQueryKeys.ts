import type { AttendanceScheduleListQuery } from "./attendanceScheduleTypes";

export const attendanceScheduleRegistrationContextKey = [
  "attendance-schedules",
  "registration-context",
] as const;

export const attendanceScheduleListKey = [
  "attendance-schedules",
  "list",
] as const;
export const attendanceScheduleSummaryKey = [
  "attendance-schedules",
  "summary",
] as const;

export function attendanceSchedulesListKey(
  query: AttendanceScheduleListQuery,
) {
  return [...attendanceScheduleListKey, query] as const;
}
