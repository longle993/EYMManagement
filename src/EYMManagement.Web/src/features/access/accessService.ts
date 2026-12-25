import {
  deleteApiAccessRolesByRoleIdPermissionsByFunctionByAction,
  getApiAccessMe,
  getApiAccessRoles,
  getApiAccessRolesByRoleId,
  getApiAccessUsers,
  postApiAccessLogin,
  postApiAccessRoles,
  postApiAccessUsers,
  putApiAccessRolesByRoleIdPermissionsByFunctionByAction,
  putApiAccessUsersByUserIdRolesByRoleId,
} from "@/services/generated/access/access";
import { ACCESS_FETCH_REDIRECT_CONFIG, HttpError } from "@/services/http";
import {
  accessMeSchema,
  accessRoleDetailSchema,
  accessRoleSummarySchema,
  createdUserSchema,
  loginResponseSchema,
  rolesPageSchema,
  usersPageSchema,
} from "./accessSchema";
import type {
  AccessErrorKind,
  AccessLoginResult,
  AccessMe,
  AccessPage,
  AccessRoleDetail,
  AccessRoleSummary,
  AccessUserSummary,
} from "./accessTypes";

export const ACCESS_TRANSPORT_CONFIG = ACCESS_FETCH_REDIRECT_CONFIG;

const ERROR_MESSAGES: Record<AccessErrorKind, string> = {
  invalid_credentials: "Tên đăng nhập hoặc mật khẩu không đúng.",
  validation: "Thông tin nhập vào chưa hợp lệ. Vui lòng kiểm tra lại.",
  duplicate: "Dữ liệu đã tồn tại. Vui lòng chọn giá trị khác.",
  not_found: "Không tìm thấy dữ liệu yêu cầu.",
  unauthenticated: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  forbidden: "Bạn không có quyền truy cập chức năng này.",
  unavailable: "Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau ít phút.",
  cancelled: "Yêu cầu đã được hủy.",
};

export class AccessServiceError extends Error {
  constructor(
    readonly kind: AccessErrorKind,
    readonly status?: number,
    message?: string,
  ) {
    super(message ?? ERROR_MESSAGES[kind]);
    this.name = "AccessServiceError";
  }
}

export interface AccessTransport {
  login(
    input: { username: string; password: string },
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

export interface AccessService {
  login(
    input: { username: string; password: string },
    options?: { signal?: AbortSignal },
  ): Promise<AccessLoginResult>;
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

const defaultTransport: AccessTransport = {
  login: (input, options) =>
    postApiAccessLogin(input, {
      signal: options?.signal,
      rejectRedirects: true,
    }),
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
      return new AccessServiceError(
        mode === "login" ? "invalid_credentials" : "unauthenticated",
        401,
      );
    }
    if (error.status === 403 || error.kind === "forbidden") {
      return new AccessServiceError("forbidden", 403);
    }
    if (error.status === 404 || error.kind === "not-found") {
      return new AccessServiceError("not_found", 404);
    }
    if (error.status === 409) {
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

export function createAccessService(
  transport: AccessTransport = defaultTransport,
): AccessService {
  return {
    async login(input, options) {
      try {
        const raw = await transport.login(input, options);
        return parseOrThrow(loginResponseSchema.safeParse(raw));
      } catch (error) {
        throw mapError(error, "login");
      }
    },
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
}

export const defaultAccessService = createAccessService();
