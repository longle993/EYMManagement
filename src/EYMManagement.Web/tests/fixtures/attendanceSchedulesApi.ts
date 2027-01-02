import { createAttendanceSchedulesDemoService } from "@/features/attendance-schedules/attendanceSchedulesDemoService";
import { seedAttendanceSchedules } from "@/data/mocks/seedAttendanceSchedules";
import { findSessionConflict, generateScheduleSessions } from "@/features/attendance-schedules/scheduleRecurrence";
import type {
  AttendanceSchedule, AttendanceScheduleDraft, AttendanceScheduleListQuery, AttendanceScheduleSession, ScheduleWeekday,
} from "@/features/attendance-schedules/attendanceScheduleTypes";

const routePath = "/api/catalog/lesson-schedules";
const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const validId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const apiTime = (value: string) => value.length === 5 ? `${value}:00` : value;

function occurrence(item: AttendanceScheduleSession) {
  return { date: item.date, startTime: apiTime(item.startTime), endTime: apiTime(item.endTime) };
}

function problem(status: number, code: string, conflict?: AttendanceScheduleSession) {
  return { status, body: { status, code, traceId: "schedule-fixture", title: code, ...(conflict ? { conflict: occurrence(conflict) } : {}) } };
}

type WireDraft = Pick<AttendanceScheduleDraft, "name" | "note" | "startDate" | "endDate" | "startTime" | "endTime"> & {
  weekdays: string[];
  expectedCurrentAcademicYearId?: string;
  earlyAttendanceMinutes?: number;
  lateAttendanceMinutes?: number;
  earlyAttendanceMinutesText?: string;
  lateAttendanceMinutesText?: string;
};

export function createAttendanceSchedulesApi(now: () => Date) {
  const fakeScheduleCatalog = createAttendanceSchedulesDemoService(
    seedAttendanceSchedules.map((seed, index) => ({ ...seed, id: validId(index + 1) })),
    now,
  );
  const external = new Map<string, string>();
  let nextId = seedAttendanceSchedules.length + 1;
  const idFor = (s: AttendanceSchedule) => {
    const known = external.get(s.id);
    if (known) return known;
    const id = s.id.startsWith("00000000-") ? s.id : validId(nextId++);
    external.set(s.id, id);
    return id;
  };
  const blockedCancellations = new Set<string>();
  const represent = (s: AttendanceSchedule, detail = false) => {
    const first = s.sessions[0];
    const last = s.sessions.at(-1);
    const cancellationDeadline = s.status === "Active" && last && !blockedCancellations.has(s.name)
      ? `${last.date}T${apiTime(last.endTime)}+07:00`
      : null;
    return {
      id: idFor(s), name: s.name, note: s.note, startDate: s.startDate, endDate: s.endDate,
      weekdays: s.weekdays.map((day) => weekdays[day - 1]),
      startTime: apiTime(s.startTime), endTime: apiTime(s.endTime), status: s.status.toLowerCase(),
      earlyAttendanceMinutes: s.earlyMinutes, lateAttendanceMinutes: s.lateMinutes,
      earlyAttendanceMinutesText: String(s.earlyMinutes), lateAttendanceMinutesText: String(s.lateMinutes),
      sessionCount: s.sessions.length, firstLesson: first ? occurrence(first) : null,
      cancellationDeadline,
      ...(detail ? { lessons: s.sessions.map(occurrence) } : {}),
    };
  };
  let readFailure = false;
  let registrationFailure = false;
  let registrationYear: string | null = validId(101);
  let staleCancellation = false;
  const requests: { method: string; url: URL; body?: unknown }[] = [];
  return {
    requests,
    failNextRead() { readFailure = true; },
    failNextRegistrationLookup() { registrationFailure = true; },
    setRegistrationYear(id: string | null) { registrationYear = id; },
    blockCancellation(name: string) { blockedCancellations.add(name); },
    rejectNextCancellation() { staleCancellation = true; },
    async handle(method: string, url: URL, payload?: unknown) {
      requests.push({ method, url, body: payload });
      const [, id, action] = url.pathname.slice(routePath.length).split("/");
      if (method === "GET" && id === "registration-context") {
        if (registrationFailure) {
          registrationFailure = false;
          return problem(503, "storage_busy");
        }
        return registrationYear
          ? { status: 200, body: { academicYearId: registrationYear } }
          : problem(404, "current_academic_year_not_selected");
      }
      if (method === "GET") {
        if (readFailure) {
          readFailure = false;
          return problem(503, "storage_busy");
        }
        if (id) {
          const row = fakeScheduleCatalog.snapshot().find((s) => idFor(s) === id);
          return row ? { status: 200, body: represent(row, true) } : problem(404, "resource_not_found");
        }
        const status = url.searchParams.get("status");
        const data = await fakeScheduleCatalog.list({
          q: url.searchParams.get("q") ?? "",
          page: Number(url.searchParams.get("page") ?? 1),
          pageSize: Number(url.searchParams.get("pageSize") ?? 25) as AttendanceScheduleListQuery["pageSize"],
          sort: (url.searchParams.get("sort") ?? "start-date-asc") as AttendanceScheduleListQuery["sort"],
          status: status === "active" ? "Active" : status === "cancelled" ? "Cancelled" : null,
        }, new AbortController().signal);
        return { status: 200, body: { ...data, items: data.items.map((s) => represent(s)) } };
      }
      const record = id && fakeScheduleCatalog.snapshot().find((s) => idFor(s) === id);
      if (id && !record) return problem(404, "resource_not_found");
      if (record && action === "cancel") {
        if (staleCancellation) {
          staleCancellation = false;
          blockedCancellations.add(record.name);
          return problem(409, "lesson_schedule_ended");
        }
        await fakeScheduleCatalog.cancel(record.id);
        return { status: 204, body: undefined };
      }
      const input = payload as WireDraft;
      if (!id && input.expectedCurrentAcademicYearId && input.expectedCurrentAcademicYearId !== registrationYear) {
        return problem(409, "current_academic_year_changed");
      }
      const draft = {
        name: input.name, note: input.note ?? "", startDate: input.startDate, endDate: input.endDate,
        startTime: input.startTime.slice(0, 5), endTime: input.endTime.slice(0, 5),
        weekdays: input.weekdays.map((day) => (weekdays.indexOf(day) + 1) as ScheduleWeekday),
        earlyMinutes: Number(input.earlyAttendanceMinutesText ?? input.earlyAttendanceMinutes ?? 0),
        lateMinutes: Number(input.lateAttendanceMinutesText ?? input.lateAttendanceMinutes ?? 0),
      };
      const conflict = findSessionConflict(
        generateScheduleSessions(draft), fakeScheduleCatalog.snapshot(), record ? record.id : undefined,
      );
      if (conflict) return problem(409, "lesson_schedule_overlap", conflict);
      const saved = record
        ? await fakeScheduleCatalog.update(record.id, draft)
        : await fakeScheduleCatalog.create(draft);
      return { status: record ? 200 : 201, body: represent(saved, true) };
    },
  };
}

export function matchesAttendanceScheduleApi(url: URL) {
  return url.pathname === routePath || url.pathname.startsWith(`${routePath}/`);
}
