import { z } from "zod";
import {
  requireYearScopeMarker,
  type WebAccessSession,
  type YearScopeMarker,
} from "@/features/access";
import {
  deleteApiCatalogChildEnrollmentsByEnrollmentId,
  getApiCatalogChildEnrollments,
  postApiCatalogChildEnrollmentsByEnrollmentIdTransfer,
  putApiCatalogChildEnrollmentsByChildIdClassroomsByClassroomId,
} from "@/services/generated/child-enrollments/child-enrollments";
import { HttpError } from "@/services/http";

export interface ChildEnrollmentRecord {
  readonly id: string;
  readonly academicYearId: string;
  readonly childId: string;
  readonly classroomId: string;
}

export type EnrollmentContext =
  | { kind: "classroom"; classroomId: string; academicYearId: string }
  | { kind: "child"; childId: string };

export interface ChildEnrollmentPage {
  readonly items: readonly ChildEnrollmentRecord[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalCount: number;
  readonly scopeMarker: YearScopeMarker;
}

export type ChildEnrollmentErrorKind =
  | "conflict"
  | "not-found"
  | "forbidden"
  | "uncertain"
  | "validation"
  | "unavailable";

export class ChildEnrollmentRuleError extends Error {
  constructor(
    message: string,
    readonly kind: ChildEnrollmentErrorKind,
  ) {
    super(message);
    this.name = "ChildEnrollmentRuleError";
  }
}

const enrollmentDtoSchema = z.object({
  id: z.uuid(),
  academicYearId: z.uuid(),
  childId: z.uuid(),
  classroomId: z.uuid(),
});

const pageSchema = z.object({
  items: z.array(enrollmentDtoSchema),
  page: z.coerce.number().int().positive(),
  pageSize: z.coerce.number().int().positive(),
  totalCount: z.coerce.number().int().nonnegative(),
});

function combineSignals(
  a?: AbortSignal,
  b?: AbortSignal,
): AbortSignal | undefined {
  if (a && b && typeof AbortSignal.any === "function") {
    return AbortSignal.any([a, b]);
  }
  return a ?? b;
}

function classifyEnrollError(error: unknown): ChildEnrollmentRuleError {
  if (error instanceof ChildEnrollmentRuleError) return error;
  if (error instanceof HttpError) {
    if (error.status === 409 || error.problemCode === "resource_in_use") {
      return new ChildEnrollmentRuleError(
        "Thiếu nhi đã ghi danh ở lớp khác trong cùng năm học, cần chuyển lớp thay vì ghi danh mới.",
        "conflict",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new ChildEnrollmentRuleError(
        "Không tìm thấy thiếu nhi hoặc lớp học tương ứng.",
        "not-found",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new ChildEnrollmentRuleError(
        "Bạn không có quyền ghi danh thiếu nhi.",
        "forbidden",
      );
    }
    if (error.status === 400 || error.problemCode === "validation_failed") {
      return new ChildEnrollmentRuleError(
        "Thông tin ghi danh không hợp lệ.",
        "validation",
      );
    }
    if (error.kind === "network" || error.kind === "server") {
      return new ChildEnrollmentRuleError(
        "Chưa thể xác nhận kết quả ghi danh. Đang tải lại danh sách.",
        "uncertain",
      );
    }
  }
  return new ChildEnrollmentRuleError(
    "Chưa thể xác nhận kết quả ghi danh. Đang tải lại danh sách.",
    "uncertain",
  );
}

function classifyTransferError(error: unknown): ChildEnrollmentRuleError {
  if (error instanceof ChildEnrollmentRuleError) return error;
  if (error instanceof HttpError) {
    if (
      error.status === 409 ||
      error.status === 404 ||
      error.problemCode === "resource_in_use" ||
      error.problemCode === "resource_not_found"
    ) {
      return new ChildEnrollmentRuleError(
        "Bản ghi ghi danh đã thay đổi hoặc không còn hiệu lực. Hệ thống đang tải lại danh sách.",
        "conflict",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new ChildEnrollmentRuleError(
        "Bạn không có quyền chuyển lớp cho thiếu nhi.",
        "forbidden",
      );
    }
    if (error.status === 400 || error.problemCode === "validation_failed") {
      return new ChildEnrollmentRuleError(
        "Lớp chuyển đến không hợp lệ hoặc không cùng năm học.",
        "validation",
      );
    }
    if (error.kind === "network" || error.kind === "server") {
      return new ChildEnrollmentRuleError(
        "Chưa thể xác nhận kết quả chuyển lớp. Hệ thống đang tải lại danh sách.",
        "uncertain",
      );
    }
  }
  return new ChildEnrollmentRuleError(
    "Chưa thể xác nhận kết quả chuyển lớp. Hệ thống đang tải lại danh sách.",
    "uncertain",
  );
}

function classifyWithdrawError(error: unknown): ChildEnrollmentRuleError {
  if (error instanceof ChildEnrollmentRuleError) return error;
  if (error instanceof HttpError) {
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new ChildEnrollmentRuleError(
        "Bản ghi ghi danh không còn tồn tại. Danh sách sẽ được cập nhật.",
        "not-found",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new ChildEnrollmentRuleError(
        "Bạn không có quyền rút ghi danh.",
        "forbidden",
      );
    }
    if (error.kind === "network" || error.kind === "server") {
      return new ChildEnrollmentRuleError(
        "Chưa thể xác nhận kết quả rút ghi danh. Hệ thống đang tải lại danh sách.",
        "uncertain",
      );
    }
  }
  return new ChildEnrollmentRuleError(
    "Không thể rút ghi danh. Vui lòng thử lại.",
    "unavailable",
  );
}

export interface ChildEnrollmentsService {
  page(
    context: EnrollmentContext,
    paging: { page: number; pageSize: number },
    signal?: AbortSignal,
  ): Promise<ChildEnrollmentPage>;
  enroll(
    childId: string,
    classroomId: string,
    signal?: AbortSignal,
  ): Promise<ChildEnrollmentRecord>;
  transfer(
    enrollmentId: string,
    classroomId: string,
    signal?: AbortSignal,
  ): Promise<ChildEnrollmentRecord>;
  withdraw(enrollmentId: string, signal?: AbortSignal): Promise<void>;
}

export function createChildEnrollmentsService(
  session: WebAccessSession,
): ChildEnrollmentsService {
  return {
    async page(context, paging, signal) {
      let rawMarker: string | undefined;
      const params =
        context.kind === "classroom"
          ? {
              classroomId: context.classroomId,
              academicYearId: context.academicYearId,
              page: paging.page,
              pageSize: paging.pageSize,
            }
          : {
              childId: context.childId,
              page: paging.page,
              pageSize: paging.pageSize,
            };
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogChildEnrollments(params, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => {
            rawMarker = meta.headers.yearScope;
          },
        }),
      );
      const parsed = pageSchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.page !== paging.page ||
        parsed.data.pageSize !== paging.pageSize ||
        parsed.data.items.length >
          Math.min(paging.pageSize, parsed.data.totalCount)
      ) {
        throw new HttpError("invalid-response");
      }
      return {
        ...parsed.data,
        scopeMarker: requireYearScopeMarker(rawMarker),
      };
    },

    async enroll(childId, classroomId, signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          putApiCatalogChildEnrollmentsByChildIdClassroomsByClassroomId(
            childId,
            classroomId,
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
        const parsed = enrollmentDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyEnrollError(error);
      }
    },

    async transfer(enrollmentId, classroomId, signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          postApiCatalogChildEnrollmentsByEnrollmentIdTransfer(
            enrollmentId,
            { classroomId },
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
        const parsed = enrollmentDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyTransferError(error);
      }
    },

    async withdraw(enrollmentId, signal) {
      try {
        await session.withToken((token, sessionSignal) =>
          deleteApiCatalogChildEnrollmentsByEnrollmentId(enrollmentId, {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );
      } catch (error) {
        throw classifyWithdrawError(error);
      }
    },
  };
}
