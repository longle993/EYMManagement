import {
  deleteApiAccessRolesByRoleId,
  deleteApiAccessRolesByRoleIdPermissionsByFunctionByAction,
  deleteApiAccessUsersByUserId,
  deleteApiAccessUsersByUserIdCatechistsByCatechistId,
  deleteApiAccessUsersByUserIdRolesByRoleId,
  getApiAccessMe,
  getApiAccessRoles,
  getApiAccessRolesByRoleId,
  getApiAccessUsers,
  postApiAccessRoles,
  postApiAccessSessionLogin,
  postApiAccessSessionLoginAttempt,
  postApiAccessSessionLoginAttemptClose,
  postApiAccessSessionLogout,
  postApiAccessSessionRefresh,
  postApiAccessUsers,
  postApiAccessUsersByUserIdResetPassword,
  putApiAccessRolesByRoleIdPermissionsByFunctionByAction,
  putApiAccessUsersByUserIdCatechistsByCatechistId,
  putApiAccessUsersByUserIdRolesByRoleId,
} from "@/services/generated/access/access";
import {
  ACCESS_FETCH_REDIRECT_CONFIG,
  HttpError,
  type HttpResponseMeta,
} from "@/services/http";
import {
  accessMeSchema,
  accessRoleDetailSchema,
  accessRoleSummarySchema,
  createdUserSchema,
  loginResponseSchema,
  parseSessionExpiresAtHeader,
  parseSessionIdHeader,
  rolesPageSchema,
  usersPageSchema,
} from "./accessSchema";
import type {
  AccessErrorKind,
  AccessLoginResult,
  AccessLogoutResult,
  AccessMe,
  AccessPage,
  AccessPrepareAttemptResult,
  AccessRoleDetail,
  AccessRoleSummary,
  AccessUserSummary,
} from "./accessTypes";

export const ACCESS_TRANSPORT_CONFIG = ACCESS_FETCH_REDIRECT_CONFIG;

const SESSION_GRANT_ENVELOPE = Symbol("sessionGrantEnvelope");
const SESSION_LOGOUT_ENVELOPE = Symbol("sessionLogoutEnvelope");
const SESSION_ATTEMPT_ENVELOPE = Symbol("sessionAttemptEnvelope");

interface SessionGrantEnvelope {
  readonly [SESSION_GRANT_ENVELOPE]: true;
  readonly data: unknown;
  readonly meta?: HttpResponseMeta;
}

interface SessionLogoutEnvelope {
  readonly [SESSION_LOGOUT_ENVELOPE]: true;
  readonly meta?: HttpResponseMeta;
}

interface SessionAttemptEnvelope {
  readonly [SESSION_ATTEMPT_ENVELOPE]: true;
  readonly meta?: HttpResponseMeta;
}

function isSessionGrantEnvelope(value: unknown): value is SessionGrantEnvelope {
  return (
    typeof value === "object" &&
    value !== null &&
    SESSION_GRANT_ENVELOPE in value
  );
}

function isSessionLogoutEnvelope(
  value: unknown,
): value is SessionLogoutEnvelope {
  return (
    typeof value === "object" &&
    value !== null &&
    SESSION_LOGOUT_ENVELOPE in value
  );
}

function isSessionAttemptEnvelope(
  value: unknown,
): value is SessionAttemptEnvelope {
  return (
    typeof value === "object" &&
    value !== null &&
    SESSION_ATTEMPT_ENVELOPE in value
  );
}

const ERROR_MESSAGES: Record<AccessErrorKind, string> = {
  invalid_credentials: "Tên đăng nhập hoặc mật khẩu không đúng.",
  validation: "Thông tin nhập vào chưa hợp lệ. Vui lòng kiểm tra lại.",
  duplicate: "Dữ liệu đã tồn tại. Vui lòng chọn giá trị khác.",
  account_catechist_link_conflict:
    "Không thể liên kết vì tài khoản hoặc giáo lý viên này đã có liên kết khác. Danh sách sẽ được cập nhật lại.",
  account_inactive:
    "Không thể thay đổi liên kết vì tài khoản này không còn hoạt động.",
  administrator_role_protected:
    "Không thể ngừng sử dụng vai trò quản trị viên được bảo vệ.",
  last_active_administrator:
    "Không thể thay đổi quản trị viên cuối cùng đang hoạt động.",
  https_required: "Cần kết nối HTTPS để đặt lại mật khẩu.",
  not_found: "Không tìm thấy dữ liệu yêu cầu.",
  unauthenticated: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  forbidden: "Bạn không có quyền truy cập chức năng này.",
  unavailable: "Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau ít phút.",
  cancelled: "Yêu cầu đã được hủy.",
  logout_unconfirmed:
    "Chưa thể xác nhận kết thúc phiên trên máy chủ. Vui lòng thử lại.",
};

export class AccessServiceError extends Error {
  constructor(
    readonly kind: AccessErrorKind,
    readonly status?: number,
    message?: string,
    readonly attemptClosedId?: string,
  ) {
    super(message ?? ERROR_MESSAGES[kind]);
    this.name = "AccessServiceError";
  }
}

export interface AccessLoginOptions {
  signal?: AbortSignal;
  attemptId?: string;
  priorSessionId?: string;
}

interface AccessRetirementOperations {
  resetPassword?(
    token: string, userId: string, password: string, options?: { signal?: AbortSignal },
  ): Promise<void>;
  retireAccount?(
    token: string, userId: string, options?: { signal?: AbortSignal },
  ): Promise<void>;
  retireRole?(
    token: string, roleId: string, options?: { signal?: AbortSignal },
  ): Promise<void>;
  removeRole?(
    token: string, userId: string, roleId: string, options?: { signal?: AbortSignal },
  ): Promise<void>;
}

export interface AccessTransport extends AccessRetirementOperations {
  prepareLoginAttempt?(options?: { signal?: AbortSignal }): Promise<unknown>;
  closeLoginAttempt?(
    attemptId: string,
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  login(
    input: { username: string; password: string },
    options?: AccessLoginOptions,
  ): Promise<unknown>;
  refreshSession?(
    sessionId?: string,
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  logoutSession?(
    sessionId?: string,
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  getMe(token: string, options?: { signal?: AbortSignal }): Promise<unknown>;
  listUsers(
    token: string,
    params: { q?: string; page: number; pageSize: number },
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  createUser(
    token: string,
    input: { username: string; password: string },
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  listRoles(
    token: string,
    params: { q?: string; page: number; pageSize: number },
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  createRole(
    token: string,
    input: { name: string },
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  getRoleDetail(
    token: string,
    roleId: string,
    options?: { signal?: AbortSignal },
  ): Promise<unknown>;
  assignRole(
    token: string,
    userId: string,
    roleId: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  assignCatechist?(
    token: string,
    userId: string,
    catechistId: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  unlinkCatechist?(
    token: string,
    userId: string,
    catechistId: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  grantPermission(
    token: string,
    roleId: string,
    fn: string,
    action: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  revokePermission(
    token: string,
    roleId: string,
    fn: string,
    action: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
}

export interface AccessService extends AccessRetirementOperations {
  prepareLoginAttempt?(options?: {
    signal?: AbortSignal;
  }): Promise<AccessPrepareAttemptResult>;
  closeLoginAttempt?(
    attemptId: string,
    options?: { signal?: AbortSignal },
  ): Promise<AccessLogoutResult>;
  login(
    input: { username: string; password: string },
    options?: AccessLoginOptions,
  ): Promise<AccessLoginResult>;
  refreshSession?(
    sessionId?: string,
    options?: { signal?: AbortSignal },
  ): Promise<AccessLoginResult>;
  logoutSession?(
    sessionId?: string,
    options?: { signal?: AbortSignal },
  ): Promise<AccessLogoutResult>;
  getMe(token: string, options?: { signal?: AbortSignal }): Promise<AccessMe>;
  listUsers(
    token: string,
    params: { q?: string; page: number; pageSize: number },
    options?: { signal?: AbortSignal },
  ): Promise<AccessPage<AccessUserSummary>>;
  createUser(
    token: string,
    input: { username: string; password: string },
    options?: { signal?: AbortSignal },
  ): Promise<{ id: string; username: string }>;
  listRoles(
    token: string,
    params: { q?: string; page: number; pageSize: number },
    options?: { signal?: AbortSignal },
  ): Promise<AccessPage<AccessRoleSummary>>;
  createRole(
    token: string,
    input: { name: string },
    options?: { signal?: AbortSignal },
  ): Promise<AccessRoleSummary>;
  getRoleDetail(
    token: string,
    roleId: string,
    options?: { signal?: AbortSignal },
  ): Promise<AccessRoleDetail>;
  assignRole(
    token: string,
    userId: string,
    roleId: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  assignCatechist?(
    token: string,
    userId: string,
    catechistId: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  unlinkCatechist?(
    token: string,
    userId: string,
    catechistId: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  grantPermission(
    token: string,
    roleId: string,
    fn: string,
    action: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
  revokePermission(
    token: string,
    roleId: string,
    fn: string,
    action: string,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
}

async function confirmedWrite(
  token: string,
  signal: AbortSignal | undefined,
  send: (options: import("@/services/http").HttpOptions) => Promise<void>,
): Promise<void> {
  let status: number | undefined;
  await send({
    bearerToken: token,
    signal,
    rejectRedirects: true,
    onResponseMeta: (meta) => { status = meta.status; },
  });
  if (status !== 204) throw new AccessServiceError("unavailable");
}

const defaultTransport: AccessTransport = {
  prepareLoginAttempt: async (options) => {
    let meta: HttpResponseMeta | undefined;
    await postApiAccessSessionLoginAttempt({
      signal: options?.signal,
      rejectRedirects: true,
      onResponseMeta: (m) => {
        meta = m;
      },
    });
    const envelope: SessionAttemptEnvelope = {
      [SESSION_ATTEMPT_ENVELOPE]: true,
      meta,
    };
    return envelope;
  },
  closeLoginAttempt: async (attemptId, options) => {
    let meta: HttpResponseMeta | undefined;
    await postApiAccessSessionLoginAttemptClose({
      signal: options?.signal,
      rejectRedirects: true,
      headers: { "Eym-Login-Attempt-Id": attemptId },
      onResponseMeta: (m) => {
        meta = m;
      },
    });
    const envelope: SessionLogoutEnvelope = {
      [SESSION_LOGOUT_ENVELOPE]: true,
      meta,
    };
    return envelope;
  },
  login: async (input, options) => {
    let meta: HttpResponseMeta | undefined;
    const headers: Record<string, string> = {};
    if (options?.attemptId) {
      headers["Eym-Login-Attempt-Id"] = options.attemptId;
    }
    if (options?.priorSessionId) {
      headers["Eym-Session-Id"] = options.priorSessionId;
    }
    const data = await postApiAccessSessionLogin(input, {
      signal: options?.signal,
      rejectRedirects: true,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      onResponseMeta: (m) => {
        meta = m;
      },
    });
    const envelope: SessionGrantEnvelope = {
      [SESSION_GRANT_ENVELOPE]: true,
      data,
      meta,
    };
    return envelope;
  },
  refreshSession: async (sessionId, options) => {
    let meta: HttpResponseMeta | undefined;
    const data = await postApiAccessSessionRefresh({
      signal: options?.signal,
      rejectRedirects: true,
      headers: sessionId ? { "Eym-Session-Id": sessionId } : undefined,
      onResponseMeta: (m) => {
        meta = m;
      },
    });
    const envelope: SessionGrantEnvelope = {
      [SESSION_GRANT_ENVELOPE]: true,
      data,
      meta,
    };
    return envelope;
  },
  logoutSession: async (sessionId, options) => {
    let meta: HttpResponseMeta | undefined;
    await postApiAccessSessionLogout({
      signal: options?.signal,
      rejectRedirects: true,
      headers: sessionId ? { "Eym-Session-Id": sessionId } : undefined,
      onResponseMeta: (m) => {
        meta = m;
      },
    });
    const envelope: SessionLogoutEnvelope = {
      [SESSION_LOGOUT_ENVELOPE]: true,
      meta,
    };
    return envelope;
  },
  getMe: (token, options) =>
    getApiAccessMe({
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  listUsers: (token, params, options) =>
    getApiAccessUsers(
      {
        q: params.q || undefined,
        page: params.page,
        pageSize: params.pageSize,
      },
      { bearerToken: token, signal: options?.signal, rejectRedirects: true },
    ),
  createUser: (token, input, options) =>
    postApiAccessUsers(input, {
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  listRoles: (token, params, options) =>
    getApiAccessRoles(
      {
        q: params.q || undefined,
        page: params.page,
        pageSize: params.pageSize,
      },
      { bearerToken: token, signal: options?.signal, rejectRedirects: true },
    ),
  createRole: (token, input, options) =>
    postApiAccessRoles(input, {
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  getRoleDetail: (token, roleId, options) =>
    getApiAccessRolesByRoleId(roleId, {
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  assignRole: (token, userId, roleId, options) =>
    putApiAccessUsersByUserIdRolesByRoleId(userId, roleId, {
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  resetPassword: (token, userId, password, options) =>
    confirmedWrite(token, options?.signal, (request) =>
      postApiAccessUsersByUserIdResetPassword(userId, { password }, request),
    ),
  retireAccount: (token, userId, options) =>
    confirmedWrite(token, options?.signal, (request) =>
      deleteApiAccessUsersByUserId(userId, request),
    ),
  retireRole: (token, roleId, options) =>
    confirmedWrite(token, options?.signal, (request) =>
      deleteApiAccessRolesByRoleId(roleId, request),
    ),
  removeRole: (token, userId, roleId, options) =>
    confirmedWrite(token, options?.signal, (request) =>
      deleteApiAccessUsersByUserIdRolesByRoleId(userId, roleId, request),
    ),
  assignCatechist: (token, userId, catechistId, options) =>
    putApiAccessUsersByUserIdCatechistsByCatechistId(userId, catechistId, {
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  unlinkCatechist: (token, userId, catechistId, options) =>
    deleteApiAccessUsersByUserIdCatechistsByCatechistId(userId, catechistId, {
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  grantPermission: (token, roleId, fn, action, options) =>
    putApiAccessRolesByRoleIdPermissionsByFunctionByAction(roleId, fn, action, {
      bearerToken: token,
      signal: options?.signal,
      rejectRedirects: true,
    }),
  revokePermission: (token, roleId, fn, action, options) =>
    deleteApiAccessRolesByRoleIdPermissionsByFunctionByAction(
      roleId,
      fn,
      action,
      { bearerToken: token, signal: options?.signal, rejectRedirects: true },
    ),
};

function mapError(
  error: unknown,
  mode: "login" | "authenticated",
): AccessServiceError {
  if (error instanceof AccessServiceError) {
    return error;
  }
  if (error instanceof HttpError) {
    if (error.kind === "cancelled") {
      return new AccessServiceError("cancelled");
    }
    if (error.status === 401 || error.kind === "unauthorized") {
      const attemptClosedId =
        parseSessionIdHeader(error.headers?.loginAttemptClosed) ?? undefined;
      return new AccessServiceError(
        mode === "login" ? "invalid_credentials" : "unauthenticated",
        401,
        undefined,
        attemptClosedId,
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new AccessServiceError("forbidden", 403);
    }
    if (error.status === 404 || error.kind === "not-found") {
      return new AccessServiceError("not_found", 404);
    }
    if (error.status === 409) {
      if (error.problemCode === "logout_unconfirmed") {
        return new AccessServiceError("logout_unconfirmed", 409);
      }
      if (error.problemCode === "account_catechist_link_conflict") {
        return new AccessServiceError("account_catechist_link_conflict", 409);
      }
      if (error.problemCode === "account_inactive") {
        return new AccessServiceError("account_inactive", 409);
      }
      if (
        error.problemCode === "administrator_role_protected" ||
        error.problemCode === "last_active_administrator"
      ) {
        return new AccessServiceError(error.problemCode, 409);
      }
      return new AccessServiceError("duplicate", 409);
    }
    if (error.status === 400) {
      return new AccessServiceError("validation", 400);
    }
    return new AccessServiceError("unavailable", error.status);
  }
  return new AccessServiceError("unavailable");
}

function parseOrThrow<T>(
  parseResult: { success: true; data: T } | { success: false },
): T {
  if (!parseResult.success) {
    throw new AccessServiceError("unavailable");
  }
  return parseResult.data;
}

function parseSessionGrant(raw: unknown): AccessLoginResult {
  if (isSessionGrantEnvelope(raw)) {
    const parsed = parseOrThrow(loginResponseSchema.safeParse(raw.data));
    const sessionId = parseSessionIdHeader(raw.meta?.headers.sessionId);
    const expiresAtMs = parseSessionExpiresAtHeader(
      raw.meta?.headers.sessionExpiresAt,
    );
    if (!sessionId || expiresAtMs === null) {
      throw new AccessServiceError("unavailable");
    }
    return {
      ...parsed,
      family: {
        id: sessionId,
        expiresAtMs,
      },
    };
  }
  return parseOrThrow(loginResponseSchema.safeParse(raw));
}

export function createAccessService(
  transport: AccessTransport = defaultTransport,
): AccessService {
  const service: AccessService = {
    ...(transport.prepareLoginAttempt
      ? {
          async prepareLoginAttempt(options?: {
            signal?: AbortSignal;
          }): Promise<AccessPrepareAttemptResult> {
            try {
              const raw = await transport.prepareLoginAttempt!(options);
              if (isSessionAttemptEnvelope(raw)) {
                const status = raw.meta?.status ?? 0;
                const attemptId = parseSessionIdHeader(
                  raw.meta?.headers.loginAttemptId,
                );
                if (status !== 201 || !attemptId) {
                  throw new AccessServiceError("unavailable");
                }
                return { attemptId };
              }
              throw new AccessServiceError("unavailable");
            } catch (error) {
              throw mapError(error, "authenticated");
            }
          },
        }
      : {}),
    ...(transport.closeLoginAttempt
      ? {
          async closeLoginAttempt(
            attemptId: string,
            options?: { signal?: AbortSignal },
          ): Promise<AccessLogoutResult> {
            try {
              const raw = await transport.closeLoginAttempt!(
                attemptId,
                options,
              );
              if (isSessionLogoutEnvelope(raw)) {
                const status = raw.meta?.status ?? 0;
                const returnedId = parseSessionIdHeader(
                  raw.meta?.headers.loginAttemptId,
                );
                if (status === 204 && returnedId === attemptId.toLowerCase()) {
                  return { kind: "confirmed", sessionId: returnedId };
                }
                return { kind: "unconfirmed" };
              }
              return { kind: "confirmed", sessionId: attemptId };
            } catch (error) {
              if (
                error instanceof HttpError &&
                error.status === 409 &&
                error.problemCode === "logout_unconfirmed"
              ) {
                return { kind: "unconfirmed" };
              }
              throw mapError(error, "authenticated");
            }
          },
        }
      : {}),
    async login(input, options) {
      try {
        const raw = await transport.login(input, options);
        return parseSessionGrant(raw);
      } catch (error) {
        throw mapError(error, "login");
      }
    },
    ...(transport.refreshSession
      ? {
          async refreshSession(sessionId?: string, options?: { signal?: AbortSignal }) {
            try {
              const raw = await transport.refreshSession!(sessionId, options);
              return parseSessionGrant(raw);
            } catch (error) {
              throw mapError(error, "authenticated");
            }
          },
        }
      : {}),
    ...(transport.logoutSession
      ? {
          async logoutSession(
            sessionId?: string,
            options?: { signal?: AbortSignal },
          ): Promise<AccessLogoutResult> {
            try {
              const raw = await transport.logoutSession!(sessionId, options);
              if (isSessionLogoutEnvelope(raw)) {
                const status = raw.meta?.status ?? 0;
                const returnedId = parseSessionIdHeader(
                  raw.meta?.headers.sessionId,
                );
                if (sessionId) {
                  if (
                    status === 204 &&
                    returnedId === sessionId.toLowerCase()
                  ) {
                    return { kind: "confirmed", sessionId: returnedId };
                  }
                  return { kind: "unconfirmed" };
                }
                return status === 204
                  ? { kind: "confirmed" }
                  : { kind: "unconfirmed" };
              }
              return { kind: "confirmed", sessionId };
            } catch (error) {
              if (
                error instanceof HttpError &&
                error.status === 409 &&
                error.problemCode === "logout_unconfirmed"
              ) {
                return { kind: "unconfirmed" };
              }
              throw mapError(error, "authenticated");
            }
          },
        }
      : {}),
    async getMe(token, options) {
      try {
        const raw = await transport.getMe(token, options);
        return parseOrThrow(accessMeSchema.safeParse(raw));
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async listUsers(token, params, options) {
      try {
        const raw = await transport.listUsers(token, params, options);
        return parseOrThrow(usersPageSchema.safeParse(raw));
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async createUser(token, input, options) {
      try {
        const raw = await transport.createUser(token, input, options);
        return parseOrThrow(createdUserSchema.safeParse(raw));
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async listRoles(token, params, options) {
      try {
        const raw = await transport.listRoles(token, params, options);
        return parseOrThrow(rolesPageSchema.safeParse(raw));
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async createRole(token, input, options) {
      try {
        const raw = await transport.createRole(token, input, options);
        return parseOrThrow(accessRoleSummarySchema.safeParse(raw));
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async getRoleDetail(token, roleId, options) {
      try {
        const raw = await transport.getRoleDetail(token, roleId, options);
        return parseOrThrow(accessRoleDetailSchema.safeParse(raw));
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async assignRole(token, userId, roleId, options) {
      try {
        await transport.assignRole(token, userId, roleId, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async resetPassword(token, userId, password, options) {
      if (globalThis.location?.protocol !== "https:") {
        throw new AccessServiceError("https_required");
      }
      if (password.length < 15 || password.length > 128) {
        throw new AccessServiceError("validation");
      }
      try {
        if (!transport.resetPassword) throw new AccessServiceError("unavailable");
        await transport.resetPassword(token, userId, password, options);
      } catch (error) {
        const safe = mapError(error, "authenticated");
        throw new AccessServiceError(safe.kind, safe.status);
      }
    },
    async retireAccount(token, userId, options) {
      try {
        if (!transport.retireAccount) throw new AccessServiceError("unavailable");
        await transport.retireAccount(token, userId, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async retireRole(token, roleId, options) {
      try {
        if (!transport.retireRole) throw new AccessServiceError("unavailable");
        await transport.retireRole(token, roleId, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async removeRole(token, userId, roleId, options) {
      try {
        if (!transport.removeRole) throw new AccessServiceError("unavailable");
        await transport.removeRole(token, userId, roleId, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async assignCatechist(token, userId, catechistId, options) {
      if (!transport.assignCatechist) {
        throw new AccessServiceError("unavailable");
      }
      try {
        await transport.assignCatechist(token, userId, catechistId, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async unlinkCatechist(token, userId, catechistId, options) {
      if (!transport.unlinkCatechist) {
        throw new AccessServiceError("unavailable");
      }
      try {
        await transport.unlinkCatechist(token, userId, catechistId, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async grantPermission(token, roleId, fn, action, options) {
      try {
        await transport.grantPermission(token, roleId, fn, action, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
    async revokePermission(token, roleId, fn, action, options) {
      try {
        await transport.revokePermission(token, roleId, fn, action, options);
      } catch (error) {
        throw mapError(error, "authenticated");
      }
    },
  };
  return service;
}

export const defaultAccessService = createAccessService();
