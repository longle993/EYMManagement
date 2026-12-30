import { z } from "zod";
import type { WebAccessSession } from "@/features/access";
import {
  deleteApiCatalogCatechistAttendanceByMonthById,
  getApiCatalogCatechistAttendanceByMonth,
  getApiCatalogCatechistAttendanceByMonthById,
  postApiCatalogCatechistAttendance,
  putApiCatalogCatechistAttendanceByMonthById,
} from "@/services/generated/catechist-attendance/catechist-attendance";
import { HttpError } from "@/services/http";
import { fromWireMonth, toWireMonth } from "./catechistAttendanceTime";

export interface CatechistAttendanceRecord {
  readonly id: string;
  readonly month: string; // wire yyyyMM
  readonly viewMonth: string; // YYYY-MM
  readonly catechistId: string;
  readonly scheduleId: string;
  readonly lessonDate: string;
  readonly checkedInAt: string;
}

export interface AttendanceRecordKey {
  readonly month: string;
  readonly id: string;
}

export interface AttendanceFilters {
  readonly month: string;
  readonly page: number;
  readonly pageSize: number;
  readonly catechistId?: string | null;
  readonly scheduleId?: string | null;
  readonly lessonDate?: string | null;
}

export interface CatechistAttendancePage {
  readonly items: readonly CatechistAttendanceRecord[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

export class CatechistAttendanceRuleError extends Error {
  constructor(
    message: string,
    readonly kind: "duplicate" | "not-found" | "forbidden" | "validation" | "unavailable",
  ) {
    super(message);
    this.name = "CatechistAttendanceRuleError";
  }
}

const recordSchema = z.object({
  id: z.uuid(),
  month: z.string().regex(/^\d{6}$/),
  catechistId: z.uuid(),
  scheduleId: z.uuid(),
  lessonDate: z.string(),
  checkedInAt: z.string(),
});

const pageSchema = z.object({
  items: z.array(recordSchema),
  page: z.coerce.number().int().positive(),
  pageSize: z.coerce.number().int().positive(),
  totalCount: z.coerce.number().int().nonnegative(),
});

function toRecord(dto: z.infer<typeof recordSchema>): CatechistAttendanceRecord {
  return {
    ...dto,
    viewMonth: fromWireMonth(dto.month),
  };
}

function classifyError(error: unknown, fallback: string): CatechistAttendanceRuleError {
  if (error instanceof CatechistAttendanceRuleError) return error;
  if (error instanceof HttpError) {
    if (error.status === 409 || error.problemCode === "duplicate_attendance") {
      return new CatechistAttendanceRuleError(
        "Giáo lý viên đã có lượt điểm danh trùng thời điểm này.",
        "duplicate",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new CatechistAttendanceRuleError(
        "Lượt điểm danh không còn tồn tại hoặc đã bị xóa.",
        "not-found",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new CatechistAttendanceRuleError(
        "Bạn không có quyền thực hiện thao tác điểm danh này.",
        "forbidden",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new CatechistAttendanceRuleError(
        "Thời điểm điểm danh không hợp lệ.",
        "validation",
      );
    }
  }
  return new CatechistAttendanceRuleError(fallback, "unavailable");
}

export interface CatechistAttendanceService {
  page(
    filters: AttendanceFilters,
    signal?: AbortSignal,
  ): Promise<CatechistAttendancePage>;
  get(
    key: AttendanceRecordKey,
    signal?: AbortSignal,
  ): Promise<CatechistAttendanceRecord>;
  create(
    input: {
      catechistId: string;
      scheduleId: string;
      lessonDate: string;
      checkedInAt: string;
    },
    signal?: AbortSignal,
  ): Promise<CatechistAttendanceRecord>;
  update(
    key: AttendanceRecordKey,
    input: { checkedInAt: string },
    signal?: AbortSignal,
  ): Promise<CatechistAttendanceRecord>;
  remove(key: AttendanceRecordKey, signal?: AbortSignal): Promise<void>;
}

export function createCatechistAttendanceService(
  session: WebAccessSession,
): CatechistAttendanceService {
  function withWriteAccess<T>(
    action: "CREATE" | "UPDATE" | "DELETE",
    signal: AbortSignal | undefined,
    send: (token: string, signal: AbortSignal) => Promise<T>,
  ) {
    const initial = session.state();
    return session.withToken((token, sessionSignal) => {
      const current = session.state();
      const hasContext = action === "CREATE"
        ? current.permissions.has("CATECHIST:VIEW") &&
          current.permissions.has("LESSON_SCHEDULE:VIEW")
        : current.permissions.has("CATECHIST_ATTENDANCE:VIEW");
      if (
        current.status !== "verified" ||
        current.generation !== initial.generation ||
        current.accessRevision !== initial.accessRevision ||
        !current.permissions.has(`CATECHIST_ATTENDANCE:${action}`) ||
        !hasContext
      ) {
        throw new CatechistAttendanceRuleError(
          "Không thể xác minh quyền thực hiện thao tác điểm danh này.",
          "forbidden",
        );
      }
      return send(token, signal ?? sessionSignal);
    });
  }

  return {
    async page(filters, signal) {
      const wireMonth = toWireMonth(filters.month);
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistAttendanceByMonth(
          wireMonth,
          {
            page: filters.page,
            pageSize: filters.pageSize,
            ...(filters.catechistId ? { catechistId: filters.catechistId } : {}),
            ...(filters.scheduleId ? { scheduleId: filters.scheduleId } : {}),
            ...(filters.lessonDate ? { lessonDate: filters.lessonDate } : {}),
          },
          { bearerToken: token, signal: signal ?? sessionSignal },
        ),
      );
      const parsed = pageSchema.safeParse(raw);
      if (!parsed.success) throw new HttpError("invalid-response");
      return {
        ...parsed.data,
        items: parsed.data.items.map(toRecord),
      };
    },

    async get(key, signal) {
      const wireMonth = toWireMonth(key.month);
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistAttendanceByMonthById(wireMonth, key.id, {
          bearerToken: token,
          signal: signal ?? sessionSignal,
        }),
      );
      const parsed = recordSchema.safeParse(raw);
      if (!parsed.success) throw new HttpError("invalid-response");
      return toRecord(parsed.data);
    },

    async create(input, signal) {
      try {
        const raw = await withWriteAccess("CREATE", signal, (token, requestSignal) =>
          postApiCatalogCatechistAttendance(input, {
            bearerToken: token,
            signal: requestSignal,
          }),
        );
        const parsed = recordSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return toRecord(parsed.data);
      } catch (error) {
        throw classifyError(error, "Không thể ghi nhận điểm danh.");
      }
    },

    async update(key, input, signal) {
      try {
        const wireMonth = toWireMonth(key.month);
        const raw = await withWriteAccess("UPDATE", signal, (token, requestSignal) =>
          putApiCatalogCatechistAttendanceByMonthById(
            wireMonth,
            key.id,
            { checkedInAt: input.checkedInAt },
            { bearerToken: token, signal: requestSignal },
          ),
        );
        const parsed = recordSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return toRecord(parsed.data);
      } catch (error) {
        throw classifyError(error, "Không thể cập nhật lượt điểm danh.");
      }
    },

    async remove(key, signal) {
      try {
        const wireMonth = toWireMonth(key.month);
        await withWriteAccess("DELETE", signal, (token, requestSignal) =>
          deleteApiCatalogCatechistAttendanceByMonthById(wireMonth, key.id, {
            bearerToken: token,
            signal: requestSignal,
          }),
        );
      } catch (error) {
        throw classifyError(error, "Không thể xóa lượt điểm danh.");
      }
    },
  };
}
