import { z } from "zod";
import type { WebAccessSession } from "@/features/access";
import {
  getAttendanceLeaveHistory,
  getAttendanceLeaveReason,
  getAttendanceLeaveState,
  revokeAttendanceLeave,
  saveAttendanceLeave,
} from "@/services/generated/attendance-leave/attendance-leave";
import { getApiCatalogLessonSchedulesById } from "@/services/generated/lesson-schedules/lesson-schedules";
import { HttpError } from "@/services/http";

export interface AttendanceLeaveKey {
  readonly scheduleId: string;
  readonly lessonDate: string;
  readonly catechistId: string;
}

export interface AttendanceLeaveStateModel {
  readonly version: number;
  readonly active: boolean;
  readonly expected: boolean;
}

export interface AttendanceLeaveSaveResult {
  readonly version: number;
  readonly active: boolean;
}

export interface AttendanceLeaveReasonModel {
  readonly version: number;
  readonly active: boolean;
  readonly reason: string;
}

export interface AttendanceLeaveAuditEntry {
  readonly version: number;
  readonly action: string;
  readonly actorId: string;
  readonly changedAt: string;
  readonly reason: string;
}

export class AttendanceLeaveError extends Error {
  constructor(
    message: string,
    readonly kind: "forbidden" | "not-found" | "conflict" | "validation" | "unavailable",
  ) {
    super(message);
    this.name = "AttendanceLeaveError";
  }
}

const leaveStateSchema = z.object({
  version: z.coerce.number().int().nonnegative(),
  active: z.boolean(),
  expected: z.boolean(),
});

const leaveDtoSchema = z.object({
  version: z.coerce.number().int().nonnegative(),
  active: z.boolean(),
});

const leaveReasonSchema = z.object({
  version: z.coerce.number().int().nonnegative(),
  active: z.boolean(),
  reason: z.string(),
});

const leaveAuditSchema = z.array(
  z.object({
    version: z.coerce.number().int().nonnegative(),
    action: z.string(),
    actorId: z.string(),
    changedAt: z.string(),
    reason: z.string(),
  }),
);

function classifyLeaveError(error: unknown, fallback: string): AttendanceLeaveError {
  if (error instanceof AttendanceLeaveError) return error;
  if (error instanceof HttpError) {
    if (error.status === 403 || error.kind === "forbidden") {
      return new AttendanceLeaveError(
        "Bạn không có quyền truy cập hoặc thay đổi nghỉ phép này.",
        "forbidden",
      );
    }
    if (error.status === 409) {
      return new AttendanceLeaveError(
        "Dữ liệu nghỉ phép đã thay đổi trên máy chủ. Vui lòng tải lại trước khi lưu.",
        "conflict",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new AttendanceLeaveError(
        "Không tìm thấy buổi học hoặc bản ghi nghỉ phép phù hợp.",
        "not-found",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new AttendanceLeaveError(
        "Thông tin nghỉ phép không hợp lệ. Vui lòng kiểm tra lý do và buổi học.",
        "validation",
      );
    }
  }
  return new AttendanceLeaveError(fallback, "unavailable");
}

function combineSignals(
  a?: AbortSignal,
  b?: AbortSignal,
): AbortSignal | undefined {
  if (a && b && typeof AbortSignal.any === "function") {
    return AbortSignal.any([a, b]);
  }
  return a ?? b;
}

export interface AttendanceLeaveLiveService {
  getLessonDates(scheduleId: string, signal?: AbortSignal): Promise<string[]>;
  getState(
    key: AttendanceLeaveKey,
    signal?: AbortSignal,
  ): Promise<AttendanceLeaveStateModel>;
  getReason(
    key: AttendanceLeaveKey,
    signal?: AbortSignal,
  ): Promise<AttendanceLeaveReasonModel>;
  getHistory(
    key: AttendanceLeaveKey,
    signal?: AbortSignal,
  ): Promise<AttendanceLeaveAuditEntry[]>;
  save(
    key: AttendanceLeaveKey,
    input: { expectedVersion: number; reason: string },
    signal?: AbortSignal,
  ): Promise<AttendanceLeaveSaveResult>;
  revoke(
    key: AttendanceLeaveKey,
    input: { expectedVersion: number; reason: string },
    signal?: AbortSignal,
  ): Promise<void>;
}

export function createAttendanceLeaveLiveService(
  session: WebAccessSession,
): AttendanceLeaveLiveService {
  return {
    async getLessonDates(scheduleId, signal) {
      const detail = await session.withToken((token, sessionSignal) =>
        getApiCatalogLessonSchedulesById(scheduleId, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return (detail.lessons ?? [])
        .map((lesson) => lesson.date)
        .filter((date): date is string => typeof date === "string" && date.length > 0);
    },

    async getState(key, signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getAttendanceLeaveState(
            key.scheduleId,
            key.lessonDate,
            key.catechistId,
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
        const parsed = leaveStateSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyLeaveError(error, "Không thể tải trạng thái nghỉ phép.");
      }
    },

    async getReason(key, signal) {
      const initial = session.state();
      if (
        initial.status !== "verified" ||
        !initial.permissions.has("CATECHIST_ATTENDANCE_LEAVE:VIEW")
      ) {
        throw new AttendanceLeaveError(
          "Bạn không có quyền truy cập lý do nghỉ phép.",
          "forbidden",
        );
      }
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getAttendanceLeaveReason(
            key.scheduleId,
            key.lessonDate,
            key.catechistId,
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
        const after = session.state();
        if (
          after.status !== "verified" ||
          after.generation !== initial.generation ||
          after.accessRevision !== initial.accessRevision ||
          !after.permissions.has("CATECHIST_ATTENDANCE_LEAVE:VIEW")
        ) {
          throw new AttendanceLeaveError(
            "Bạn không có quyền truy cập lý do nghỉ phép.",
            "forbidden",
          );
        }
        const parsed = leaveReasonSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyLeaveError(error, "Không thể tải lý do nghỉ phép.");
      }
    },

    async getHistory(key, signal) {
      const initial = session.state();
      if (
        initial.status !== "verified" ||
        !initial.permissions.has("CATECHIST_ATTENDANCE_LEAVE:VIEW")
      ) {
        throw new AttendanceLeaveError(
          "Bạn không có quyền truy cập lịch sử nghỉ phép.",
          "forbidden",
        );
      }
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getAttendanceLeaveHistory(
            key.scheduleId,
            key.lessonDate,
            key.catechistId,
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
        const after = session.state();
        if (
          after.status !== "verified" ||
          after.generation !== initial.generation ||
          after.accessRevision !== initial.accessRevision ||
          !after.permissions.has("CATECHIST_ATTENDANCE_LEAVE:VIEW")
        ) {
          throw new AttendanceLeaveError(
            "Bạn không có quyền truy cập lịch sử nghỉ phép.",
            "forbidden",
          );
        }
        const parsed = leaveAuditSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyLeaveError(error, "Không thể tải lịch sử nghỉ phép.");
      }
    },

    async save(key, input, signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          saveAttendanceLeave(
            key.scheduleId,
            key.lessonDate,
            key.catechistId,
            {
              expectedVersion: input.expectedVersion,
              reason: input.reason,
            },
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
        const parsed = leaveDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyLeaveError(error, "Không thể lưu nghỉ phép.");
      }
    },

    async revoke(key, input, signal) {
      try {
        await session.withToken((token, sessionSignal) =>
          revokeAttendanceLeave(
            key.scheduleId,
            key.lessonDate,
            key.catechistId,
            {
              expectedVersion: input.expectedVersion,
              reason: input.reason,
            },
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
      } catch (error) {
        throw classifyLeaveError(error, "Không thể hủy nghỉ phép.");
      }
    },
  };
}
