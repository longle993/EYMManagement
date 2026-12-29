import { z } from "zod";
import { AccessServiceError, type WebAccessSession } from "@/features/access";
import {
  getApiCatalogQrAttendanceLessons,
  getApiCatalogQrAttendanceLessonsByScheduleIdByLessonDateSummary,
  postApiCatalogQrAttendanceLessonsByScheduleIdByLessonDateScan,
} from "@/services/generated/qr-attendance/qr-attendance";
import { HttpError, type HttpOptions } from "@/services/http";

export type QrWindowStatus = "upcoming" | "open" | "closed";

export interface QrLessonKey {
  readonly scheduleId: string;
  readonly lessonDate: string;
}

export interface QrLesson {
  readonly scheduleId: string;
  readonly lessonDate: string;
  readonly name: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly checkInOpensAt: string;
  readonly checkInClosesAt: string;
  readonly windowStatus: QrWindowStatus;
}

export interface QrAttendanceLessonsResponse {
  readonly serverNow: string;
  readonly items: readonly QrLesson[];
}

export interface QrAttendanceRecentItem {
  readonly displayName: string;
  readonly checkedInAt: string;
}

export interface QrAttendanceSummary {
  readonly total: number;
  readonly recent: readonly QrAttendanceRecentItem[];
}

export interface QrAttendanceReceipt {
  readonly displayName: string;
  readonly checkedInAt: string;
}

export type QrAttendanceErrorKind =
  | "unauthorized"
  | "forbidden"
  | "code_unusable"
  | "lesson_unavailable"
  | "window_closed"
  | "already_checked_in"
  | "write_unconfirmed"
  | "storage_busy"
  | "network"
  | "cancelled"
  | "validation"
  | "unavailable";

const ERROR_MESSAGES: Record<QrAttendanceErrorKind, string> = {
  unauthorized: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  forbidden: "Bạn không có quyền điểm danh bằng mã QR.",
  code_unusable: "Mã QR không hợp lệ hoặc không còn sử dụng được.",
  lesson_unavailable: "Buổi học không còn khả dụng để điểm danh.",
  window_closed: "Buổi học đã ngoài thời gian mở điểm danh.",
  already_checked_in: "Giáo lý viên đã được điểm danh cho buổi học này.",
  write_unconfirmed:
    "Chưa thể xác nhận kết quả điểm danh từ máy chủ. Vui lòng kiểm tra lại.",
  storage_busy: "Hệ thống đang bận. Vui lòng thử lại sau giây lát.",
  network: "Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.",
  cancelled: "Yêu cầu đã được hủy.",
  validation: "Dữ liệu yêu cầu không hợp lệ.",
  unavailable: "Không thể hoàn tất yêu cầu điểm danh. Vui lòng thử lại.",
};

export class QrAttendanceServiceError extends Error {
  constructor(
    readonly kind: QrAttendanceErrorKind,
    readonly status?: number,
    message?: string,
  ) {
    super(message ?? ERROR_MESSAGES[kind]);
    this.name = "QrAttendanceServiceError";
  }
}

export const qrAttendanceQueryKeys = {
  all: ["qr-attendance"] as const,
  lessons: (generation: number) =>
    ["qr-attendance", "lessons", generation] as const,
  summary: (generation: number, scheduleId: string, lessonDate: string) =>
    ["qr-attendance", "summary", generation, scheduleId, lessonDate] as const,
};

const qrWindowStatusSchema = z.enum(["upcoming", "open", "closed"]);
const instantSchema = z.iso.datetime({ offset: true });

const qrLessonSchema = z.object({
  scheduleId: z.uuid(),
  lessonDate: z.iso.date(),
  name: z.string(),
  startsAt: instantSchema,
  endsAt: instantSchema,
  checkInOpensAt: instantSchema,
  checkInClosesAt: instantSchema,
  windowStatus: qrWindowStatusSchema,
});

const qrAttendanceLessonsResponseSchema = z.object({
  serverNow: instantSchema,
  items: z.array(qrLessonSchema),
});

const qrAttendanceRecentItemSchema = z.object({
  displayName: z.string(),
  checkedInAt: instantSchema,
});

const qrAttendanceSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  recent: z.array(qrAttendanceRecentItemSchema),
});

const qrAttendanceReceiptSchema = z.object({
  displayName: z.string(),
  checkedInAt: instantSchema,
});

export interface QrAttendanceTransport {
  listLessons(options?: HttpOptions): Promise<unknown>;
  readSummary(lesson: QrLessonKey, options?: HttpOptions): Promise<unknown>;
  scan(
    lesson: QrLessonKey,
    token: string,
    options?: HttpOptions,
  ): Promise<unknown>;
}

const defaultTransport: QrAttendanceTransport = {
  listLessons: (options) => getApiCatalogQrAttendanceLessons(options),
  readSummary: (lesson, options) =>
    getApiCatalogQrAttendanceLessonsByScheduleIdByLessonDateSummary(
      lesson.scheduleId,
      lesson.lessonDate,
      options,
    ),
  scan: (lesson, token, options) =>
    postApiCatalogQrAttendanceLessonsByScheduleIdByLessonDateScan(
      lesson.scheduleId,
      lesson.lessonDate,
      { token },
      options,
    ),
};

function combineSignals(
  a?: AbortSignal,
  b?: AbortSignal,
): AbortSignal | undefined {
  if (a && b && typeof AbortSignal.any === "function") {
    return AbortSignal.any([a, b]);
  }
  return a ?? b;
}

function classifyError(error: unknown): QrAttendanceServiceError {
  if (error instanceof QrAttendanceServiceError) {
    return error;
  }
  if (error instanceof AccessServiceError) {
    if (error.kind === "cancelled") {
      return new QrAttendanceServiceError("cancelled");
    }
    if (error.kind === "unauthenticated") {
      return new QrAttendanceServiceError("unauthorized", 401);
    }
    if (error.kind === "forbidden") {
      return new QrAttendanceServiceError("forbidden", 403);
    }
    return new QrAttendanceServiceError("unavailable", error.status);
  }
  if (error instanceof HttpError) {
    if (error.kind === "cancelled") {
      return new QrAttendanceServiceError("cancelled");
    }
    if (error.kind === "network") {
      return new QrAttendanceServiceError("network");
    }
    if (error.status === 401 || error.kind === "unauthorized") {
      return new QrAttendanceServiceError("unauthorized", 401);
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new QrAttendanceServiceError("forbidden", 403);
    }

    const code: string | undefined = error.problemCode;
    switch (code) {
      case "qr_code_unusable":
        return new QrAttendanceServiceError("code_unusable", error.status);
      case "qr_lesson_unavailable":
        return new QrAttendanceServiceError("lesson_unavailable", error.status);
      case "qr_window_closed":
        return new QrAttendanceServiceError("window_closed", error.status);
      case "qr_already_checked_in":
        return new QrAttendanceServiceError("already_checked_in", error.status);
      case "qr_write_unconfirmed":
        return new QrAttendanceServiceError("write_unconfirmed", error.status);
      case "storage_busy":
        return new QrAttendanceServiceError("storage_busy", error.status);
      case "validation_failed":
      case "binding_failed":
        return new QrAttendanceServiceError("validation", error.status);
      default:
        break;
    }

    if (error.status === 404 || error.kind === "not-found") {
      return new QrAttendanceServiceError("code_unusable", 404);
    }
    if (error.status === 409) {
      return new QrAttendanceServiceError("lesson_unavailable", 409);
    }
    if (error.status === 503) {
      return new QrAttendanceServiceError("write_unconfirmed", 503);
    }
    if (error.status === 400) {
      return new QrAttendanceServiceError("validation", 400);
    }
    return new QrAttendanceServiceError("unavailable", error.status);
  }
  return new QrAttendanceServiceError("unavailable");
}

export interface QrAttendanceService {
  listLessons(signal?: AbortSignal): Promise<QrAttendanceLessonsResponse>;
  readSummary(
    lesson: QrLessonKey,
    signal?: AbortSignal,
  ): Promise<QrAttendanceSummary>;
  scan(
    lesson: QrLessonKey,
    token: string,
    signal?: AbortSignal,
  ): Promise<QrAttendanceReceipt>;
}

export function createQrAttendanceService(
  session: WebAccessSession,
  transport: QrAttendanceTransport = defaultTransport,
): QrAttendanceService {
  return {
    async listLessons(
      signal?: AbortSignal,
    ): Promise<QrAttendanceLessonsResponse> {
      try {
        const raw = await session.withToken((bearerToken, sessionSignal) =>
          transport.listLessons({
            bearerToken,
            signal: combineSignals(signal, sessionSignal),
            rejectRedirects: true,
          }),
        );
        const parsed = qrAttendanceLessonsResponseSchema.safeParse(raw);
        if (!parsed.success) {
          throw new HttpError("invalid-response");
        }
        return parsed.data;
      } catch (error) {
        throw classifyError(error);
      }
    },

    async readSummary(
      lesson: QrLessonKey,
      signal?: AbortSignal,
    ): Promise<QrAttendanceSummary> {
      try {
        const raw = await session.withToken((bearerToken, sessionSignal) =>
          transport.readSummary(lesson, {
            bearerToken,
            signal: combineSignals(signal, sessionSignal),
            rejectRedirects: true,
          }),
        );
        const parsed = qrAttendanceSummarySchema.safeParse(raw);
        if (!parsed.success) {
          throw new HttpError("invalid-response");
        }
        return parsed.data;
      } catch (error) {
        throw classifyError(error);
      }
    },

    async scan(
      lesson: QrLessonKey,
      token: string,
      signal?: AbortSignal,
    ): Promise<QrAttendanceReceipt> {
      try {
        const raw = await session.withToken((bearerToken, sessionSignal) =>
          transport.scan(lesson, token, {
            bearerToken,
            signal: combineSignals(signal, sessionSignal),
            rejectRedirects: true,
          }),
        );
        const parsed = qrAttendanceReceiptSchema.safeParse(raw);
        if (!parsed.success) {
          throw new HttpError("invalid-response");
        }
        return parsed.data;
      } catch (error) {
        throw classifyError(error);
      }
    },
  };
}
