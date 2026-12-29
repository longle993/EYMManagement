import { z } from "zod";
import {
  requireYearScopeMarker,
  type WebAccessSession,
} from "@/features/access";
import { getApiCatalogClassrooms } from "@/services/generated/classrooms/classrooms";
import {
  deleteApiCatalogDivisionsById,
  getApiCatalogDivisions,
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
  type ScopedDivisionClassroomCounts,
} from "./divisionTypes";

const divisionDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});

const classroomDivisionRefSchema = z.object({
  id: z.uuid(),
  divisionId: z.uuid(),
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
    async list(signal?: AbortSignal): Promise<readonly Division[]> {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogDivisions({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const parsed = z.array(divisionDtoSchema).safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return parsed.data.map((item) => ({
        id: item.id,
        name: item.name,
      }));
    },

    async listClassroomCounts(
      signal?: AbortSignal,
    ): Promise<ScopedDivisionClassroomCounts> {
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
      const parsed = z.array(classroomDivisionRefSchema).safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      const countsByDivision: Record<string, number> = {};
      for (const item of parsed.data) {
        countsByDivision[item.divisionId] =
          (countsByDivision[item.divisionId] ?? 0) + 1;
      }
      return {
        countsByDivision,
        scopeMarker,
      };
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
