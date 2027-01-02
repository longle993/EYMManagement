import { z } from "zod";
import {
  requireYearScopeMarker,
  type WebAccessSession,
} from "@/features/access";
import type { Catechist } from "@/features/catechists/catechistsTypes";
import type { Division } from "@/features/divisions/divisionTypes";
import { getApiCatalogAcademicYears } from "@/services/generated/academic-years/academic-years";
import {
  deleteApiCatalogAcademicYearsByAcademicYearIdCatechistAssignmentsByClassroomIdByCatechistId,
  getApiCatalogAcademicYearsByAcademicYearIdCatechistAssignments,
  getApiCatalogAcademicYearsByAcademicYearIdCatechistAssignmentsPaged,
  getApiCatalogCatechistAssignments,
  postApiCatalogAcademicYearsByAcademicYearIdCatechistAssignments,
} from "@/services/generated/catechist-assignments/catechist-assignments";
import { getApiCatalogCatechists } from "@/services/generated/catechists/catechists";
import { getApiCatalogClassrooms } from "@/services/generated/classrooms/classrooms";
import { getApiCatalogDivisions } from "@/services/generated/divisions/divisions";
import type { CatechistAssignmentDto } from "@/services/generated/models/catechistAssignmentDto";
import type { GetApiCatalogCatechistAssignmentsParams } from "@/services/generated/models/getApiCatalogCatechistAssignmentsParams";
import { HttpError, type HttpResponseMeta } from "@/services/http";
import { catechistAssignmentDraftSchema } from "./catechistAssignmentSchema";
import {
  CatechistAssignmentRuleError,
  type CatechistAssignmentCollectionFilter,
  type CatechistAssignmentDraft,
  type CatechistAssignmentId,
  type CatechistAssignmentKey,
  type CatechistAssignmentListResult,
  type CatechistAssignmentsLiveService,
  type LiveCatechistAssignment,
  type ScopedAssignmentAcademicYearsResult,
  type ScopedAssignmentClassroomsResult,
} from "./catechistAssignmentTypes";

const assignmentKeySchema = z.object({
  academicYearId: z.uuid(),
  classroomId: z.uuid(),
  catechistId: z.uuid(),
});

const assignmentListSchema = z.array(assignmentKeySchema);

const assignmentPageSchema = z.object({
  items: assignmentListSchema,
  page: z.coerce.number().int().positive(),
  pageSize: z.coerce.number().int().positive(),
  totalCount: z.coerce.number().int().nonnegative(),
});

const academicYearItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  isCurrent: z.boolean(),
});

const classroomItemSchema = z.object({
  id: z.uuid(),
  academicYearId: z.uuid(),
  classCode: z.string(),
  name: z.string(),
  divisionId: z.uuid(),
});

const divisionItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});

const catechistItemSchema = z.object({
  id: z.uuid(),
  saintName: z.string().nullable(),
  surnameAndMiddleName: z.string(),
  givenName: z.string(),
  dateOfBirth: z.iso.date(),
});

export function createCatechistAssignmentId(
  key: CatechistAssignmentKey,
): CatechistAssignmentId {
  return `${key.academicYearId}:${key.classroomId}:${key.catechistId}`;
}

function toLiveAssignment(
  dto: CatechistAssignmentDto,
): LiveCatechistAssignment {
  return {
    id: createCatechistAssignmentId(dto),
    academicYearId: dto.academicYearId,
    classroomId: dto.classroomId,
    catechistId: dto.catechistId,
  };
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

function normalizeOptionalId(value?: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function classifyWriteError(error: unknown): Error {
  if (error instanceof HttpError) {
    if (error.problemCode === "duplicate_assignment") {
      return new CatechistAssignmentRuleError(
        "Giáo lý viên này đã được phân công vào lớp đã chọn.",
        "catechistId",
      );
    }
    if (error.problemCode === "resource_not_found") {
      return new CatechistAssignmentRuleError(
        "Năm học, lớp học hoặc giáo lý viên không còn tồn tại.",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new CatechistAssignmentRuleError(
        "Bạn không có quyền phân công giáo lý viên.",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new CatechistAssignmentRuleError(
        "Thông tin phân công không hợp lệ.",
      );
    }
    return error;
  }
  return error instanceof Error
    ? error
    : new Error("Không thể lưu phân công giáo lý viên.");
}

function classifyDeleteError(error: unknown): Error {
  if (error instanceof HttpError) {
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new CatechistAssignmentRuleError(
        "Phân công giáo lý viên không còn tồn tại.",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new CatechistAssignmentRuleError(
        "Bạn không có quyền gỡ phân công giáo lý viên.",
      );
    }
    return error;
  }
  return error instanceof Error
    ? error
    : new Error("Không thể gỡ phân công giáo lý viên.");
}

export function createCatechistAssignmentsLiveService(
  session: WebAccessSession,
): CatechistAssignmentsLiveService {
  return {
    async page(academicYearId, filter, paging, signal) {
      const classroomId = normalizeOptionalId(filter.classroomId);
      const catechistId = normalizeOptionalId(filter.catechistId);
      let rawMarker: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogAcademicYearsByAcademicYearIdCatechistAssignmentsPaged(
          academicYearId,
          {
            page: paging.page,
            pageSize: paging.pageSize,
            ...(classroomId ? { classroomId } : {}),
            ...(catechistId ? { catechistId } : {}),
          },
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
            onResponseMeta: (meta) => {
              rawMarker = meta.headers.yearScope;
            },
          },
        ),
      );
      const parsed = assignmentPageSchema.safeParse(raw);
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
        items: parsed.data.items.map(toLiveAssignment),
        page: parsed.data.page,
        pageSize: paging.pageSize,
        totalCount: parsed.data.totalCount,
        scopeMarker: requireYearScopeMarker(rawMarker),
      };
    },

    async list(
      filter?: CatechistAssignmentCollectionFilter,
      signal?: AbortSignal,
    ): Promise<CatechistAssignmentListResult> {
      const academicYearId = normalizeOptionalId(filter?.academicYearId);
      const classroomId = normalizeOptionalId(filter?.classroomId);
      const catechistId = normalizeOptionalId(filter?.catechistId);
      const params: GetApiCatalogCatechistAssignmentsParams | undefined =
        classroomId || catechistId
          ? {
              ...(classroomId ? { classroomId } : {}),
              ...(catechistId ? { catechistId } : {}),
            }
          : undefined;

      let responseMeta: HttpResponseMeta | undefined;
      const raw = await session.withToken((token, sessionSignal) => {
        responseMeta = undefined;
        const options = {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta: HttpResponseMeta) => {
            responseMeta = meta;
          },
        };
        if (academicYearId) {
          return getApiCatalogAcademicYearsByAcademicYearIdCatechistAssignments(
            academicYearId,
            params,
            options,
          );
        }
        return getApiCatalogCatechistAssignments(params, options);
      });

      const scopeMarker = requireYearScopeMarker(
        responseMeta?.headers?.yearScope,
      );
      const parsed = assignmentListSchema.safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }

      return {
        items: parsed.data.map(toLiveAssignment),
        scopeMarker,
        yearScopeMarker: scopeMarker,
        ...(responseMeta ? { responseMeta } : {}),
      };
    },

    async listAcademicYears(
      signal?: AbortSignal,
    ): Promise<ScopedAssignmentAcademicYearsResult> {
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
      const parsed = z.array(academicYearItemSchema).safeParse(raw);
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

    async listClassrooms(
      signal?: AbortSignal,
    ): Promise<ScopedAssignmentClassroomsResult> {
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
      const parsed = z.array(classroomItemSchema).safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return {
        items: parsed.data.map((item) => ({
          id: item.id,
          academicYearId: item.academicYearId,
          classCode: item.classCode,
          name: item.name,
          divisionId: item.divisionId,
        })),
        scopeMarker,
      };
    },

    async listDivisions(signal?: AbortSignal): Promise<readonly Division[]> {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogDivisions(undefined, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const parsed = z.array(divisionItemSchema).safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return parsed.data.map((item) => ({
        id: item.id,
        name: item.name,
      }));
    },

    async listCatechists(signal?: AbortSignal): Promise<readonly Catechist[]> {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechists({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const parsed = z.array(catechistItemSchema).safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return parsed.data.map((item) => ({
        id: item.id,
        saintName: item.saintName ?? "",
        surnameAndMiddleName: item.surnameAndMiddleName,
        givenName: item.givenName,
        dateOfBirth: item.dateOfBirth,
      }));
    },

    async create(
      input: CatechistAssignmentDraft,
      signal?: AbortSignal,
    ): Promise<LiveCatechistAssignment> {
      const parsed = catechistAssignmentDraftSchema.parse(input);
      try {
        await session.withToken((token, sessionSignal) =>
          postApiCatalogAcademicYearsByAcademicYearIdCatechistAssignments(
            parsed.academicYearId,
            {
              classroomId: parsed.classroomId,
              catechistId: parsed.catechistId,
            },
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
      } catch (error) {
        throw classifyWriteError(error);
      }
      return toLiveAssignment({
        academicYearId: parsed.academicYearId,
        classroomId: parsed.classroomId,
        catechistId: parsed.catechistId,
      });
    },

    async remove(
      key: CatechistAssignmentKey,
      signal?: AbortSignal,
    ): Promise<void> {
      const parsed = assignmentKeySchema.safeParse(key);
      if (!parsed.success) {
        throw new HttpError("request", 400, "validation_failed");
      }
      try {
        await session.withToken((token, sessionSignal) =>
          deleteApiCatalogAcademicYearsByAcademicYearIdCatechistAssignmentsByClassroomIdByCatechistId(
            parsed.data.academicYearId,
            parsed.data.classroomId,
            parsed.data.catechistId,
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );
      } catch (error) {
        throw classifyDeleteError(error);
      }
    },
  };
}
