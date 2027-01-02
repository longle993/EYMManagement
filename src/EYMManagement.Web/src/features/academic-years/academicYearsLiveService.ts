import { z } from "zod";
import {
  requireYearScopeMarker,
  type WebAccessSession,
} from "@/features/access";
import {
  deleteApiCatalogAcademicYearsById,
  getApiCatalogAcademicYears,
  getApiCatalogAcademicYearsById,
  getApiCatalogAcademicYearsPaged,
  getApiCatalogAcademicYearsCurrent,
  postApiCatalogAcademicYears,
  putApiCatalogAcademicYearsById,
} from "@/services/generated/academic-years/academic-years";
import { HttpError } from "@/services/http";
import { academicYearDraftSchema } from "./academicYearsSchema";
import {
  AcademicYearRuleError,
  type AcademicYear,
  type AcademicYearDraft,
  type AcademicYearId,
  type AcademicYearsLiveService,
} from "./academicYearsTypes";

const academicYearDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  isCurrent: z.boolean(),
});

const pageSchema = z.object({
  items: z.array(academicYearDtoSchema),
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

function classifyWriteError(error: unknown): Error {
  if (error instanceof HttpError) {
    if (error.problemCode === "duplicate_name") {
      return new AcademicYearRuleError("Tên năm học đã tồn tại.", "name");
    }
    if (error.problemCode === "overlapping_academic_year") {
      return new AcademicYearRuleError(
        "Khoảng thời gian trùng với năm học khác.",
        "startDate",
      );
    }
    if (error.problemCode === "resource_not_found") {
      return new AcademicYearRuleError("Năm học không còn tồn tại.");
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new AcademicYearRuleError("Bạn không có quyền cập nhật năm học.");
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new AcademicYearRuleError("Thông tin năm học không hợp lệ.");
    }
  }
  return error instanceof Error ? error : new Error("Không thể lưu năm học.");
}

function classifyDeleteError(error: unknown): Error {
  if (error instanceof HttpError) {
    if (error.problemCode === "resource_in_use") {
      return new AcademicYearRuleError(
        "Không thể xóa năm học đang có lớp học hoặc dữ liệu liên kết.",
      );
    }
    if (error.problemCode === "resource_not_found") {
      return new AcademicYearRuleError("Năm học không còn tồn tại.");
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new AcademicYearRuleError("Bạn không có quyền xóa năm học.");
    }
  }
  return error instanceof Error ? error : new Error("Không thể xóa năm học.");
}

export function createAcademicYearsLiveService(
  session: WebAccessSession,
): AcademicYearsLiveService {
  return {
    async list(signal) {
      let marker: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogAcademicYears({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => {
            marker = meta.headers.yearScope;
          },
        }),
      );
      const parsed = z.array(academicYearDtoSchema).safeParse(raw);
      if (!parsed.success) throw new HttpError("invalid-response");
      return {
        items: parsed.data,
        scopeMarker: requireYearScopeMarker(marker),
      };
    },

    async page(paging, signal) {
      let marker: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogAcademicYearsPaged({ page: paging.page, pageSize: paging.pageSize }, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => { marker = meta.headers.yearScope; },
        }),
      );
      const result = pageSchema.safeParse(raw);
      if (!result.success || result.data.page !== paging.page ||
        result.data.pageSize !== paging.pageSize ||
        result.data.items.length > Math.min(paging.pageSize, result.data.totalCount)) {
        throw new HttpError("invalid-response");
      }
      return {
        ...result.data,
        pageSize: paging.pageSize,
        items: result.data.items.map((item) => ({ ...item, classroomCount: null })),
        scopeMarker: requireYearScopeMarker(marker),
      };
    },

    async get(id, signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogAcademicYearsById(id, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const result = academicYearDtoSchema.safeParse(raw);
      if (!result.success || result.data.id !== id) throw new HttpError("invalid-response");
      return result.data;
    },

    async getCurrent(signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getApiCatalogAcademicYearsCurrent({
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );
        const result = academicYearDtoSchema.safeParse(raw);
        if (!result.success) throw new HttpError("invalid-response");
        return result.data;
      } catch (error) {
        if (error instanceof HttpError && error.status === 404 &&
          error.problemCode === "current_academic_year_not_selected") return null;
        throw error;
      }
    },

    async create(input: AcademicYearDraft): Promise<AcademicYear> {
      const parsed = academicYearDraftSchema.parse(input);
      try {
        const created = await session.withToken((token, signal) =>
          postApiCatalogAcademicYears(
            {
              name: parsed.name,
              startDate: parsed.startDate,
              endDate: parsed.endDate,
            },
            { bearerToken: token, signal },
          ),
        );
        const validated = academicYearDtoSchema.safeParse(created);
        if (!validated.success) {
          throw new HttpError("invalid-response");
        }
        return validated.data;
      } catch (error) {
        throw classifyWriteError(error);
      }
    },

    async update(
      id: AcademicYearId,
      input: AcademicYearDraft,
    ): Promise<AcademicYear> {
      const parsed = academicYearDraftSchema.parse(input);
      try {
        const updated = await session.withToken((token, signal) =>
          putApiCatalogAcademicYearsById(
            id,
            {
              name: parsed.name,
              startDate: parsed.startDate,
              endDate: parsed.endDate,
              ...(parsed.setAsCurrent ? { isCurrent: true } : {}),
            },
            { bearerToken: token, signal },
          ),
        );
        const validated = academicYearDtoSchema.safeParse(updated);
        if (!validated.success) {
          throw new HttpError("invalid-response");
        }
        return validated.data;
      } catch (error) {
        throw classifyWriteError(error);
      }
    },

    async remove(id: AcademicYearId): Promise<void> {
      try {
        await session.withToken((token, signal) =>
          deleteApiCatalogAcademicYearsById(id, {
            bearerToken: token,
            signal,
          }),
        );
      } catch (error) {
        throw classifyDeleteError(error);
      }
    },
  };
}
