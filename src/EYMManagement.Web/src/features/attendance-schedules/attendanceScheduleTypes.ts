import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";

export const attendanceSchedulePageSizes = standardPageSizes;
export type AttendanceSchedulePageSize = StandardPageSize;

export const attendanceScheduleStatuses = ["Active", "Cancelled"] as const;
export type AttendanceScheduleStatus =
  (typeof attendanceScheduleStatuses)[number];

export const attendanceScheduleStatusLabels: Readonly<
  Record<AttendanceScheduleStatus, string>
> = {
  Active: "Đang áp dụng",
  Cancelled: "Đã hủy",
};

/** ISO weekday: 1 = T2 ... 7 = CN */
export const scheduleWeekdays = [1, 2, 3, 4, 5, 6, 7] as const;
export type ScheduleWeekday = (typeof scheduleWeekdays)[number];

export const scheduleWeekdayLabels: Readonly<Record<ScheduleWeekday, string>> =
  {
    1: "T2",
    2: "T3",
    3: "T4",
    4: "T5",
    5: "T6",
    6: "T7",
    7: "CN",
  };

export const attendanceScheduleSorts = [
  "name-asc",
  "name-desc",
  "start-date-asc",
  "start-date-desc",
  "status-asc",
  "status-desc",
] as const;

export const attendanceScheduleSortColumns = {
  name: "name",
  "start-date": "startDate",
  status: "status",
} as const;

export const attendanceScheduleSortKeys = Object.keys(
  attendanceScheduleSortColumns,
) as (keyof typeof attendanceScheduleSortColumns)[];

export type AttendanceScheduleSort = (typeof attendanceScheduleSorts)[number];

export function attendanceScheduleSortKey(sort: AttendanceScheduleSort) {
  return (
    attendanceScheduleSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "start-date"
  );
}

export type AttendanceScheduleId = string;

export interface AttendanceScheduleSession {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface AttendanceScheduleDraft {
  name: string;
  note: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  weekdays: ScheduleWeekday[];
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  earlyMinutes: number;
  lateMinutes: number;
}

export interface AttendanceSchedule extends AttendanceScheduleDraft {
  id: AttendanceScheduleId;
  status: AttendanceScheduleStatus;
  sessions: readonly AttendanceScheduleSession[];
}

export interface AttendanceScheduleListQuery {
  readonly q: string;
  readonly status: AttendanceScheduleStatus | null;
  readonly sort: AttendanceScheduleSort;
  readonly page: number;
  readonly pageSize: AttendanceSchedulePageSize;
}

export interface AttendanceSchedulePage {
  items: AttendanceSchedule[];
  page: number;
  pageSize: AttendanceSchedulePageSize;
  totalCount: number;
}

export interface AttendanceScheduleLiveSummary {
  id: AttendanceScheduleId;
  name: string;
  note: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  weekdays: ScheduleWeekday[];
  startTime: string; // HH:mm:ss or HH:mm:ss.fffffff
  endTime: string; // HH:mm:ss or HH:mm:ss.fffffff
  earlyMinutesText: string; // canonical decimal Int64 string
  lateMinutesText: string; // canonical decimal Int64 string
  status: AttendanceScheduleStatus;
  sessionCount: number;
  firstLesson: AttendanceScheduleSession | null;
}

export interface AttendanceScheduleLiveDetail
  extends AttendanceScheduleLiveSummary {
  lessons: readonly AttendanceScheduleSession[];
}

export interface AttendanceScheduleLiveDraft {
  name: string;
  note: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  weekdays: ScheduleWeekday[];
  startTime: string; // HH:mm:ss or HH:mm:ss.fffffff
  endTime: string; // HH:mm:ss or HH:mm:ss.fffffff
  earlyMinutesText: string; // canonical decimal Int64 string
  lateMinutesText: string; // canonical decimal Int64 string
}

export type LessonOccurrenceHours = Pick<
  AttendanceScheduleSession,
  "startTime" | "endTime"
>;

export interface AttendanceScheduleLivePage {
  items: AttendanceScheduleLiveSummary[];
  page: number;
  pageSize: AttendanceSchedulePageSize;
  totalCount: number;
}

export class AttendanceScheduleRuleError extends Error {
  readonly field?: keyof AttendanceScheduleDraft;
  constructor(message: string, field?: keyof AttendanceScheduleDraft) {
    super(message);
    this.name = "AttendanceScheduleRuleError";
    this.field = field;
  }
}

export interface AttendanceSchedulesLiveService {
  list(
    query: AttendanceScheduleListQuery,
    signal?: AbortSignal,
  ): Promise<AttendanceScheduleLivePage>;
  get(
    id: AttendanceScheduleId,
    signal?: AbortSignal,
  ): Promise<AttendanceScheduleLiveDetail>;
  create(
    input: AttendanceScheduleLiveDraft,
  ): Promise<AttendanceScheduleLiveDetail>;
  update(
    id: AttendanceScheduleId,
    input: AttendanceScheduleLiveDraft,
    recurrenceChanged: boolean,
  ): Promise<AttendanceScheduleLiveDetail>;
  updateOccurrence(
    id: AttendanceScheduleId,
    lesson: AttendanceScheduleSession,
    hours: LessonOccurrenceHours,
  ): Promise<AttendanceScheduleLiveDetail>;
  cancel(id: AttendanceScheduleId): Promise<void>;
  canModify(
    schedule: Pick<AttendanceScheduleLiveSummary, "status" | "firstLesson">,
    at?: Date,
  ): boolean;
  now(): Date;
}

export interface AttendanceSchedulesDemoService {
  list(
    query: AttendanceScheduleListQuery,
    signal: AbortSignal,
  ): Promise<AttendanceSchedulePage>;
  create(input: AttendanceScheduleDraft): Promise<AttendanceSchedule>;
  update(
    id: AttendanceScheduleId,
    input: AttendanceScheduleDraft,
  ): Promise<AttendanceSchedule>;
  cancel(id: AttendanceScheduleId): Promise<AttendanceSchedule>;
  canModify(schedule: AttendanceSchedule, at?: Date): boolean;
  now(): Date;
  snapshot(): readonly AttendanceSchedule[];
}
