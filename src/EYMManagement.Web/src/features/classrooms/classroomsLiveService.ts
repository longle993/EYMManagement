import { z } from "zod";
import {
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  requireYearScopeMarker,
  YearScopeError,
  type WebAccessSession,
} from "@/features/access";
import type { Division } from "@/features/divisions/divisionTypes";
import { getApiCatalogAcademicYears } from "@/services/generated/academic-years/academic-years";
import {
  deleteApiCatalogClassroomsById,
  getApiCatalogClassrooms,
  getApiCatalogClassroomsById,
  getApiCatalogClassroomsPaged,
  postApiCatalogClassrooms,
  postApiCatalogClassroomsBulkDelete,
  putApiCatalogClassroomsById,
} from "@/services/generated/classrooms/classrooms";
import {
  getApiCatalogClassroomsExportTemplates,
  getApiCatalogClassroomsExportTemplatesByTemplateIdWorkbook,
} from "@/services/generated/classrooms-export/classrooms-export";
import {
  getApiCatalogClassroomsImportTemplates,
  getApiCatalogClassroomsImportTemplatesByTemplateIdBlank,
  postApiCatalogClassroomsImportTemplatesByTemplateIdConfirm,
  postApiCatalogClassroomsImportTemplatesByTemplateIdPreview,
} from "@/services/generated/classrooms-import/classrooms-import";
import { getApiCatalogDivisions } from "@/services/generated/divisions/divisions";
import type { ClassroomDto } from "@/services/generated/models/classroomDto";
import type { GetApiCatalogClassroomsPagedParams } from "@/services/generated/models/getApiCatalogClassroomsPagedParams";
import { HttpError, WORKBOOK_TIMEOUT_MS } from "@/services/http";
import { classroomDraftSchema } from "./classroomsSchema";
import {
  ClassroomBulkDeleteError,
  ClassroomRuleError,
  type ClassroomDraft,
  type ClassroomImportConfirmResult,
  type ClassroomImportPreviewResult,
  type ClassroomListQuery,
  type ClassroomPageSize,
  type ClassroomsLiveService,
  type DownloadedClassroomWorkbook,
  type LiveClassroomRecord,
  type ScopedAcademicYearsResult,
  type SelectedClassroomIds,
} from "./classroomsTypes";

const MAX_BULK_DELETE_IDS = 100;

const unsignedInteger = z.union([
  z.number().int().nonnegative(),
  z
    .string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .pipe(z.number().int().nonnegative()),
]);

const classroomItemSchema = z.object({
  id: z.uuid(),
  academicYearId: z.uuid(),
  classCode: z.string(),
  name: z.string(),
  divisionId: z.uuid(),
});

const academicYearItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  isCurrent: z.boolean(),
});

const divisionItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});

const pageSchema = z.object({
  items: z.array(classroomItemSchema),
  page: unsignedInteger.refine((page) => page > 0),
  pageSize: unsignedInteger.refine((pageSize) => pageSize > 0),
  totalCount: unsignedInteger,
});

function toLiveClassroom(dto: ClassroomDto): LiveClassroomRecord {
  return {
    id: dto.id,
    academicYearId: dto.academicYearId,
    classCode: dto.classCode,
    name: dto.name,
    divisionId: dto.divisionId,
  };
}

function toNumber(value: number | string): number {
  return typeof value === "number" ? value : Number(value);
}

function parseFilename(
  contentDisposition: string | undefined,
  fallback: string,
): string {
  if (!contentDisposition) return fallback;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return fallback;
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return plainMatch?.[1]?.trim() || fallback;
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

function classifyBulkDeleteError(error: unknown): ClassroomBulkDeleteError {
  if (error instanceof ClassroomBulkDeleteError) return error;
  if (error instanceof HttpError) {
    if (
      error.status === 500 &&
      error.headers?.bulkDeleteOutcome === "rolled-back"
    ) {
      return new ClassroomBulkDeleteError(
        "rolled-back",
        "Không thể xóa do sự cố máy chủ; giao dịch đã được hoàn tác và chưa có lớp học nào bị xóa. Bạn có thể thử lại.",
      );
    }
    if (error.status === 409 && error.problemCode === "resource_in_use") {
      return new ClassroomBulkDeleteError(
        "in-use",
        "Không thể xóa vì có lớp học đang được phân công giáo lý viên hoặc đang có dữ liệu liên kết. Vui lòng gỡ các phân công liên quan trước khi xóa.",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new ClassroomBulkDeleteError(
        "not-found",
        "Một hoặc nhiều lớp học đã chọn không còn tồn tại. Danh sách sẽ được cập nhật lại.",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new ClassroomBulkDeleteError(
        "forbidden",
        "Bạn không có quyền xóa lớp học.",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new ClassroomBulkDeleteError(
        "validation",
        "Danh sách lớp học cần xóa không hợp lệ.",
      );
    }
  }
  return new ClassroomBulkDeleteError(
    "uncertain",
    "Không nhận được xác nhận từ máy chủ sau khi gửi yêu cầu xóa. Hệ thống đang tải lại danh sách thực tế để đối chiếu.",
  );
}

function classifyWriteError(error: unknown): Error {
  if (error instanceof HttpError) {
    if (error.problemCode === "duplicate_class_code") {
      return new ClassroomRuleError(
        "Mã lớp đã tồn tại trong năm học này.",
        "classCode",
      );
    }
    if (error.problemCode === "resource_not_found") {
      return new ClassroomRuleError(
        "Lớp học hoặc dữ liệu tham chiếu không còn tồn tại.",
      );
    }
  }
  return error instanceof Error ? error : new Error("Không thể lưu lớp học.");
}

export function mapClassroomWorkbookError(error: unknown): string {
  if (error instanceof YearScopeError) {
    return error.message;
  }
  if (error instanceof HttpError) {
    switch (error.problemCode) {
      case "current_academic_year_not_selected":
        return MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE;
      case "unsupported_workbook_media_type":
      case "unsupported_media_type":
        return "Tệp không đúng định dạng Excel (.xlsx).";
      case "workbook_too_large":
        return "Tệp Excel vượt quá dung lượng cho phép.";
      case "import_preview_stale":
        return "Bản xem trước đã hết hạn hoặc không khớp tệp. Vui lòng chọn lại tệp để xem trước.";
      case "import_preview_required":
        return "Cần xem trước hợp lệ trước khi xác nhận nhập.";
      case "invalid_excel_request":
        return "Yêu cầu xử lý tệp Excel không hợp lệ.";
      case "template_not_found":
        return "Không tìm thấy mẫu Excel tương ứng.";
      case "export_capacity_exceeded":
        return "Số lượng bản ghi vượt quá giới hạn xuất Excel.";
      case "excel_busy":
      case "storage_busy":
        return "Hệ thống đang bận xử lý tệp Excel. Vui lòng thử lại sau.";
      case "forbidden":
        return "Bạn không có quyền thực hiện thao tác Excel này.";
      default:
        break;
    }
    if (error.kind === "forbidden" || error.status === 403) {
      return "Bạn không có quyền thực hiện thao tác Excel này.";
    }
  }
  return "Không thể xử lý tệp Excel. Vui lòng thử lại.";
}

export function createClassroomsLiveService(
  session: WebAccessSession,
): ClassroomsLiveService {
  async function get(id: string, signal?: AbortSignal) {
    const raw = await session.withToken((token, sessionSignal) =>
      getApiCatalogClassroomsById(id, { bearerToken: token, signal: combineSignals(signal, sessionSignal) }),
    );
    const result = classroomItemSchema.safeParse(raw);
    if (!result.success || result.data.id !== id) throw new HttpError("invalid-response");
    return result.data;
  }

  async function verifyTargets(ids: readonly string[]) {
    const before = session.state();
    await Promise.all(ids.map((id) => get(id)));
    const after = session.state();
    if (before.generation !== after.generation || before.accessRevision !== after.accessRevision) {
      throw new YearScopeError("scope-mismatch");
    }
  }

  return {
    async list(query: ClassroomListQuery, signal: AbortSignal) {
      const params: GetApiCatalogClassroomsPagedParams = {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.q ? { q: query.q } : {}),
        ...(query.academicYearId
          ? { academicYearId: query.academicYearId }
          : {}),
        ...(query.divisionId ? { divisionId: query.divisionId } : {}),
        ...(query.sort ? { sort: query.sort } : {}),
      };
      let rawYearScope: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsPaged(params, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => {
            rawYearScope = meta.headers.yearScope;
          },
        }),
      );
      const scopeMarker = requireYearScopeMarker(rawYearScope);
      const parsed = pageSchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.items.length > parsed.data.pageSize ||
        parsed.data.items.length > parsed.data.totalCount
      ) {
        throw new HttpError("invalid-response");
      }
      return {
        items: parsed.data.items.map(toLiveClassroom),
        page: parsed.data.page,
        pageSize: parsed.data.pageSize as ClassroomPageSize,
        totalCount: parsed.data.totalCount,
        scopeMarker,
      };
    },

    get,

    async listAllForCounts(signal) {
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
      const parsed = z.array(classroomItemSchema).safeParse(raw);
      if (!parsed.success) throw new HttpError("invalid-response");
      const items = parsed.data.map(toLiveClassroom);
      const countsByAcademicYear: Record<string, number> = {};
      const countsByDivision: Record<string, number> = {};
      for (const item of items) {
        countsByAcademicYear[item.academicYearId] =
          (countsByAcademicYear[item.academicYearId] ?? 0) + 1;
        countsByDivision[item.divisionId] =
          (countsByDivision[item.divisionId] ?? 0) + 1;
      }
      return {
        items,
        totalCount: items.length,
        countsByAcademicYear,
        countsByDivision,
        scopeMarker: requireYearScopeMarker(marker),
      };
    },

    async count(filters, signal) {
      let marker: string | undefined;
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsPaged({ page: 1, pageSize: 1, ...filters }, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          onResponseMeta: (meta) => { marker = meta.headers.yearScope; },
        }),
      );
      const parsed = pageSchema.safeParse(raw);
      if (!parsed.success || parsed.data.page !== 1 || parsed.data.pageSize !== 1 ||
        parsed.data.items.length > Math.min(1, parsed.data.totalCount)) {
        throw new HttpError("invalid-response");
      }
      return { totalCount: parsed.data.totalCount, scopeMarker: requireYearScopeMarker(marker) };
    },

    async listAcademicYears(
      signal?: AbortSignal,
    ): Promise<ScopedAcademicYearsResult> {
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

    async create(input: ClassroomDraft) {
      const parsed = classroomDraftSchema.parse(input);
      try {
        const created = await session.withToken((token, signal) =>
          postApiCatalogClassrooms(
            {
              academicYearId: parsed.academicYearId,
              classCode: parsed.classCode,
              name: parsed.name,
              divisionId: parsed.division,
            },
            { bearerToken: token, signal },
          ),
        );
        return toLiveClassroom(created);
      } catch (error) {
        throw classifyWriteError(error);
      }
    },

    async update(id, input: ClassroomDraft) {
      const parsed = classroomDraftSchema.parse(input);
      try {
        await verifyTargets([id]);
        const updated = await session.withToken((token, signal) =>
          putApiCatalogClassroomsById(
            id,
            {
              name: parsed.name,
              divisionId: parsed.division,
            },
            { bearerToken: token, signal },
          ),
        );
        return toLiveClassroom(updated);
      } catch (error) {
        throw classifyWriteError(error);
      }
    },

    async deleteSelected(ids: SelectedClassroomIds) {
      if (ids.length < 1 || ids.length > MAX_BULK_DELETE_IDS) {
        throw new ClassroomBulkDeleteError(
          "validation",
          `Chỉ có thể xóa từ 1 đến ${MAX_BULK_DELETE_IDS} lớp học mỗi lần.`,
        );
      }
      try {
        await verifyTargets(ids);
        await session.withToken((token, signal) =>
          ids.length === 1
            ? deleteApiCatalogClassroomsById(ids[0], { bearerToken: token, signal })
            : postApiCatalogClassroomsBulkDelete(
            { ids: [...ids] },
            { bearerToken: token, signal },
          ),
        );
      } catch (error) {
        throw classifyBulkDeleteError(error);
      }
    },

    async listImportTemplates(signal?: AbortSignal) {
      const res = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsImportTemplates({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return res.items;
    },

    async downloadBlankTemplate(
      templateId: string,
      signal?: AbortSignal,
    ): Promise<DownloadedClassroomWorkbook> {
      let contentDisposition: string | undefined;
      const blob = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsImportTemplatesByTemplateIdBlank(templateId, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
          timeoutMs: WORKBOOK_TIMEOUT_MS,
          onResponseMeta: (meta) => {
            contentDisposition = meta.headers.contentDisposition;
          },
        }),
      );
      return {
        blob,
        filename: parseFilename(
          contentDisposition,
          `mau-lop-hoc-${templateId}.xlsx`,
        ),
      };
    },

    async previewImport(
      templateId: string,
      file: Blob,
      mode?: string,
      signal?: AbortSignal,
    ): Promise<ClassroomImportPreviewResult> {
      const report = await session.withToken((token, sessionSignal) =>
        postApiCatalogClassroomsImportTemplatesByTemplateIdPreview(
          templateId,
          file,
          { report: "detailed", ...(mode ? { mode } : {}) },
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
            timeoutMs: WORKBOOK_TIMEOUT_MS,
          },
        ),
      );
      return {
        valid: report.valid,
        mode: report.mode,
        templateRevision: report.templateRevision,
        previewToken: report.previewToken,
        expiresAtUtc: report.expiresAtUtc,
        summary: {
          creates: toNumber(report.summary.creates),
          updates: toNumber(report.summary.updates),
          skips: toNumber(report.summary.skips),
          errors: toNumber(report.summary.errors),
          countsComplete: report.summary.countsComplete,
        },
        errors: (report.errors ?? []).map((issue) => ({
          row: issue.row === null ? null : toNumber(issue.row),
          column: issue.column,
          code: issue.code,
          message: issue.message,
        })),
      };
    },

    async confirmImport(
      templateId: string,
      file: Blob,
      previewToken: string,
      mode?: string,
      signal?: AbortSignal,
    ): Promise<ClassroomImportConfirmResult> {
      const outcome = await session.withToken((token, sessionSignal) =>
        postApiCatalogClassroomsImportTemplatesByTemplateIdConfirm(
          templateId,
          file,
          mode ? { mode } : undefined,
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
            timeoutMs: WORKBOOK_TIMEOUT_MS,
            headers: {
              "X-Import-Preview": previewToken,
            },
          },
        ),
      );
      return {
        created: toNumber(outcome.created),
        updated: toNumber(outcome.updated),
        skipped: toNumber(outcome.skipped),
      };
    },

    async exportWorkbook(
      academicYearId?: string | null,
      signal?: AbortSignal,
    ): Promise<DownloadedClassroomWorkbook> {
      const templates = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsExportTemplates({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const selected =
        templates.items.find((item) => item.isDefault) ?? templates.items[0];
      if (!selected) {
        throw new HttpError("not-found", 404, "template_not_found");
      }
      let contentDisposition: string | undefined;
      let rawYearScope: string | undefined;
      const blob = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassroomsExportTemplatesByTemplateIdWorkbook(
          selected.id,
          academicYearId ? { academicYearId } : undefined,
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
            timeoutMs: WORKBOOK_TIMEOUT_MS,
            onResponseMeta: (meta) => {
              contentDisposition = meta.headers.contentDisposition;
              rawYearScope = meta.headers.yearScope;
            },
          },
        ),
      );
      const scopeMarker = requireYearScopeMarker(rawYearScope);
      return {
        blob,
        filename: parseFilename(contentDisposition, "lop-hoc.xlsx"),
        scopeMarker,
      };
    },
  };
}
