import axios, { type AxiosRequestConfig } from "axios";

export type HttpOptions = Pick<AxiosRequestConfig, "signal"> & {
  baseUrl?: string;
  bearerToken?: string;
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

export class HttpError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly status?: number,
  ) {
    super(messages[kind]);
    this.name = "HttpError";
  }
}

const client = axios.create({ timeout: 10_000, maxRedirects: 0 });

function classifyStatus(status: number): ErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  return status >= 500 ? "server" : "request";
}

export async function request<T>(
  config: AxiosRequestConfig,
  options?: HttpOptions,
): Promise<T> {
  try {
    const response = await client.request<T>({
      ...config,
      baseURL: options?.baseUrl,
      signal: options?.signal,
      headers: options?.bearerToken
        ? { ...config.headers, Authorization: `Bearer ${options.bearerToken}` }
        : config.headers,
    });
    return response.data;
  } catch (error) {
    if (axios.isCancel(error)) throw new HttpError("cancelled");
    const status = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    throw status === undefined
      ? new HttpError("network")
      : new HttpError(classifyStatus(status), status);
  }
}
