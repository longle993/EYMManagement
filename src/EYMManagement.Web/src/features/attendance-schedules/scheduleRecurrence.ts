import { formatDisplayDate } from "@/lib/date-only";
import {
  scheduleWeekdayLabels,
  type AttendanceSchedule,
  type AttendanceScheduleSession,
  type ScheduleWeekday,
} from "./attendanceScheduleTypes";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(time: string): number | null {
  const match = TIME_PATTERN.exec(time.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

const MINUTES_PER_DAY = 1440n;

function formatClockMinutes(startMinutes: number, deltaMinutes: number): string {
  const safeDelta = Number.isFinite(deltaMinutes) ? Math.trunc(deltaMinutes) : 0;
  const total = BigInt(startMinutes) + BigInt(safeDelta);
  let dayOffset = total / MINUTES_PER_DAY;
  let normalized = total % MINUTES_PER_DAY;
  if (normalized < 0n) {
    normalized += MINUTES_PER_DAY;
    dayOffset -= 1n;
  }
  const normalizedNum = Number(normalized);
  const hh = String(Math.floor(normalizedNum / 60)).padStart(2, "0");
  const mm = String(normalizedNum % 60).padStart(2, "0");
  if (dayOffset === -1n) return `${hh}:${mm} (hôm trước)`;
  if (dayOffset === 1n) return `${hh}:${mm} (hôm sau)`;
  if (dayOffset < -1n) {
    return `${hh}:${mm} (${(-dayOffset).toString()} ngày trước)`;
  }
  if (dayOffset > 1n) return `${hh}:${mm} (+${dayOffset.toString()} ngày)`;
  return `${hh}:${mm}`;
}

export function formatAttendanceWindow(
  startTime: string,
  earlyMinutes: number,
  lateMinutes: number,
): { earlyFrom: string; lateUntil: string } {
  const start = parseTimeToMinutes(startTime) ?? 0;
  return {
    earlyFrom: formatClockMinutes(start, -earlyMinutes),
    lateUntil: formatClockMinutes(start, lateMinutes),
  };
}

export function normalizeWeekdays(
  weekdays: readonly ScheduleWeekday[],
): ScheduleWeekday[] {
  return [...new Set(weekdays)].sort((a, b) => a - b);
}

export function formatWeekdays(weekdays: readonly ScheduleWeekday[]): string {
  return normalizeWeekdays(weekdays)
    .map((day) => scheduleWeekdayLabels[day])
    .join(", ");
}

function parseIsoParts(iso: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function formatUtcIso(ms: number): string {
  const date = new Date(ms);
  return [
    String(date.getUTCFullYear()).padStart(4, "0"),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function getIsoWeekdayFromUtcMs(ms: number): ScheduleWeekday {
  const day = new Date(ms).getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  return (day === 0 ? 7 : day) as ScheduleWeekday;
}

/**
 * Expands calendar dates inclusively from startDate to endDate matching selected ISO weekdays.
 * Pure UTC calendar arithmetic: completely independent of browser timezone or DST.
 */
export function generateScheduleSessions(input: {
  startDate: string;
  endDate: string;
  weekdays: readonly ScheduleWeekday[];
  startTime: string;
  endTime: string;
}): AttendanceScheduleSession[] {
  const startParts = parseIsoParts(input.startDate);
  const endParts = parseIsoParts(input.endDate);
  if (!startParts || !endParts || input.endDate < input.startDate) return [];
  const weekdaySet = new Set(input.weekdays);
  if (weekdaySet.size === 0) return [];

  const sessions: AttendanceScheduleSession[] = [];
  const startMs = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);
  const endMs = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
  const dayMs = 24 * 60 * 60 * 1000;

  for (let current = startMs; current <= endMs; current += dayMs) {
    if (weekdaySet.has(getIsoWeekdayFromUtcMs(current))) {
      sessions.push({
        date: formatUtcIso(current),
        startTime: input.startTime,
        endTime: input.endTime,
      });
    }
  }
  return sessions;
}

/**
 * Interprets (date, HH:mm) in Vietnam local time (UTC+07:00) and returns UTC epoch ms.
 */
export function getVietnamStartInstantMs(date: string, time: string): number {
  return Date.parse(`${date}T${time}:00+07:00`);
}

/**
 * True iff `now` is strictly before the session's start instant in Vietnam UTC+07:00.
 * At the exact start minute (now === startInstant), returns false (locked).
 */
export function isStrictlyBeforeStart(
  session: Pick<AttendanceScheduleSession, "date" | "startTime">,
  now: Date,
): boolean {
  const startMs = getVietnamStartInstantMs(session.date, session.startTime);
  return Number.isFinite(startMs) && now.getTime() < startMs;
}

export function isScheduleModifiable(
  schedule: Pick<AttendanceSchedule, "status" | "sessions">,
  now: Date,
): boolean {
  if (schedule.status !== "Active") return false;
  const firstSession = schedule.sessions[0];
  if (!firstSession) return false;
  return isStrictlyBeforeStart(firstSession, now);
}

export interface SessionConflict {
  date: string;
  startTime: string;
  endTime: string;
  scheduleName: string;
}

/**
 * Strict half-open interval overlap on actual session hours:
 * startA < endB && startB < endA. Touching endpoints do NOT conflict.
 * Ignores cancelled schedules and the schedule matching `ignoreScheduleId`.
 */
export function findSessionConflict(
  candidateSessions: readonly AttendanceScheduleSession[],
  existingSchedules: readonly AttendanceSchedule[],
  ignoreScheduleId?: string,
): SessionConflict | null {
  const existingByDate = new Map<
    string,
    { start: number; end: number; session: AttendanceScheduleSession; name: string }[]
  >();

  for (const schedule of existingSchedules) {
    if (schedule.status !== "Active" || schedule.id === ignoreScheduleId)
      continue;
    for (const session of schedule.sessions) {
      const start = parseTimeToMinutes(session.startTime);
      const end = parseTimeToMinutes(session.endTime);
      if (start === null || end === null) continue;
      const list = existingByDate.get(session.date) ?? [];
      list.push({ start, end, session, name: schedule.name });
      existingByDate.set(session.date, list);
    }
  }

  for (const candidate of candidateSessions) {
    const others = existingByDate.get(candidate.date);
    if (!others) continue;
    const candStart = parseTimeToMinutes(candidate.startTime);
    const candEnd = parseTimeToMinutes(candidate.endTime);
    if (candStart === null || candEnd === null) continue;
    for (const other of others) {
      if (candStart < other.end && other.start < candEnd) {
        return {
          date: other.session.date,
          startTime: other.session.startTime,
          endTime: other.session.endTime,
          scheduleName: other.name,
        };
      }
    }
  }

  return null;
}

export function formatConflictMessage(conflict: SessionConflict): string {
  return `Trùng lịch điểm danh với "${conflict.scheduleName}" vào ngày ${formatDisplayDate(conflict.date)} (${conflict.startTime}–${conflict.endTime}).`;
}
