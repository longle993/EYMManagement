import { seedAttendanceSchedules } from "@/data/mocks/seedAttendanceSchedules";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import { attendanceScheduleDraftSchema } from "./attendanceScheduleSchema";
import {
  AttendanceScheduleRuleError,
  attendanceScheduleSortColumns,
  attendanceScheduleSortKey,
  attendanceScheduleStatusLabels,
  type AttendanceSchedule,
  type AttendanceScheduleDraft,
  type AttendanceScheduleId,
  type AttendanceScheduleListQuery,
  type AttendanceSchedulesDemoService,
} from "./attendanceScheduleTypes";
import {
  findSessionConflict,
  formatConflictMessage,
  generateScheduleSessions,
  isScheduleModifiable,
  isStrictlyBeforeStart,
  normalizeWeekdays,
} from "./scheduleRecurrence";

function cloneSchedule(item: AttendanceSchedule): AttendanceSchedule {
  return {
    ...item,
    weekdays: [...item.weekdays],
    sessions: item.sessions.map((session) => ({ ...session })),
  };
}

function recurrenceChanged(
  existing: AttendanceSchedule,
  draft: AttendanceScheduleDraft,
): boolean {
  if (
    existing.startDate !== draft.startDate ||
    existing.endDate !== draft.endDate ||
    existing.startTime !== draft.startTime ||
    existing.endTime !== draft.endTime
  ) {
    return true;
  }
  const existingDays = normalizeWeekdays(existing.weekdays);
  const nextDays = normalizeWeekdays(draft.weekdays);
  if (existingDays.length !== nextDays.length) return true;
  return existingDays.some((day, index) => day !== nextDays[index]);
}

export function createAttendanceSchedulesDemoService(
  seed: readonly AttendanceSchedule[] = seedAttendanceSchedules,
  nowProvider: () => Date = () => new Date(),
): AttendanceSchedulesDemoService {
  const schedules = new Map<string, AttendanceSchedule>(
    seed.map((item) => [item.id, cloneSchedule(item)]),
  );
  let sequence = 0;

  return {
    async list(query: AttendanceScheduleListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const term = normalizeVietnamese(query.q);
      const matching = [...schedules.values()].filter(
        (item) =>
          (!term ||
            normalizeVietnamese(`${item.name} ${item.note}`).includes(term)) &&
          (!query.status || item.status === query.status),
      );

      const direction = query.sort.endsWith("-desc") ? -1 : 1;
      const column =
        attendanceScheduleSortColumns[attendanceScheduleSortKey(query.sort)];
      matching.sort((a, b) => {
        const primary =
          column === "startDate"
            ? a.startDate.localeCompare(b.startDate) ||
              a.endDate.localeCompare(b.endDate)
            : column === "status"
              ? viCollator.compare(
                  attendanceScheduleStatusLabels[a.status],
                  attendanceScheduleStatusLabels[b.status],
                )
              : viCollator.compare(a.name, b.name);
        if (primary !== 0) return direction * primary;
        const nameTie = viCollator.compare(a.name, b.name);
        return nameTie || a.id.localeCompare(b.id);
      });

      const offset = (query.page - 1) * query.pageSize;
      return {
        items: matching
          .slice(offset, offset + query.pageSize)
          .map(cloneSchedule),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: matching.length,
      };
    },
    async create(input: AttendanceScheduleDraft) {
      const draft = attendanceScheduleDraftSchema.parse(input);
      const sessions = generateScheduleSessions({
        startDate: draft.startDate,
        endDate: draft.endDate,
        weekdays: draft.weekdays,
        startTime: draft.startTime,
        endTime: draft.endTime,
      });
      if (sessions.length === 0) {
        throw new AttendanceScheduleRuleError(
          "Khoảng ngày và các thứ đã chọn không tạo ra buổi học nào.",
          "weekdays",
        );
      }
      const currentNow = nowProvider();
      if (!isStrictlyBeforeStart(sessions[0], currentNow)) {
        throw new AttendanceScheduleRuleError(
          "Buổi học đầu tiên phải diễn ra trong tương lai.",
          "startDate",
        );
      }
      const conflict = findSessionConflict(sessions, [...schedules.values()]);
      if (conflict) {
        throw new AttendanceScheduleRuleError(formatConflictMessage(conflict));
      }

      let id: string;
      do {
        id = `sch-demo-${++sequence}`;
      } while (schedules.has(id));
      const record: AttendanceSchedule = {
        ...draft,
        id,
        status: "Active",
        sessions,
      };
      schedules.set(id, record);
      return cloneSchedule(record);
    },
    async update(id: AttendanceScheduleId, input: AttendanceScheduleDraft) {
      const existing = schedules.get(id);
      if (!existing) throw new Error("Không tìm thấy lịch điểm danh.");
      const currentNow = nowProvider();
      if (existing.status === "Cancelled") {
        throw new AttendanceScheduleRuleError(
          "Không thể chỉnh sửa lịch điểm danh đã hủy.",
        );
      }
      if (!isScheduleModifiable(existing, currentNow)) {
        throw new AttendanceScheduleRuleError(
          "Không thể chỉnh sửa lịch điểm danh khi buổi học đầu tiên đã bắt đầu.",
        );
      }

      const draft = attendanceScheduleDraftSchema.parse(input);
      const isRecurrenceChanged = recurrenceChanged(existing, draft);
      const nextSessions = isRecurrenceChanged
        ? generateScheduleSessions({
            startDate: draft.startDate,
            endDate: draft.endDate,
            weekdays: draft.weekdays,
            startTime: draft.startTime,
            endTime: draft.endTime,
          })
        : existing.sessions.map((session) => ({ ...session }));

      if (nextSessions.length === 0) {
        throw new AttendanceScheduleRuleError(
          "Khoảng ngày và các thứ đã chọn không tạo ra buổi học nào.",
          "weekdays",
        );
      }
      if (!isStrictlyBeforeStart(nextSessions[0], currentNow)) {
        throw new AttendanceScheduleRuleError(
          "Buổi học đầu tiên phải diễn ra trong tương lai.",
          "startDate",
        );
      }
      if (isRecurrenceChanged) {
        const conflict = findSessionConflict(
          nextSessions,
          [...schedules.values()],
          id,
        );
        if (conflict) {
          throw new AttendanceScheduleRuleError(
            formatConflictMessage(conflict),
          );
        }
      }

      const updated: AttendanceSchedule = {
        ...draft,
        id,
        status: existing.status,
        sessions: nextSessions,
      };
      schedules.set(id, updated);
      return cloneSchedule(updated);
    },
    async cancel(id: AttendanceScheduleId) {
      const existing = schedules.get(id);
      if (!existing) throw new Error("Không tìm thấy lịch điểm danh.");
      if (existing.status === "Cancelled") {
        throw new AttendanceScheduleRuleError(
          "Lịch điểm danh này đã được hủy trước đó.",
        );
      }
      if (!isScheduleModifiable(existing, nowProvider())) {
        throw new AttendanceScheduleRuleError(
          "Không thể hủy lịch điểm danh khi buổi học đầu tiên đã bắt đầu.",
        );
      }
      const cancelled: AttendanceSchedule = {
        ...existing,
        status: "Cancelled",
      };
      schedules.set(id, cancelled);
      return cloneSchedule(cancelled);
    },
    canModify(schedule: AttendanceSchedule, at?: Date) {
      return isScheduleModifiable(schedule, at ?? nowProvider());
    },
    now() {
      return nowProvider();
    },
    snapshot() {
      return [...schedules.values()].map(cloneSchedule);
    },
  };
}
