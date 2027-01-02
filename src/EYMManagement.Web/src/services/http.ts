import axios, { type AxiosRequestConfig } from "axios";

export const ALLOWED_PROBLEM_CODES = [
  "binding_failed",
  "validation_failed",
  "unauthenticated",
  "invalid_credentials",
  "forbidden",
  "duplicate_username",
  "duplicate_role_name",
  "account_catechist_link_conflict",
  "account_inactive",
  "administrator_role_protected",
  "last_active_administrator",
  "route_not_found",
  "resource_not_found",
  "current_academic_year_not_selected",
  "current_academic_year_changed",
  "current_academic_year_requires_replacement",
  "duplicate_name",
  "duplicate_class_code",
  "duplicate_assignment",
  "duplicate_attendance",
  "overlapping_academic_year",
  "resource_in_use",
  "logout_unconfirmed",
  "lesson_schedule_started",
  "lesson_schedule_ended",
  "lesson_schedule_cancelled",
  "lesson_schedule_overlap",
  "lesson_occurrence_started",
  "qr_code_unusable",
  "qr_not_issued",
  "qr_reissue_requires_code",
  "qr_lesson_unavailable",
  "qr_window_closed",
  "qr_already_checked_in",
  "qr_render_unavailable",
  "qr_write_unconfirmed",
  "request_too_large",
  "unsupported_media_type",
  "unsupported_workbook_media_type",
  "invalid_excel_request",
  "template_not_found",
  "import_preview_required",
  "import_preview_stale",
  "workbook_too_large",
  "export_capacity_exceeded",
  "excel_busy",
  "storage_busy",
  "roster_cutoff_crossed",
  "server_error",
  "upstream_redirect_rejected",
  "upstream_unavailable",
  "service_unavailable",
] as const;

export type AllowedProblemCode = (typeof ALLOWED_PROBLEM_CODES)[number];

const ALLOWED_PROBLEM_CODE_SET: ReadonlySet<string> = new Set(
  ALLOWED_PROBLEM_CODES,
);

export interface SafeResponseHeaders {
  readonly sessionId?: string;
  readonly sessionExpiresAt?: string;
  readonly loginAttemptId?: string;
  readonly loginAttemptClosed?: string;
  readonly bulkDeleteOutcome?: string;
  readonly yearScope?: string;
  readonly contentType?: string;
  readonly contentDisposition?: string;
}

export interface HttpResponseMeta {
  readonly status: number;
  readonly headers: SafeResponseHeaders;
}

export type HttpOptions = Pick<
  AxiosRequestConfig,
  "signal" | "responseType"
> & {
  baseUrl?: string;
  bearerToken?: string;
  rejectRedirects?: boolean;
  headers?: Record<string, string>;
  timeoutMs?: number;
  onResponseMeta?: (meta: HttpResponseMeta) => void;
};

type ErrorKind =
  | "invalid-response"
  | "cancelled"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "request"
  | "server"
  | "network";

const messages: Record<ErrorKind, string> = {
  "invalid-response": "Phản hồi từ máy chủ không hợp lệ.",
  cancelled: "Yêu cầu đã được hủy.",
  unauthorized: "Vui lòng đăng nhập để tiếp tục.",
  forbidden: "Bạn không có quyền truy cập.",
  "not-found": "Không tìm thấy dữ liệu.",
  request: "Yêu cầu không hợp lệ.",
  server: "Máy chủ đang gặp sự cố.",
  network: "Không thể kết nối với máy chủ.",
};

export interface SafeProblemConflict {
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
}

export type SafeValidationErrors = Readonly<Record<string, readonly string[]>>;

export class HttpError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly status?: number,
    readonly problemCode?: AllowedProblemCode,
    readonly headers?: SafeResponseHeaders,
    readonly conflict?: SafeProblemConflict,
    readonly validationErrors?: SafeValidationErrors,
  ) {
    super(messages[kind]);
    this.name = "HttpError";
  }
}

export const ACCESS_FETCH_REDIRECT_CONFIG = {
  adapter: "fetch" as const,
  fetchOptions: {
    redirect: "error" as const,
    credentials: "same-origin" as const,
  },
  maxRedirects: 0,
};

export const WORKBOOK_TIMEOUT_MS = 60_000;

const client = axios.create({ timeout: 10_000, maxRedirects: 0 });

function classifyStatus(status: number): ErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  return status >= 500 ? "server" : "request";
}

function isAccessUrl(url?: string): boolean {
  if (!url) return false;
  return url === "/api/access" || url.startsWith("/api/access/");
}

function isWorkbookUrl(url?: string): boolean {
  if (!url) return false;
  return url.includes("/import/") || url.includes("/export/");
}

function readHeader(headers: unknown, name: string): string | undefined {
  if (!headers || typeof headers !== "object") return undefined;
  if (
    "get" in headers &&
    typeof (headers as { get: unknown }).get === "function"
  ) {
    const value = (headers as { get: (k: string) => unknown }).get(name);
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
    return undefined;
  }
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(
    headers as Record<string, unknown>,
  )) {
    if (
      key.toLowerCase() === lower &&
      typeof value === "string" &&
      value.trim().length > 0
    ) {
      return value.trim();
    }
  }
  return undefined;
}

function extractSafeHeaders(headers: unknown): SafeResponseHeaders {
  const sessionId = readHeader(headers, "eym-session-id");
  const sessionExpiresAt = readHeader(headers, "eym-session-expires-at");
  const loginAttemptId = readHeader(headers, "eym-login-attempt-id");
  const loginAttemptClosed = readHeader(headers, "eym-login-attempt-closed");
  const bulkDeleteOutcome = readHeader(headers, "eym-bulk-delete-outcome");
  const yearScope = readHeader(headers, "eym-year-scope");
  const contentType = readHeader(headers, "content-type");
  const contentDisposition = readHeader(headers, "content-disposition");
  return {
    ...(sessionId ? { sessionId } : {}),
    ...(sessionExpiresAt ? { sessionExpiresAt } : {}),
    ...(loginAttemptId ? { loginAttemptId } : {}),
    ...(loginAttemptClosed ? { loginAttemptClosed } : {}),
    ...(bulkDeleteOutcome ? { bulkDeleteOutcome } : {}),
    ...(yearScope ? { yearScope } : {}),
    ...(contentType ? { contentType } : {}),
    ...(contentDisposition ? { contentDisposition } : {}),
  };
}

function extractAllowedProblemCode(
  data: unknown,
): AllowedProblemCode | undefined {
  if (!data || typeof data !== "object") return undefined;
  const candidate = (data as Record<string, unknown>).code;
  if (typeof candidate === "string" && ALLOWED_PROBLEM_CODE_SET.has(candidate)) {
    return candidate as AllowedProblemCode;
  }
  return undefined;
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_ONLY_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d{1,7})?)?$/;

function extractSafeConflict(data: unknown): SafeProblemConflict | undefined {
  if (!data || typeof data !== "object") return undefined;
  const candidate = (data as Record<string, unknown>).conflict;
  if (!candidate || typeof candidate !== "object") return undefined;
  const { date, startTime, endTime } = candidate as Record<string, unknown>;
  if (
    typeof date === "string" &&
    DATE_ONLY_PATTERN.test(date) &&
    typeof startTime === "string" &&
    TIME_ONLY_PATTERN.test(startTime) &&
    typeof endTime === "string" &&
    TIME_ONLY_PATTERN.test(endTime)
  ) {
    return { date, startTime, endTime };
  }
  return undefined;
}

function extractValidationErrors(
  data: unknown,
): SafeValidationErrors | undefined {
  if (!data || typeof data !== "object") return undefined;
  const candidate = (data as Record<string, unknown>).errors;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return undefined;
  }
  const result: Record<string, readonly string[]> = {};
  for (const [key, value] of Object.entries(
    candidate as Record<string, unknown>,
  )) {
    if (Array.isArray(value)) {
      const messages = value.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      );
      if (messages.length > 0) {
        result[key] = messages;
      }
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function buildFetchUrl(
  baseUrl: string | undefined,
  url: string | undefined,
  params: unknown,
): string {
  const path = url ?? "";
  let fullUrl = baseUrl
    ? `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`
    : path;

  if (params && typeof params === "object") {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(
      params as Record<string, unknown>,
    )) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null) {
            search.append(key, String(item));
          }
        }
      } else {
        search.append(key, String(value));
      }
    }
    const qs = search.toString();
    if (qs) {
      fullUrl += (fullUrl.includes("?") ? "&" : "?") + qs;
    }
  }
  return fullUrl;
}

function isBinaryBody(value: unknown): value is BodyInit {
  return (
    typeof value === "string" ||
    (typeof Blob !== "undefined" && value instanceof Blob) ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value) ||
    (typeof FormData !== "undefined" && value instanceof FormData) ||
    value instanceof URLSearchParams
  );
}

async function fetchWithRedirectError<T>(
  config: AxiosRequestConfig,
  mergedHeaders: Record<string, unknown>,
  timeout: number | undefined,
  options?: HttpOptions,
): Promise<T> {
  const url = buildFetchUrl(options?.baseUrl, config.url, config.params);
  const method = (config.method ?? "GET").toUpperCase();
  const headers = new Headers();
  for (const [key, value] of Object.entries(mergedHeaders)) {
    if (value !== undefined && value !== null) {
      headers.set(key, String(value));
    }
  }

  let body: BodyInit | undefined;
  if (config.data !== undefined && config.data !== null) {
    if (isBinaryBody(config.data)) {
      body = config.data;
    } else {
      body = JSON.stringify(config.data);
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
    }
  }

  const effectiveTimeout = timeout ?? 10_000;
  const timeoutSignal =
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(effectiveTimeout)
      : undefined;

  let combinedSignal: AbortSignal | undefined = options?.signal as
    | AbortSignal
    | undefined;
  if (combinedSignal && timeoutSignal && typeof AbortSignal.any === "function") {
    combinedSignal = AbortSignal.any([combinedSignal, timeoutSignal]);
  } else if (!combinedSignal) {
    combinedSignal = timeoutSignal;
  }

  let response: Response;
  try {
    response = await globalThis.fetch(url, {
      method,
      headers,
      body,
      redirect: "error",
      credentials: "same-origin",
      signal: combinedSignal,
    });
  } catch (error) {
    if (options?.signal?.aborted) {
      throw new HttpError("cancelled");
    }
    if (
      error instanceof DOMException &&
      error.name === "AbortError" &&
      !timeoutSignal?.aborted
    ) {
      throw new HttpError("cancelled");
    }
    throw new HttpError("network");
  }

  const safeHeaders = extractSafeHeaders(response.headers);
  if (!response.ok) {
    let parsedErrorBody: unknown;
    try {
      const text = await response.text();
      if (text) {
        parsedErrorBody = JSON.parse(text);
      }
    } catch {
      parsedErrorBody = undefined;
    }
    const problemCode = extractAllowedProblemCode(parsedErrorBody);
    const conflict = extractSafeConflict(parsedErrorBody);
    const validationErrors = extractValidationErrors(parsedErrorBody);
    throw new HttpError(
      classifyStatus(response.status),
      response.status,
      problemCode,
      Object.keys(safeHeaders).length > 0 ? safeHeaders : undefined,
      conflict,
      validationErrors,
    );
  }

  if (options?.onResponseMeta) {
    options.onResponseMeta({
      status: response.status,
      headers: safeHeaders,
    });
  }

  const responseType = options?.responseType ?? config.responseType;
  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }
  if (responseType === "blob") {
    return (await response.blob()) as T;
  }
  if (responseType === "arraybuffer") {
    return (await response.arrayBuffer()) as T;
  }
  if (responseType === "text") {
    return (await response.text()) as T;
  }
  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError("invalid-response", response.status);
  }
}

export async function request<T>(
  config: AxiosRequestConfig,
  options?: HttpOptions,
): Promise<T> {
  const rejectRedirects =
    options?.rejectRedirects ??
    (isAccessUrl(config.url) || Boolean(options?.bearerToken));

  const mergedHeaders: Record<string, unknown> = {
    ...(config.headers as Record<string, unknown> | undefined),
    ...(options?.headers ?? {}),
  };
  if (options?.bearerToken) {
    mergedHeaders.Authorization = `Bearer ${options.bearerToken}`;
  }

  const timeout =
    options?.timeoutMs ??
    (isWorkbookUrl(config.url) ||
    options?.responseType === "blob" ||
    options?.responseType === "arraybuffer"
      ? WORKBOOK_TIMEOUT_MS
      : config.timeout);

  if (rejectRedirects) {
    return fetchWithRedirectError<T>(config, mergedHeaders, timeout, options);
  }

  try {
    const response = await client.request<T>({
      ...config,
      baseURL: options?.baseUrl,
      signal: options?.signal,
      responseType: options?.responseType ?? config.responseType,
      timeout,
      headers: mergedHeaders as AxiosRequestConfig["headers"],
    });
    if (options?.onResponseMeta) {
      options.onResponseMeta({
        status: response.status,
        headers: extractSafeHeaders(response.headers),
      });
    }
    return response.data;
  } catch (error) {
    if (axios.isCancel(error)) throw new HttpError("cancelled");
    if (axios.isAxiosError(error) && error.response) {
      const status = error.response.status;
      const problemCode = extractAllowedProblemCode(error.response.data);
      const safeHeaders = extractSafeHeaders(error.response.headers);
      const conflict = extractSafeConflict(error.response.data);
      const validationErrors = extractValidationErrors(error.response.data);
      throw new HttpError(
        classifyStatus(status),
        status,
        problemCode,
        Object.keys(safeHeaders).length > 0 ? safeHeaders : undefined,
        conflict,
        validationErrors,
      );
    }
    throw new HttpError("network");
  }
}
