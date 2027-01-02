import { z } from "zod";
import {
  requireYearScopeMarker,
  type WebAccessSession,
} from "@/features/access";
import { getApiCatalogClassrooms } from "@/services/generated/classrooms/classrooms";
import {
  deleteApiCatalogDivisionsById,
  getApiCatalogDivisions,
  getApiCatalogDivisionsById,
  getApiCatalogDivisionsPaged,
  postApiCatalogDivisions,
  putApiCatalogDivisionsById,
} from "@/services/generated/divisions/divisions";
import { HttpError } from "@/services/http";
import { divisionDraftSchema } from "./divisionSchema";
import {
  DivisionRuleError,
  type Division,
  type DivisionDraft,
  type DivisionId,
  type DivisionsLiveService,
} from "./divisionTypes";

const divisionDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});

const pageSchema = z.object({
  items: z.array(divisionDtoSchema),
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
      return new DivisionRuleError("Tên ngành đã tồn tại.", "name");
    }
    if (error.problemCode === "resource_not_found") {
      return new DivisionRuleError("Ngành không còn tồn tại.");
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new DivisionRuleError("Bạn không có quyền cập nhật ngành.");
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new DivisionRuleError("Thông tin ngành không hợp lệ.");
    }
  }
  return error instanceof Error ? error : new Error("Không thể lưu ngành.");
}

function classifyDeleteError(error: unknown): Error {
  if (error instanceof HttpError) {
    if (error.problemCode === "resource_in_use") {
      return new DivisionRuleError(
        "Không thể xóa ngành đang có lớp học hoặc dữ liệu liên kết.",
      );
    }
    if (error.problemCode === "resource_not_found") {
      return new DivisionRuleError("Ngành không còn tồn tại.");
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new DivisionRuleError("Bạn không có quyền xóa ngành.");
    }
  }
  return error instanceof Error ? error : new Error("Không thể xóa ngành.");
}

export function createDivisionsLiveService(
  session: WebAccessSession,
): DivisionsLiveService {
  return {
    async list(signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogDivisions(undefined, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const parsed = z.array(divisionDtoSchema).safeParse(raw);
      if (!parsed.success) throw new HttpError("invalid-response");
      return parsed.data;
    },

    async listClassroomCounts(signal) {
      let marker: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassrooms(undefined, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => {
            marker = meta.headers.yearScope;
          },
        }),
      );
      const parsed = z
        .array(z.object({ id: z.uuid(), divisionId: z.uuid() }))
        .safeParse(raw);
      if (!parsed.success) throw new HttpError("invalid-response");
      const countsByDivision: Record<string, number> = {};
      for (const item of parsed.data) {
        countsByDivision[item.divisionId] =
          (countsByDivision[item.divisionId] ?? 0) + 1;
      }
      return {
        countsByDivision,
        scopeMarker: requireYearScopeMarker(marker),
      };
    },

    async page(paging, signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogDivisionsPaged({ page: paging.page, pageSize: paging.pageSize }, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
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
      };
    },

    async get(id, signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogDivisionsById(id, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const result = divisionDtoSchema.safeParse(raw);
      if (!result.success || result.data.id !== id) throw new HttpError("invalid-response");
      return result.data;
    },

    async create(input: DivisionDraft): Promise<Division> {
      const parsed = divisionDraftSchema.parse(input);
      try {
        const created = await session.withToken((token, signal) =>
          postApiCatalogDivisions(
            { name: parsed.name },
            { bearerToken: token, signal },
          ),
        );
        const validated = divisionDtoSchema.safeParse(created);
        if (!validated.success) {
          throw new HttpError("invalid-response");
        }
        return validated.data;
      } catch (error) {
        throw classifyWriteError(error);
      }
    },

    async update(id: DivisionId, input: DivisionDraft): Promise<Division> {
      const parsed = divisionDraftSchema.parse(input);
      try {
        const updated = await session.withToken((token, signal) =>
          putApiCatalogDivisionsById(
            id,
            { name: parsed.name },
            { bearerToken: token, signal },
          ),
        );
        const validated = divisionDtoSchema.safeParse(updated);
        if (!validated.success) {
          throw new HttpError("invalid-response");
        }
        return validated.data;
      } catch (error) {
        throw classifyWriteError(error);
      }
    },

    async remove(id: DivisionId): Promise<void> {
      try {
        await session.withToken((token, signal) =>
          deleteApiCatalogDivisionsById(id, {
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
