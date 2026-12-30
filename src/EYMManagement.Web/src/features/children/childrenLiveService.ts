import type { WebAccessSession } from "@/features/access";
import {
  deleteApiCatalogChildrenById,
  getApiCatalogChildrenById,
  postApiCatalogChildren,
  postApiCatalogChildrenBulkDelete,
  putApiCatalogChildrenById,
} from "@/services/generated/children/children";
import {
  getApiCatalogChildrenExportTemplates,
  getApiCatalogChildrenExportTemplatesByTemplateIdWorkbook,
} from "@/services/generated/children-export/children-export";
import {
  getApiCatalogChildrenImportTemplates,
  getApiCatalogChildrenImportTemplatesByTemplateIdBlank,
  postApiCatalogChildrenImportTemplatesByTemplateIdConfirm,
  postApiCatalogChildrenImportTemplatesByTemplateIdPreview,
} from "@/services/generated/children-import/children-import";
import type { ChildDto } from "@/services/generated/models/childDto";
import type { GetApiCatalogChildrenPagedParams } from "@/services/generated/models/getApiCatalogChildrenPagedParams";
import { HttpError, WORKBOOK_TIMEOUT_MS } from "@/services/http";
import { readChildrenContractPage } from "./childrenContractService";
import { liveChildDraftSchema } from "./childrenSchema";
import {
  ChildBulkDeleteError,
  type ChildImportConfirmResult,
  type ChildImportPreviewResult,
  type ChildListQuery,
  type ChildrenLiveService,
  type DownloadedWorkbook,
  type LiveChild,
  type LiveChildDraft,
  type PageSize,
  type SelectedChildIds,
} from "./childrenTypes";

const MAX_BULK_DELETE_IDS = 100;

function formatChildFullName(dto: {
  saintName?: string | null;
  surnameAndMiddleName: string;
  givenName: string;
}): string {
  return [dto.saintName?.trim(), dto.surnameAndMiddleName.trim(), dto.givenName.trim()]
    .filter(Boolean)
    .join(" ");
}

function toLiveChild(dto: ChildDto): LiveChild {
  return {
    id: dto.id,
    saintName: dto.saintName ?? "",
    surnameAndMiddleName: dto.surnameAndMiddleName,
    givenName: dto.givenName,
    dateOfBirth: dto.dateOfBirth,
    parentPhone: dto.parentPhone ?? "",
    fullName: formatChildFullName(dto),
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

function classifyBulkDeleteError(error: unknown): ChildBulkDeleteError {
  if (error instanceof ChildBulkDeleteError) return error;
  if (error instanceof HttpError) {
    if (
      error.status === 500 &&
      error.headers?.bulkDeleteOutcome === "rolled-back"
    ) {
      return new ChildBulkDeleteError(
        "rolled-back",
        "Không thể xóa do sự cố máy chủ; giao dịch đã được hoàn tác và chưa có thiếu nhi nào bị xóa. Bạn có thể thử lại.",
      );
    }
    if (error.status === 409 && error.problemCode === "resource_in_use") {
      return new ChildBulkDeleteError(
        "in-use",
        "Không thể xóa vì có thiếu nhi đang được liên kết với phân công hoặc dữ liệu lớp học hiện có.",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new ChildBulkDeleteError(
        "not-found",
        "Một hoặc nhiều thiếu nhi đã chọn không còn tồn tại. Danh sách sẽ được cập nhật lại.",
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new ChildBulkDeleteError(
        "forbidden",
        "Bạn không có quyền xóa thiếu nhi.",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new ChildBulkDeleteError(
        "validation",
        "Danh sách thiếu nhi cần xóa không hợp lệ.",
      );
    }
  }
  return new ChildBulkDeleteError(
    "uncertain",
    "Không nhận được xác nhận từ máy chủ sau khi gửi yêu cầu xóa. Hệ thống đang tải lại danh sách thực tế để đối chiếu.",
  );
}

export function mapChildWorkbookError(error: unknown): string {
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

export function createChildrenLiveService(
  session: WebAccessSession,
): ChildrenLiveService {
  return {
    async list(query: ChildListQuery, signal: AbortSignal) {
      const params: GetApiCatalogChildrenPagedParams = {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.q ? { q: query.q } : {}),
        ...(query.bornFrom ? { bornFrom: query.bornFrom } : {}),
        ...(query.bornTo ? { bornTo: query.bornTo } : {}),
        ...(query.sort ? { sort: query.sort } : {}),
      };
      const page = await session.withToken((token, sessionSignal) =>
        readChildrenContractPage(params, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return {
        items: page.items.map(toLiveChild),
        page: page.page,
        pageSize: page.pageSize as PageSize,
        totalCount: page.totalCount,
      };
    },

    async get(id, signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogChildrenById(id, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      if (!raw || raw.id !== id) {
        throw new HttpError("invalid-response");
      }
      return toLiveChild(raw);
    },

    async create(input: LiveChildDraft) {
      const parsed = liveChildDraftSchema.parse(input);
      const created = await session.withToken((token, signal) =>
        postApiCatalogChildren(
          {
            saintName: parsed.saintName || null,
            surnameAndMiddleName: parsed.surnameAndMiddleName,
            givenName: parsed.givenName,
            dateOfBirth: parsed.dateOfBirth,
            parentPhone: parsed.parentPhone || null,
          },
          { bearerToken: token, signal },
        ),
      );
      return toLiveChild(created);
    },

    async update(id, input: LiveChildDraft) {
      const parsed = liveChildDraftSchema.parse(input);
      const updated = await session.withToken((token, signal) =>
        putApiCatalogChildrenById(
          id,
          {
            saintName: parsed.saintName || null,
            surnameAndMiddleName: parsed.surnameAndMiddleName,
            givenName: parsed.givenName,
            dateOfBirth: parsed.dateOfBirth,
            parentPhone: parsed.parentPhone || null,
          },
          { bearerToken: token, signal },
        ),
      );
      return toLiveChild(updated);
    },

    async deleteSelected(ids: SelectedChildIds) {
      if (ids.length < 1 || ids.length > MAX_BULK_DELETE_IDS) {
        throw new ChildBulkDeleteError(
          "validation",
          `Chỉ có thể xóa từ 1 đến ${MAX_BULK_DELETE_IDS} thiếu nhi mỗi lần.`,
        );
      }
      try {
        await session.withToken((token, signal) =>
          ids.length === 1
            ? deleteApiCatalogChildrenById(ids[0], { bearerToken: token, signal })
            : postApiCatalogChildrenBulkDelete(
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
        getApiCatalogChildrenImportTemplates({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return res.items;
    },

    async downloadBlankTemplate(
      templateId: string,
      signal?: AbortSignal,
    ): Promise<DownloadedWorkbook> {
      let contentDisposition: string | undefined;
      const blob = await session.withToken((token, sessionSignal) =>
        getApiCatalogChildrenImportTemplatesByTemplateIdBlank(templateId, {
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
        filename: parseFilename(contentDisposition, `mau-thieu-nhi-${templateId}.xlsx`),
      };
    },

    async previewImport(
      templateId: string,
      file: Blob,
      mode?: string,
      signal?: AbortSignal,
    ): Promise<ChildImportPreviewResult> {
      const report = await session.withToken((token, sessionSignal) =>
        postApiCatalogChildrenImportTemplatesByTemplateIdPreview(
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
    ): Promise<ChildImportConfirmResult> {
      const outcome = await session.withToken((token, sessionSignal) =>
        postApiCatalogChildrenImportTemplatesByTemplateIdConfirm(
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

    async exportWorkbook(signal?: AbortSignal): Promise<DownloadedWorkbook> {
      const templates = await session.withToken((token, sessionSignal) =>
        getApiCatalogChildrenExportTemplates({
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
        getApiCatalogChildrenExportTemplatesByTemplateIdWorkbook(selected.id, {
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
        filename: parseFilename(contentDisposition, "thieu-nhi.xlsx"),
      };
    },
  };
}
