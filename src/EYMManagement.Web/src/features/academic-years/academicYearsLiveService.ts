import { z } from "zod";
import {
  requireYearScopeMarker,
  type WebAccessSession,
} from "@/features/access";
import {
  deleteApiCatalogAcademicYearsById,
  getApiCatalogAcademicYears,
  postApiCatalogAcademicYears,
  putApiCatalogAcademicYearsById,
} from "@/services/generated/academic-years/academic-years";
import { getApiCatalogClassrooms } from "@/services/generated/classrooms/classrooms";
import { HttpError } from "@/services/http";
import { academicYearDraftSchema } from "./academicYearsSchema";
import {
  AcademicYearRuleError,
  type AcademicYear,
  type AcademicYearDraft,
  type AcademicYearId,
  type AcademicYearsLiveService,
  type ScopedAcademicYearClassroomCounts,
  type ScopedAcademicYearList,
} from "./academicYearsTypes";

const academicYearDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  isCurrent: z.boolean(),
});

const classroomRefSchema = z.object({
  id: z.uuid(),
  academicYearId: z.uuid(),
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
    async list(signal?: AbortSignal): Promise<ScopedAcademicYearList> {
      let rawYearScope: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogAcademicYears({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => {
            rawYearScope = meta.headers.yearScope;
          },
        }),
      );
      const scopeMarker = requireYearScopeMarker(rawYearScope);
      const parsed = z.array(academicYearDtoSchema).safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return {
        items: parsed.data.map((item) => ({
          id: item.id,
          name: item.name,
          startDate: item.startDate,
          endDate: item.endDate,
          isCurrent: item.isCurrent,
        })),
        scopeMarker,
      };
    },

    async listClassroomCounts(
      signal?: AbortSignal,
    ): Promise<ScopedAcademicYearClassroomCounts> {
      let rawYearScope: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassrooms(undefined, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => {
            rawYearScope = meta.headers.yearScope;
          },
        }),
      );
      const scopeMarker = requireYearScopeMarker(rawYearScope);
      const parsed = z.array(classroomRefSchema).safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      const countsByAcademicYear: Record<string, number> = {};
      for (const item of parsed.data) {
        countsByAcademicYear[item.academicYearId] =
          (countsByAcademicYear[item.academicYearId] ?? 0) + 1;
      }
      return {
        countsByAcademicYear,
        scopeMarker,
      };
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
