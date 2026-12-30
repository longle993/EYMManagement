import { z } from "zod";
import type { WebAccessSession } from "@/features/access";
import {
  deleteApiCatalogCatechistsById,
  getApiCatalogCatechistsById,
  getApiCatalogCatechistsPaged,
  postApiCatalogCatechists,
  postApiCatalogCatechistsBulkDelete,
  putApiCatalogCatechistsById,
} from "@/services/generated/catechists/catechists";
import {
  getApiCatalogCatechistsExportTemplates,
  getApiCatalogCatechistsExportTemplatesByTemplateIdWorkbook,
} from "@/services/generated/catechists-export/catechists-export";
import {
  getApiCatalogCatechistsImportTemplates,
  getApiCatalogCatechistsImportTemplatesByTemplateIdBlank,
  postApiCatalogCatechistsImportTemplatesByTemplateIdConfirm,
  postApiCatalogCatechistsImportTemplatesByTemplateIdPreview,
} from "@/services/generated/catechists-import/catechists-import";
import type { CatechistDto } from "@/services/generated/models/catechistDto";
import type { GetApiCatalogCatechistsPagedParams } from "@/services/generated/models/getApiCatalogCatechistsPagedParams";
import { HttpError, WORKBOOK_TIMEOUT_MS } from "@/services/http";
import { catechistDraftSchema } from "./catechistsSchema";
import {
  CatechistBulkDeleteError,
  type Catechist,
  type CatechistDraft,
  type CatechistImportConfirmResult,
  type CatechistImportPreviewResult,
  type CatechistListQuery,
  type CatechistLookupApi,
  type CatechistLookupOption,
  type CatechistPageSize,
  type CatechistsLiveService,
  type DownloadedCatechistWorkbook,
  type SelectedCatechistIds,
} from "./catechistsTypes";

const MAX_BULK_DELETE_IDS = 100;

const unsignedInteger = z.union([
  z.number().int().nonnegative(),
  z
    .string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .pipe(z.number().int().nonnegative()),
]);

const catechistItemSchema = z.object({
  id: z.uuid(),
  saintName: z.string().nullable(),
  surnameAndMiddleName: z.string(),
  givenName: z.string(),
  dateOfBirth: z.iso.date(),
});

const pageSchema = z.object({
  items: z.array(catechistItemSchema),
  page: unsignedInteger.refine((page) => page > 0),
  pageSize: unsignedInteger.refine((pageSize) => pageSize > 0),
  totalCount: unsignedInteger,
});

export function formatCatechistFullName(
  catechist: Pick<Catechist, "saintName" | "surnameAndMiddleName" | "givenName">,
): string {
  return [
    catechist.saintName,
    catechist.surnameAndMiddleName,
    catechist.givenName,
  ]
    .filter(Boolean)
    .join(" ");
}

function toCatechistLookupOption(catechist: Catechist): CatechistLookupOption {
  return {
    id: catechist.id,
    fullName: formatCatechistFullName(catechist),
    dateOfBirth: catechist.dateOfBirth,
  };
}

function toCatechist(dto: CatechistDto): Catechist {
  return {
    id: dto.id,
    saintName: dto.saintName ?? "",
    surnameAndMiddleName: dto.surnameAndMiddleName,
    givenName: dto.givenName,
    dateOfBirth: dto.dateOfBirth,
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

function classifyBulkDeleteError(error: unknown): CatechistBulkDeleteError {
  if (error instanceof CatechistBulkDeleteError) return error;
  if (error instanceof HttpError) {
    if (
      error.status === 500 &&
      error.headers?.bulkDeleteOutcome === "rolled-back"
    ) {
      return new CatechistBulkDeleteError(
        "rolled-back",
        "Không thể xóa do sự cố máy chủ; giao dịch đã được hoàn tác và chưa có giáo lý viên nào bị xóa. Bạn có thể thử lại.",
      );
    }
    if (error.status === 409 && error.problemCode === "resource_in_use") {
      return new CatechistBulkDeleteError(
        "in-use",
        "Không thể xóa vì có giáo lý viên đang được phân công lớp học. Vui lòng gỡ các phân công liên quan trước khi xóa.",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new CatechistBulkDeleteError(
        "not-found",
        "Một hoặc nhiều giáo lý viên đã chọn không còn tồn tại. Danh sách sẽ được cập nhật lại.",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new CatechistBulkDeleteError(
        "forbidden",
        "Bạn không có quyền xóa giáo lý viên.",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new CatechistBulkDeleteError(
        "validation",
        "Danh sách giáo lý viên cần xóa không hợp lệ.",
      );
    }
  }
  return new CatechistBulkDeleteError(
    "uncertain",
    "Không nhận được xác nhận từ máy chủ sau khi gửi yêu cầu xóa. Hệ thống đang tải lại danh sách thực tế để đối chiếu.",
  );
}

export function mapCatechistWorkbookError(error: unknown): string {
  if (error instanceof HttpError) {
    switch (error.problemCode) {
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

export function createCatechistsLiveService(
  session: WebAccessSession,
): CatechistsLiveService {
  return {
    async list(query: CatechistListQuery, signal: AbortSignal) {
      const params: GetApiCatalogCatechistsPagedParams = {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.q ? { q: query.q } : {}),
        ...(query.bornFrom ? { bornFrom: query.bornFrom } : {}),
        ...(query.bornTo ? { bornTo: query.bornTo } : {}),
        ...(query.sort ? { sort: query.sort } : {}),
      };
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistsPaged(params, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const parsed = pageSchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.items.length > parsed.data.pageSize ||
        parsed.data.items.length > parsed.data.totalCount
      ) {
        throw new HttpError("invalid-response");
      }
      return {
        items: parsed.data.items.map(toCatechist),
        page: parsed.data.page,
        pageSize: parsed.data.pageSize as CatechistPageSize,
        totalCount: parsed.data.totalCount,
      };
    },

    async create(input: CatechistDraft) {
      const parsed = catechistDraftSchema.parse(input);
      const created = await session.withToken((token, signal) =>
        postApiCatalogCatechists(
          {
            saintName: parsed.saintName || null,
            surnameAndMiddleName: parsed.surnameAndMiddleName,
            givenName: parsed.givenName,
            dateOfBirth: parsed.dateOfBirth,
          },
          { bearerToken: token, signal },
        ),
      );
      return toCatechist(created);
    },

    async update(id, input: CatechistDraft) {
      const parsed = catechistDraftSchema.parse(input);
      const updated = await session.withToken((token, signal) =>
        putApiCatalogCatechistsById(
          id,
          {
            saintName: parsed.saintName || null,
            surnameAndMiddleName: parsed.surnameAndMiddleName,
            givenName: parsed.givenName,
            dateOfBirth: parsed.dateOfBirth,
          },
          { bearerToken: token, signal },
        ),
      );
      return toCatechist(updated);
    },

    async deleteSelected(ids: SelectedCatechistIds) {
      if (ids.length < 1 || ids.length > MAX_BULK_DELETE_IDS) {
        throw new CatechistBulkDeleteError(
          "validation",
          `Chỉ có thể xóa từ 1 đến ${MAX_BULK_DELETE_IDS} giáo lý viên mỗi lần.`,
        );
      }
      try {
        await session.withToken((token, signal) =>
          ids.length === 1
            ? deleteApiCatalogCatechistsById(ids[0], { bearerToken: token, signal })
            : postApiCatalogCatechistsBulkDelete(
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
        getApiCatalogCatechistsImportTemplates({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return res.items;
    },

    async downloadBlankTemplate(
      templateId: string,
      signal?: AbortSignal,
    ): Promise<DownloadedCatechistWorkbook> {
      let contentDisposition: string | undefined;
      const blob = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistsImportTemplatesByTemplateIdBlank(templateId, {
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
          `mau-giao-ly-vien-${templateId}.xlsx`,
        ),
      };
    },

    async previewImport(
      templateId: string,
      file: Blob,
      mode?: string,
      signal?: AbortSignal,
    ): Promise<CatechistImportPreviewResult> {
      const report = await session.withToken((token, sessionSignal) =>
        postApiCatalogCatechistsImportTemplatesByTemplateIdPreview(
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
    ): Promise<CatechistImportConfirmResult> {
      const outcome = await session.withToken((token, sessionSignal) =>
        postApiCatalogCatechistsImportTemplatesByTemplateIdConfirm(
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
      signal?: AbortSignal,
    ): Promise<DownloadedCatechistWorkbook> {
      const templates = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistsExportTemplates({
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
      const blob = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistsExportTemplatesByTemplateIdWorkbook(
          selected.id,
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
            timeoutMs: WORKBOOK_TIMEOUT_MS,
            onResponseMeta: (meta) => {
              contentDisposition = meta.headers.contentDisposition;
            },
          },
        ),
      );
      return {
        blob,
        filename: parseFilename(contentDisposition, "giao-ly-vien.xlsx"),
      };
    },
  };
}

export function createCatechistLookupApi(
  session: WebAccessSession,
): CatechistLookupApi {
  return {
    async search(params, signal) {
      if (!session.hasPermission("CATECHIST:VIEW")) {
        throw new HttpError("forbidden", 403, "forbidden");
      }
      const queryParams: GetApiCatalogCatechistsPagedParams = {
        page: params.page,
        pageSize: params.pageSize,
        ...(params.q?.trim() ? { q: params.q.trim() } : {}),
      };
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistsPaged(queryParams, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const parsed = pageSchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.items.length > parsed.data.pageSize ||
        parsed.data.items.length > parsed.data.totalCount
      ) {
        throw new HttpError("invalid-response");
      }
      return {
        items: parsed.data.items.map((dto) =>
          toCatechistLookupOption(toCatechist(dto)),
        ),
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
        totalCount: parsed.data.totalCount,
      };
    },

    async getById(id, signal) {
      if (!session.hasPermission("CATECHIST:VIEW")) {
        return null;
      }
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getApiCatalogCatechistsById(id, {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );
        const parsed = catechistItemSchema.safeParse(raw);
        if (!parsed.success) {
          throw new HttpError("invalid-response");
        }
        return toCatechistLookupOption(toCatechist(parsed.data));
      } catch (error) {
        if (
          error instanceof HttpError &&
          (error.status === 404 || error.kind === "not-found")
        ) {
          return null;
        }
        throw error;
      }
    },
  };
}
