import { z } from "zod";
import { ALL_SUPPORTED_PERMISSIONS } from "./permissions";

const usernameRegex = /^[A-Za-z0-9._-]+$/;
const roleNameRegex = /^[A-Za-z0-9._ -]+$/;

export const loginFormSchema = z.object({
  username: z.string().trim().min(1, "Vui lòng nhập tên đăng nhập."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const createAccountFormSchema = z.object({
  username: z
    .string()
    .min(3, "Tên đăng nhập phải từ 3 đến 64 ký tự.")
    .max(64, "Tên đăng nhập phải từ 3 đến 64 ký tự.")
    .regex(
      usernameRegex,
      "Tên đăng nhập chỉ gồm chữ cái, chữ số, dấu chấm, gạch dưới hoặc gạch nối.",
    ),
  password: z
    .string()
    .min(15, "Mật khẩu phải từ 15 đến 128 ký tự.")
    .max(128, "Mật khẩu phải từ 15 đến 128 ký tự."),
});

export type CreateAccountFormValues = z.infer<typeof createAccountFormSchema>;

export const resetPasswordFormSchema = z
  .object({
    password: createAccountFormSchema.shape.password,
    confirmPassword: z.string(),
  })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu xác nhận phải trùng khớp.",
  });

export function sameAccessName(left: string | null, right: string): boolean {
  return left !== null && left.trim().toUpperCase() === right.trim().toUpperCase();
}

export const createRoleFormSchema = z.object({
  name: z
    .string()
    .min(1, "Vui lòng nhập tên vai trò.")
    .max(64, "Tên vai trò không quá 64 ký tự.")
    .refine(
      (value) => value.trim() === value,
      "Tên vai trò không được có khoảng trắng ở đầu hoặc cuối.",
    )
    .regex(
      roleNameRegex,
      "Tên vai trò chỉ gồm chữ cái, chữ số, khoảng trắng, dấu chấm, gạch dưới hoặc gạch nối.",
    ),
});

export type CreateRoleFormValues = z.infer<typeof createRoleFormSchema>;

export const permissionPairSchema = z.object({
  function: z.string().min(1),
  action: z.string().min(1),
});

export const loginResponseSchema = z.object({
  tokenType: z.literal("Bearer"),
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
});

const CANONICAL_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCanonicalUuid(value: string): boolean {
  return CANONICAL_UUID_REGEX.test(value.trim());
}

export function normalizeCanonicalUuid(value: string): string | null {
  const trimmed = value.trim();
  if (!CANONICAL_UUID_REGEX.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

export const linkAccountCatechistFormSchema = z.object({
  catechistId: z
    .string()
    .trim()
    .min(1, "Vui lòng chọn hoặc nhập mã UUID giáo lý viên.")
    .refine(
      (value) => CANONICAL_UUID_REGEX.test(value),
      "Mã giáo lý viên phải là UUID hợp lệ.",
    ),
});

export type LinkAccountCatechistFormValues = z.infer<
  typeof linkAccountCatechistFormSchema
>;

export type ResolvedAccountCatechistLink =
  | { readonly status: "linked"; readonly catechistId: string }
  | { readonly status: "unlinked"; readonly catechistId: null }
  | { readonly status: "unverified"; readonly catechistId: undefined };

export function getAccountCatechistLinkState(account: {
  catechistId?: string | null;
  catechistLinkStatus?: "linked" | "unlinked" | "unverified";
}): ResolvedAccountCatechistLink {
  if (account.catechistLinkStatus === "unverified") {
    return { status: "unverified", catechistId: undefined };
  }
  if (account.catechistId === null) {
    return { status: "unlinked", catechistId: null };
  }
  if (typeof account.catechistId === "string") {
    const normalized = normalizeCanonicalUuid(account.catechistId);
    if (normalized) {
      return { status: "linked", catechistId: normalized };
    }
  }
  return { status: "unverified", catechistId: undefined };
}

export function parseSessionIdHeader(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!CANONICAL_UUID_REGEX.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

export function parseSessionExpiresAtHeader(
  value: string | undefined,
): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.endsWith("Z") && !/[+-]\d{2}:\d{2}$/.test(trimmed)) {
    return null;
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

export const accessMeSchema = z.object({
  username: z.string().min(1),
  isAdministrator: z.boolean(),
  permissions: z.array(permissionPairSchema),
});

export const accessRoleSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
});

export const accessUserSummarySchema = z
  .object({
    id: z.string().min(1),
    username: z.string().min(1),
    roles: z.array(accessRoleSummarySchema),
    catechistId: z.unknown().optional(),
  })
  .transform((raw) => {
    if (raw.catechistId === null) {
      return {
        id: raw.id,
        username: raw.username,
        roles: raw.roles,
        catechistId: null as string | null,
        catechistLinkStatus: "unlinked" as const,
      };
    }
    if (typeof raw.catechistId === "string") {
      const normalized = normalizeCanonicalUuid(raw.catechistId);
      if (normalized) {
        return {
          id: raw.id,
          username: raw.username,
          roles: raw.roles,
          catechistId: normalized as string | null,
          catechistLinkStatus: "linked" as const,
        };
      }
    }
    return {
      id: raw.id,
      username: raw.username,
      roles: raw.roles,
      catechistId: undefined,
      catechistLinkStatus: "unverified" as const,
    };
  });

export const accessRoleDetailSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    supportedPermissions: z.array(permissionPairSchema).optional(),
    grantedPermissions: z.array(permissionPairSchema).optional(),
    permissions: z.array(permissionPairSchema).optional(),
  })
  .transform((raw) => ({
    id: raw.id,
    name: raw.name,
    supportedPermissions:
      raw.supportedPermissions ?? [...ALL_SUPPORTED_PERMISSIONS],
    grantedPermissions: raw.grantedPermissions ?? raw.permissions ?? [],
  }));

export const createdUserSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
});

export function accessPageSchema<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.object({
    items: z.array(itemSchema),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalCount: z.number().int().nonnegative(),
  });
}

export const usersPageSchema = accessPageSchema(accessUserSummarySchema);
export const rolesPageSchema = accessPageSchema(accessRoleSummarySchema);
