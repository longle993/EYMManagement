export interface PermissionPair {
  function: string;
  action: string;
}

export type PermissionKey = `${string}:${string}`;

export interface FamilyRef {
  readonly id: string;
  readonly expiresAtMs: number;
}

export interface AccessLoginResult {
  tokenType: "Bearer";
  accessToken: string;
  expiresIn: number;
  family?: FamilyRef;
}

export type AccessLogoutResult =
  | { readonly kind: "confirmed"; readonly sessionId?: string }
  | { readonly kind: "unconfirmed" };

export interface AccessPrepareAttemptResult {
  readonly attemptId: string;
}

export interface AccessMe {
  username: string;
  isAdministrator: boolean;
  permissions: readonly PermissionPair[];
}

export interface AccessRoleSummary {
  id: string;
  name: string;
}

export type AccountCatechistLinkStatus = "linked" | "unlinked" | "unverified";

export interface AccessUserSummary {
  id: string;
  username: string;
  roles: readonly AccessRoleSummary[];
  catechistId?: string | null;
  catechistLinkStatus?: AccountCatechistLinkStatus;
}

export interface AccessRoleDetail {
  id: string;
  name: string;
  supportedPermissions: readonly PermissionPair[];
  grantedPermissions: readonly PermissionPair[];
}

export interface AccessPage<T> {
  items: readonly T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export type AccessErrorKind =
  | "invalid_credentials"
  | "validation"
  | "duplicate"
  | "account_catechist_link_conflict"
  | "account_inactive"
  | "administrator_role_protected"
  | "last_active_administrator"
  | "https_required"
  | "not_found"
  | "unauthenticated"
  | "forbidden"
  | "unavailable"
  | "cancelled"
  | "logout_unconfirmed";

export type AccessRequirement =
  | { kind: "session" }
  | { kind: "administrator" }
  | { kind: "catalog"; permission: PermissionKey };
