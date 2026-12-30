import { z } from "zod";
import type { WebAccessSession } from "@/features/access";
import { formatDisplayDate } from "@/lib/date-only";
import {
  getApiCatalogLessonSchedules,
  getApiCatalogLessonSchedulesById,
  postApiCatalogLessonSchedules,
  postApiCatalogLessonSchedulesByIdCancel,
  putApiCatalogLessonSchedulesById,
  putApiCatalogLessonSchedulesByIdLessonsByLessonDate,
} from "@/services/generated/lesson-schedules/lesson-schedules";
import type { LessonScheduleBody } from "@/services/generated/models";
import { HttpError } from "@/services/http";
import {
  formatTimeMinutes,
  lessonEditCutoff,
  normalizeApiTime,
  parseTimeToTicks,
  parseVietnamInstantMs,
} from "./attendanceScheduleSchema";
import {
  AttendanceScheduleRuleError,
  type AttendanceScheduleId,
  type AttendanceScheduleListQuery,
  type AttendanceScheduleLiveDetail,
  type AttendanceScheduleLiveDraft,
  type AttendanceScheduleLivePage,
  type AttendanceScheduleLiveSummary,
  type AttendanceSchedulePageSize,
  type AttendanceScheduleSession,
  type AttendanceScheduleStatus,
  type AttendanceSchedulesLiveService,
  type ScheduleWeekday,
} from "./attendanceScheduleTypes";
import { generateScheduleSessions, normalizeWeekdays } from "./scheduleRecurrence";

const API_WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

const WEEKDAY_TO_NUMBER: Readonly<Record<string, ScheduleWeekday>> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

const apiWeekdaySchema = z
  .string()
  .transform((value) => WEEKDAY_TO_NUMBER[value.trim().toLowerCase()])
  .refine(
    (value): value is ScheduleWeekday => value !== undefined,
    "Invalid weekday",
  );

const apiStatusSchema = z
  .string()
  .transform((value): AttendanceScheduleStatus | null => {
    const normalized = value.trim().toLowerCase();
    if (normalized === "active") return "Active";
    if (normalized === "cancelled") return "Cancelled";
    return null;
  })
  .refine(
    (value): value is AttendanceScheduleStatus => value !== null,
    "Invalid schedule status",
  );

const lessonWindowDtoSchema = z.object({
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
});

const allowanceValueSchema = z.union([z.string(), z.number()]);

const lessonScheduleSummaryDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  note: z.string().nullable().optional(),
  startDate: z.string(),
  endDate: z.string(),
  weekdays: z.array(apiWeekdaySchema),
  startTime: z.string(),
  endTime: z.string(),
  earlyAttendanceMinutes: allowanceValueSchema.optional(),
  earlyAttendanceMinutesText: z.string().nullable().optional(),
  lateAttendanceMinutes: allowanceValueSchema.optional(),
  lateAttendanceMinutesText: z.string().nullable().optional(),
  status: apiStatusSchema,
  sessionCount: z.coerce.number().int().nonnegative(),
  firstLesson: lessonWindowDtoSchema.nullable(),
});

const lessonScheduleDetailDtoSchema = lessonScheduleSummaryDtoSchema.extend({
  lessons: z.array(lessonWindowDtoSchema),
});

const lessonSchedulePageDtoSchema = z.object({
  items: z.array(lessonScheduleSummaryDtoSchema),
  page: z.coerce.number().int().positive(),
  pageSize: z.coerce.number().int().positive(),
  totalCount: z.coerce.number().int().nonnegative(),
});

const occurrenceCutoffMessage = "Không thể đổi giờ vì thời gian điểm danh đã mở với giờ đang lưu hoặc giờ đề xuất.";

function combineSignals(
  a?: AbortSignal,
  b?: AbortSignal,
): AbortSignal | undefined {
  if (a && b && typeof AbortSignal.any === "function") {
    return AbortSignal.any([a, b]);
  }
  return a ?? b;
}

function canonicalAllowanceText(
  text: string | null | undefined,
  fallback: string | number | undefined,
): string {
  const raw = (text ?? (fallback !== undefined ? String(fallback) : "0")).trim();
  if (/^\d+$/.test(raw)) {
    return BigInt(raw).toString();
  }
  return "0";
}

function mapSummary(
  dto: z.infer<typeof lessonScheduleSummaryDtoSchema>,
): AttendanceScheduleLiveSummary {
  return {
    id: dto.id,
    name: dto.name,
    note: dto.note ?? "",
    startDate: dto.startDate,
    endDate: dto.endDate,
    weekdays: normalizeWeekdays(dto.weekdays),
    startTime: dto.startTime,
    endTime: dto.endTime,
    earlyMinutesText: canonicalAllowanceText(
      dto.earlyAttendanceMinutesText,
      dto.earlyAttendanceMinutes,
    ),
    lateMinutesText: canonicalAllowanceText(
      dto.lateAttendanceMinutesText,
      dto.lateAttendanceMinutes,
    ),
    status: dto.status,
    sessionCount: dto.sessionCount,
    firstLesson: dto.firstLesson
      ? {
          date: dto.firstLesson.date,
          startTime: dto.firstLesson.startTime,
          endTime: dto.firstLesson.endTime,
        }
      : null,
  };
}

function mapDetail(
  dto: z.infer<typeof lessonScheduleDetailDtoSchema>,
): AttendanceScheduleLiveDetail {
  return {
    ...mapSummary(dto),
    lessons: dto.lessons.map((lesson) => ({
      date: lesson.date,
      startTime: lesson.startTime,
      endTime: lesson.endTime,
    })),
  };
}

function parseDetailForTarget(raw: unknown, id: AttendanceScheduleId) {
  const parsed = lessonScheduleDetailDtoSchema.safeParse(raw);
  if (!parsed.success || parsed.data.id !== id) {
    throw new HttpError("invalid-response");
  }
  return mapDetail(parsed.data);
}

function toRequestBody(draft: AttendanceScheduleLiveDraft): LessonScheduleBody {
  return {
    name: draft.name,
    note: draft.note.length > 0 ? draft.note : null,
    startDate: draft.startDate,
    endDate: draft.endDate,
    weekdays: normalizeWeekdays(draft.weekdays).map(
      (day) => API_WEEKDAYS[day - 1],
    ),
    startTime: normalizeApiTime(draft.startTime),
    endTime: normalizeApiTime(draft.endTime),
    earlyAttendanceMinutesText: draft.earlyMinutesText,
    lateAttendanceMinutesText: draft.lateMinutesText,
  };
}

function findOverlapAmongSummaries(
  draft: AttendanceScheduleLiveDraft,
  activeSchedules: readonly AttendanceScheduleLiveSummary[],
  ignoreScheduleId?: AttendanceScheduleId,
): { date: string; startTime: string; endTime: string; scheduleName: string } | null {
  const candidateStart = parseTimeToTicks(draft.startTime);
  const candidateEnd = parseTimeToTicks(draft.endTime);
  if (candidateStart === null || candidateEnd === null) return null;

  const candidateSessions = generateScheduleSessions({
    startDate: draft.startDate,
    endDate: draft.endDate,
    weekdays: draft.weekdays,
    startTime: draft.startTime,
    endTime: draft.endTime,
  });
  const candidateDates = new Set(candidateSessions.map((session) => session.date));
  if (candidateDates.size === 0) return null;

  for (const schedule of activeSchedules) {
    if (schedule.status !== "Active" || schedule.id === ignoreScheduleId) {
      continue;
    }
    const existingStart = parseTimeToTicks(schedule.startTime);
    const existingEnd = parseTimeToTicks(schedule.endTime);
    if (existingStart === null || existingEnd === null) continue;
    if (!(candidateStart < existingEnd && existingStart < candidateEnd)) {
      continue;
    }
    const existingSessions = generateScheduleSessions({
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      weekdays: schedule.weekdays,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
    });
    for (const session of existingSessions) {
      if (candidateDates.has(session.date)) {
        return {
          date: session.date,
          startTime: formatTimeMinutes(session.startTime),
          endTime: formatTimeMinutes(session.endTime),
          scheduleName: schedule.name,
        };
      }
    }
  }
  return null;
}

function readConflictFromError(
  error: unknown,
): AttendanceScheduleSession | null {
  if (!error || typeof error !== "object" || !("conflict" in error)) {
    return null;
  }
  const parsed = lessonWindowDtoSchema.safeParse(
    (error as { conflict?: unknown }).conflict,
  );
  return parsed.success ? parsed.data : null;
}

export function isLiveScheduleModifiable(
  schedule: Pick<AttendanceScheduleLiveSummary, "status" | "firstLesson">,
  now: Date,
): boolean {
  if (schedule.status !== "Active") return false;
  const first = schedule.firstLesson;
  if (!first) return false;
  const startMs = parseVietnamInstantMs(first.date, first.startTime);
  return Number.isFinite(startMs) && now.getTime() < startMs;
}

export function createAttendanceSchedulesLiveService(
  session: WebAccessSession,
  nowProvider: () => Date = () => new Date(),
): AttendanceSchedulesLiveService {
  async function fetchActiveSchedulesForConflict(): Promise<
    AttendanceScheduleLiveSummary[]
  > {
    const collected: AttendanceScheduleLiveSummary[] = [];
    const maxPages = 5;
    for (let page = 1; page <= maxPages; page += 1) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogLessonSchedules(
          { status: "active", page, pageSize: 100, sort: "start-date-asc" },
          { bearerToken: token, signal: sessionSignal },
        ),
      );
      const parsed = lessonSchedulePageDtoSchema.safeParse(raw);
      if (!parsed.success) break;
      collected.push(...parsed.data.items.map(mapSummary));
      if (collected.length >= parsed.data.totalCount || parsed.data.items.length < 100) {
        break;
      }
    }
    return collected;
  }

  async function classifyWriteError(
    error: unknown,
    draft?: AttendanceScheduleLiveDraft,
    editingId?: AttendanceScheduleId,
  ): Promise<Error> {
    if (error instanceof HttpError) {
      if (error.problemCode === "lesson_schedule_overlap") {
        const directConflict = readConflictFromError(error);
        if (directConflict) {
          return new AttendanceScheduleRuleError(
            `Trùng lịch điểm danh vào ngày ${formatDisplayDate(directConflict.date)} (${formatTimeMinutes(directConflict.startTime)}–${formatTimeMinutes(directConflict.endTime)}).`,
          );
        }
        if (draft) {
          try {
            const active = await fetchActiveSchedulesForConflict();
            const conflict = findOverlapAmongSummaries(draft, active, editingId);
            if (conflict) {
              return new AttendanceScheduleRuleError(
                `Trùng lịch điểm danh với "${conflict.scheduleName}" vào ngày ${formatDisplayDate(conflict.date)} (${conflict.startTime}–${conflict.endTime}).`,
              );
            }
          } catch {
            // Use the generic overlap message when the conflict lookup is unavailable.
          }
        }
        return new AttendanceScheduleRuleError(
          "Lịch điểm danh bị trùng khung giờ với một lịch đang áp dụng khác.",
        );
      }
      if (error.problemCode === "lesson_schedule_started") {
        return new AttendanceScheduleRuleError(
          "Không thể chỉnh sửa lịch điểm danh khi buổi học đầu tiên đã bắt đầu.",
        );
      }
      if (error.problemCode === "lesson_occurrence_started") {
        return new AttendanceScheduleRuleError(occurrenceCutoffMessage);
      }
      if (error.problemCode === "lesson_schedule_cancelled") {
        return new AttendanceScheduleRuleError(
          "Không thể chỉnh sửa lịch điểm danh đã hủy.",
        );
      }
      if (error.problemCode === "resource_in_use") {
        return new AttendanceScheduleRuleError(
          "Không thể chỉnh sửa lịch điểm danh vì đã có dữ liệu điểm danh liên kết.",
        );
      }
      if (error.problemCode === "resource_not_found") {
        return new AttendanceScheduleRuleError(
          "Lịch điểm danh không còn tồn tại.",
        );
      }
      if (error.status === 403 || error.kind === "forbidden") {
        return new AttendanceScheduleRuleError(
          "Bạn không có quyền lưu lịch điểm danh.",
        );
      }
      if (error.problemCode === "storage_busy" || error.status === 503) {
        return new AttendanceScheduleRuleError(
          "Hệ thống đang bận. Vui lòng thử lại.",
        );
      }
      if (
        error.status === 400 ||
        error.problemCode === "validation_failed" ||
        error.problemCode === "binding_failed"
      ) {
        return new AttendanceScheduleRuleError(
          "Thông tin lịch điểm danh không hợp lệ. Vui lòng kiểm tra lại.",
        );
      }
    }
    return error instanceof Error
      ? error
      : new Error("Không thể lưu lịch điểm danh. Vui lòng thử lại.");
  }

  function classifyCancelError(error: unknown): Error {
    if (error instanceof HttpError) {
      if (error.problemCode === "lesson_schedule_started") {
        return new AttendanceScheduleRuleError(
          "Không thể hủy lịch điểm danh khi buổi học đầu tiên đã bắt đầu.",
        );
      }
      if (error.problemCode === "lesson_schedule_cancelled") {
        return new AttendanceScheduleRuleError(
          "Lịch điểm danh này đã được hủy trước đó.",
        );
      }
      if (error.problemCode === "resource_in_use") {
        return new AttendanceScheduleRuleError(
          "Không thể hủy lịch điểm danh vì đã có dữ liệu điểm danh liên kết.",
        );
      }
      if (error.problemCode === "resource_not_found") {
        return new AttendanceScheduleRuleError(
          "Lịch điểm danh không còn tồn tại.",
        );
      }
      if (error.status === 403 || error.kind === "forbidden") {
        return new AttendanceScheduleRuleError(
          "Bạn không có quyền hủy lịch điểm danh.",
        );
      }
      if (error.problemCode === "storage_busy" || error.status === 503) {
        return new AttendanceScheduleRuleError(
          "Hệ thống đang bận. Vui lòng thử lại.",
        );
      }
    }
    return error instanceof Error
      ? error
      : new Error("Không thể hủy lịch điểm danh. Vui lòng thử lại.");
  }

  async function checkOverlapBeforeWrite(
    draft: AttendanceScheduleLiveDraft,
    editingId?: AttendanceScheduleId,
  ): Promise<void> {
    let active: AttendanceScheduleLiveSummary[];
    try {
      active = await fetchActiveSchedulesForConflict();
    } catch {
      return;
    }
    const conflict = findOverlapAmongSummaries(draft, active, editingId);
    if (conflict) {
      throw new AttendanceScheduleRuleError(
        `Trùng lịch điểm danh với "${conflict.scheduleName}" vào ngày ${formatDisplayDate(conflict.date)} (${conflict.startTime}–${conflict.endTime}).`,
      );
    }
  }

  return {
    async list(
      query: AttendanceScheduleListQuery,
      signal?: AbortSignal,
    ): Promise<AttendanceScheduleLivePage> {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogLessonSchedules(
          {
            page: query.page,
            pageSize: query.pageSize,
            ...(query.q.trim().length > 0 ? { q: query.q.trim() } : {}),
            ...(query.status
              ? { status: query.status === "Active" ? "active" : "cancelled" }
              : {}),
            sort: query.sort,
          },
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          },
        ),
      );
      const parsed = lessonSchedulePageDtoSchema.safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return {
        items: parsed.data.items.map(mapSummary),
        page: parsed.data.page,
        pageSize: parsed.data.pageSize as AttendanceSchedulePageSize,
        totalCount: parsed.data.totalCount,
      };
    },

    async get(
      id: AttendanceScheduleId,
      signal?: AbortSignal,
    ): Promise<AttendanceScheduleLiveDetail> {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogLessonSchedulesById(id, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return parseDetailForTarget(raw, id);
    },

    async create(
      input: AttendanceScheduleLiveDraft,
    ): Promise<AttendanceScheduleLiveDetail> {
      await checkOverlapBeforeWrite(input);
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          postApiCatalogLessonSchedules(toRequestBody(input), {
            bearerToken: token,
            signal: sessionSignal,
          }),
        );
        const parsed = lessonScheduleDetailDtoSchema.safeParse(raw);
        if (!parsed.success) {
          throw new HttpError("invalid-response");
        }
        return mapDetail(parsed.data);
      } catch (error) {
        throw await classifyWriteError(error, input);
      }
    },

    async update(
      id: AttendanceScheduleId,
      input: AttendanceScheduleLiveDraft,
      recurrenceChanged: boolean,
    ): Promise<AttendanceScheduleLiveDetail> {
      if (recurrenceChanged) await checkOverlapBeforeWrite(input, id);
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          putApiCatalogLessonSchedulesById(id, toRequestBody(input), {
            bearerToken: token,
            signal: sessionSignal,
          }),
        );
        const parsed = lessonScheduleDetailDtoSchema.safeParse(raw);
        if (!parsed.success) {
          throw new HttpError("invalid-response");
        }
        return mapDetail(parsed.data);
      } catch (error) {
        throw await classifyWriteError(error, recurrenceChanged ? input : undefined, id);
      }
    },

    async updateOccurrence(id, original, hours) {
      const { generation } = session.state();
      try {
        const raw = await session.withToken(async (token, signal) => {
          const options = { bearerToken: token, signal };
          const detail = parseDetailForTarget(
            await getApiCatalogLessonSchedulesById(id, options),
            id,
          );
          const current = detail.lessons.find(({ date }) => date === original.date);
          if (detail.status !== "Active") {
            throw new AttendanceScheduleRuleError("Không thể chỉnh sửa lịch điểm danh đã hủy.");
          }
          if (
            !current ||
            parseTimeToTicks(current.startTime) !== parseTimeToTicks(original.startTime) ||
            parseTimeToTicks(current.endTime) !== parseTimeToTicks(original.endTime)
          ) {
            throw new AttendanceScheduleRuleError("Buổi học đã thay đổi. Vui lòng mở lại để chỉnh sửa.");
          }
          const currentCutoff = lessonEditCutoff(current.date, current, detail);
          const proposedCutoff = lessonEditCutoff(current.date, hours, detail);
          if (!(nowProvider().getTime() < Math.min(currentCutoff, proposedCutoff))) {
            throw new AttendanceScheduleRuleError(occurrenceCutoffMessage);
          }
          if (
            signal.aborted ||
            session.state().generation !== generation ||
            !session.state().permissions.has("LESSON_SCHEDULE:UPDATE")
          ) {
            throw new AttendanceScheduleRuleError("Bạn không có quyền lưu lịch điểm danh.");
          }
          return putApiCatalogLessonSchedulesByIdLessonsByLessonDate(id, current.date, hours, options);
        });
        const detail = parseDetailForTarget(raw, id);
        if (!detail.lessons.some(({ date }) => date === original.date)) {
          throw new HttpError("invalid-response");
        }
        return detail;
      } catch (error) {
        throw await classifyWriteError(error);
      }
    },

    async cancel(id: AttendanceScheduleId): Promise<void> {
      try {
        await session.withToken((token, sessionSignal) =>
          postApiCatalogLessonSchedulesByIdCancel(id, {
            bearerToken: token,
            signal: sessionSignal,
          }),
        );
      } catch (error) {
        throw classifyCancelError(error);
      }
    },

    canModify(schedule, at) {
      return isLiveScheduleModifiable(schedule, at ?? nowProvider());
    },

    now() {
      return nowProvider();
    },
  };
}
