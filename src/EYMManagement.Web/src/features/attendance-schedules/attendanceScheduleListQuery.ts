import { z } from "zod";
import {
  attendanceSchedulePageSizes,
  attendanceScheduleSorts,
  attendanceScheduleStatuses,
  type AttendanceScheduleListQuery,
} from "./attendanceScheduleTypes";

export const defaultAttendanceScheduleListQuery: AttendanceScheduleListQuery = {
  q: "",
  status: null,
  sort: "start-date-desc",
  page: 1,
  pageSize: 25,
};

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(attendanceScheduleStatuses).nullable().catch(null),
  sort: z.enum(attendanceScheduleSorts).catch("start-date-desc"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(
      z.union(attendanceSchedulePageSizes.map((size) => z.literal(size))),
    )
    .catch(25),
});

export function parseAttendanceScheduleListQuery(
  params: URLSearchParams,
): AttendanceScheduleListQuery {
  return schema.parse(Object.fromEntries(params));
}

export function serializeAttendanceScheduleListQuery(
  query: AttendanceScheduleListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(
    defaultAttendanceScheduleListQuery,
  ) as (keyof AttendanceScheduleListQuery)[]) {
    const value = query[key];
    if (value !== null && value !== defaultAttendanceScheduleListQuery[key])
      params.set(key, String(value));
  }
  return params;
}
