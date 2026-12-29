import { z } from "zod";
import type { StandardPageSize } from "@/components/tables/TablePagination";
import type { WebAccessSession } from "@/features/access";
import {
  getApiAccessCatechistQrRoster,
  getApiAccessMeCatechistQr,
  getApiAccessMeCatechistQrImage,
} from "@/services/generated/access/access";
import {
  getApiCatalogCatechistQrByCatechistIdExport,
  getApiCatalogCatechistQrByCatechistIdImage,
  postApiCatalogCatechistQrByCatechistIdReissue,
  postApiCatalogCatechistQrExport,
  postApiCatalogCatechistQrIssue,
} from "@/services/generated/catechist-qr/catechist-qr";
import { HttpError, WORKBOOK_TIMEOUT_MS } from "@/services/http";

export const MAX_QR_BATCH_SIZE = 100;
export const QR_SELF_IMAGE_POLL_INTERVAL_MS = 5_000;

export const catechistQrPageSizes = [10, 25, 50, 100] as const;
export type CatechistQrPageSize = StandardPageSize;

export const catechistQrStatusFilters = ["all", "issued", "unissued"] as const;
export type CatechistQrStatusFilter = (typeof catechistQrStatusFilters)[number];

export interface CatechistQrListQuery {
  readonly q: string;
  readonly status: CatechistQrStatusFilter;
  readonly page: number;
  readonly pageSize: CatechistQrPageSize;
}

export interface CatechistQrRosterItem {
  readonly catechistId: string;
  readonly displayName: string;
  readonly issued: boolean;
}

export interface CatechistQrRosterPage {
  readonly items: CatechistQrRosterItem[];
  readonly page: number;
  readonly pageSize: CatechistQrPageSize;
  readonly totalCount: number;
}

export type CatechistQrIssueOutcome = "issued" | "skipped" | "failed";

export interface CatechistQrIssueResultItem {
  readonly catechistId: string;
  readonly outcome: CatechistQrIssueOutcome;
  readonly reason: string | null;
}

export interface CatechistQrIssueResponse {
  readonly results: CatechistQrIssueResultItem[];
}

export interface CatechistQrExportSkipItem {
  readonly catechistId: string;
  readonly displayName: string | null;
  readonly reason: string;
}

export interface CatechistQrGroupExportResult {
  readonly pdfBlob: Blob | null;
  readonly filename: string;
  readonly skipped: CatechistQrExportSkipItem[];
}

export interface CatechistQrSingleExportResult {
  readonly blob: Blob;
  readonly filename: string;
}

export type CatechistSelfQrState = "unlinked" | "unissued" | "ready";

export interface CatechistQrService {
  listRoster(
    query: CatechistQrListQuery,
    signal?: AbortSignal,
  ): Promise<CatechistQrRosterPage>;
  getCatechistImage(catechistId: string, signal?: AbortSignal): Promise<Blob>;
  issue(
    catechistIds: readonly string[],
    signal?: AbortSignal,
  ): Promise<CatechistQrIssueResponse>;
  reissue(catechistId: string, signal?: AbortSignal): Promise<void>;
  exportSinglePng(
    catechistId: string,
    signal?: AbortSignal,
  ): Promise<CatechistQrSingleExportResult>;
  exportGroupPdf(
    catechistIds: readonly string[],
    signal?: AbortSignal,
  ): Promise<CatechistQrGroupExportResult>;
  getSelfStatus(signal?: AbortSignal): Promise<CatechistSelfQrState>;
  getSelfImage(signal?: AbortSignal): Promise<Blob>;
}

export const defaultCatechistQrListQuery: CatechistQrListQuery = {
  q: "",
  status: "all",
  page: 1,
  pageSize: 25,
};

const listQuerySchema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(catechistQrStatusFilters).catch("all"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(
      z.union([z.literal(10), z.literal(25), z.literal(50), z.literal(100)]),
    )
    .catch(25),
});

export function parseCatechistQrListQuery(
  params: URLSearchParams,
): CatechistQrListQuery {
  return listQuerySchema.parse(Object.fromEntries(params));
}

export function serializeCatechistQrListQuery(
  query: CatechistQrListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q !== defaultCatechistQrListQuery.q) {
    params.set("q", query.q);
  }
  if (query.status !== defaultCatechistQrListQuery.status) {
    params.set("status", query.status);
  }
  if (query.page !== defaultCatechistQrListQuery.page) {
    params.set("page", String(query.page));
  }
  if (query.pageSize !== defaultCatechistQrListQuery.pageSize) {
    params.set("pageSize", String(query.pageSize));
  }
  return params;
}

export const catechistQrRosterRootKey = ["catechist-qr", "roster"] as const;

export function catechistQrRosterKey(
  query: CatechistQrListQuery,
  scope: { readonly generation: number; readonly accessRevision: number },
) {
  return [
    ...catechistQrRosterRootKey,
    scope.generation,
    scope.accessRevision,
    query.q,
    query.status,
    query.page,
    query.pageSize,
  ] as const;
}

export function catechistSelfQrKey(generation: number) {
  return ["catechist-qr", "self", generation] as const;
}

const unsignedInteger = z.union([
  z.number().int().nonnegative(),
  z
    .string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .pipe(z.number().int().nonnegative()),
]);

const rosterItemSchema = z.object({
  catechistId: z.uuid(),
  displayName: z.string(),
  issued: z.boolean(),
});

const rosterPageSchema = z.object({
  items: z.array(rosterItemSchema),
  page: unsignedInteger.refine((page) => page > 0),
  pageSize: unsignedInteger.refine((pageSize) => pageSize > 0),
  totalCount: unsignedInteger,
});

const issueResultItemSchema = z.object({
  catechistId: z.uuid(),
  outcome: z.enum(["issued", "skipped", "failed"]),
  reason: z.string().nullable(),
});

const issueResponseSchema = z.object({
  results: z.array(issueResultItemSchema),
});

const exportSkipSchema = z.object({
  catechistId: z.uuid(),
  displayName: z.string().nullable(),
  reason: z.string(),
});

const exportGroupResponseSchema = z.object({
  pdfBase64: z.string().nullable(),
  skipped: z.array(exportSkipSchema),
});

const selfQrResponseSchema = z.object({
  state: z.enum(["unlinked", "unissued", "ready"]),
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

function base64ToPdfBlob(base64: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: "application/pdf" });
}

function assertValidPngBlob(blob: unknown): Blob {
  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new HttpError("invalid-response");
  }
  if (blob.type && !blob.type.toLowerCase().startsWith("image/png")) {
    throw new HttpError("invalid-response");
  }
  return blob;
}

function normalizeSelectionIds(ids: readonly string[]): string[] {
  const unique = [...new Set(ids.filter((id) => id.trim().length > 0))];
  if (unique.length < 1 || unique.length > MAX_QR_BATCH_SIZE) {
    throw new HttpError("request", 400, "validation_failed");
  }
  return unique;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mapIssueReasonLabel(reason: string | null): string {
  switch (reason) {
    case "already_issued":
      return "Đã có mã QR";
    case "not_found":
      return "Không tìm thấy giáo lý viên";
    case "storage_busy":
      return "Hệ thống đang bận";
    case "qr_write_unconfirmed":
      return "Chưa xác nhận lưu thành công";
    case "qr_issue_failed":
      return "Không thể tạo mã QR";
    case null:
    case "":
      return "Thành công";
    default:
      return "Không thể xử lý";
  }
}

export function mapExportSkipReasonLabel(reason: string): string {
  switch (reason) {
    case "unissued":
      return "Chưa được cấp mã QR";
    case "not_found":
      return "Không tìm thấy giáo lý viên";
    default:
      return "Không đủ điều kiện xuất";
  }
}

export function mapCatechistQrError(error: unknown, fallback: string): string {
  if (error instanceof HttpError) {
    const code: string | undefined = error.problemCode;
    switch (code) {
      case "forbidden":
        return "Bạn không có quyền thực hiện thao tác này.";
      case "unauthenticated":
        return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
      case "qr_not_issued":
        return "Giáo lý viên này chưa được cấp mã QR.";
      case "qr_reissue_requires_code":
        return "Giáo lý viên chưa có mã QR nên không thể cấp lại.";
      case "qr_render_unavailable":
        return "Hệ thống tạo mã QR tạm thời không khả dụng. Vui lòng thử lại sau.";
      case "qr_write_unconfirmed":
        return "Chưa nhận được xác nhận từ máy chủ. Hệ thống đang tải lại danh sách để đối chiếu.";
      case "storage_busy":
        return "Hệ thống đang bận. Vui lòng thử lại sau.";
      case "export_capacity_exceeded":
        return "Tệp PDF vượt quá dung lượng tối đa (8 MiB). Vui lòng chọn ít giáo lý viên hơn.";
      case "resource_not_found":
        return "Không tìm thấy giáo lý viên hoặc mã QR tương ứng.";
      case "validation_failed":
      case "binding_failed":
        return "Dữ liệu yêu cầu không hợp lệ. Vui lòng kiểm tra lại lựa chọn.";
      default:
        break;
    }
    if (error.kind === "forbidden" || error.status === 403) {
      return "Bạn không có quyền thực hiện thao tác này.";
    }
    if (error.kind === "unauthorized" || error.status === 401) {
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    }
    if (error.status === 422) {
      return "Tệp PDF vượt quá dung lượng tối đa (8 MiB). Vui lòng chọn ít giáo lý viên hơn.";
    }
    if (error.status === 409) {
      return "Thao tác không thể thực hiện với trạng thái mã QR hiện tại.";
    }
    if (error.status === 404 || error.kind === "not-found") {
      return "Không tìm thấy giáo lý viên hoặc mã QR tương ứng.";
    }
    if (error.status === 503) {
      return "Dịch vụ mã QR tạm thời không khả dụng. Vui lòng thử lại sau.";
    }
    if (error.kind === "network") {
      return "Không thể kết nối với máy chủ. Vui lòng kiểm tra mạng và thử lại.";
    }
  }
  return fallback;
}

export function createCatechistQrService(
  session: WebAccessSession,
): CatechistQrService {
  return {
    async listRoster(query, signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiAccessCatechistQrRoster(
          {
            q: query.q.trim() || undefined,
            status: query.status === "all" ? undefined : query.status,
            page: query.page,
            pageSize: query.pageSize,
          },
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          },
        ),
      );

      const parsed = rosterPageSchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.items.length > parsed.data.pageSize ||
        parsed.data.items.length > parsed.data.totalCount
      ) {
        throw new HttpError("invalid-response");
      }

      return {
        items: parsed.data.items,
        page: parsed.data.page,
        pageSize: parsed.data.pageSize as CatechistQrPageSize,
        totalCount: parsed.data.totalCount,
      };
    },

    async getCatechistImage(catechistId, signal) {
      const blob = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistQrByCatechistIdImage(
          encodeURIComponent(catechistId),
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          },
        ),
      );
      return assertValidPngBlob(blob);
    },

    async issue(catechistIds, signal) {
      const ids = normalizeSelectionIds(catechistIds);
      const raw = await session.withToken((token, sessionSignal) =>
        postApiCatalogCatechistQrIssue(
          { catechistIds: ids },
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          },
        ),
      );

      const parsed = issueResponseSchema.safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return parsed.data;
    },

    async reissue(catechistId, signal) {
      await session.withToken((token, sessionSignal) =>
        postApiCatalogCatechistQrByCatechistIdReissue(
          encodeURIComponent(catechistId),
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          },
        ),
      );
    },

    async exportSinglePng(catechistId, signal) {
      const blob = await session.withToken((token, sessionSignal) =>
        getApiCatalogCatechistQrByCatechistIdExport(
          encodeURIComponent(catechistId),
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
            timeoutMs: WORKBOOK_TIMEOUT_MS,
          },
        ),
      );
      return {
        blob: assertValidPngBlob(blob),
        filename: "catechist-qr.png",
      };
    },

    async exportGroupPdf(catechistIds, signal) {
      const ids = normalizeSelectionIds(catechistIds);
      const raw = await session.withToken((token, sessionSignal) =>
        postApiCatalogCatechistQrExport(
          { catechistIds: ids },
          {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
            timeoutMs: WORKBOOK_TIMEOUT_MS,
          },
        ),
      );

      const parsed = exportGroupResponseSchema.safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }

      let pdfBlob: Blob | null = null;
      if (parsed.data.pdfBase64 !== null) {
        try {
          pdfBlob = base64ToPdfBlob(parsed.data.pdfBase64);
        } catch {
          throw new HttpError("invalid-response");
        }
      }

      return {
        pdfBlob,
        filename: "catechist-qr.pdf",
        skipped: parsed.data.skipped,
      };
    },

    async getSelfStatus(signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiAccessMeCatechistQr({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      const parsed = selfQrResponseSchema.safeParse(raw);
      if (!parsed.success) {
        throw new HttpError("invalid-response");
      }
      return parsed.data.state;
    },

    async getSelfImage(signal) {
      const blob = await session.withToken((token, sessionSignal) =>
        getApiAccessMeCatechistQrImage({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return assertValidPngBlob(blob);
    },
  };
}
