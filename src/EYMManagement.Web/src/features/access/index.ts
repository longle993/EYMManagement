export { AccessBoundary } from "./AccessBoundary";
export {
  AccessProvider,
  useAccessSession,
  useAccessState,
} from "./AccessProvider";
export { AccountsWorkspace } from "./AccountsWorkspace";
export { LoginPage } from "./LoginPage";
export { RolesWorkspace } from "./RolesWorkspace";
export {
  ACCESS_TRANSPORT_CONFIG,
  AccessServiceError,
  createAccessService,
  defaultAccessService,
  type AccessService,
} from "./accessService";
export {
  createWebAccessSession,
  type PublicSessionState,
  type SessionStatus,
  type WebAccessSession,
} from "./accessSession";
export type {
  AccessErrorKind,
  AccessLoginResult,
  AccessMe,
  AccessPage,
  AccessRoleDetail,
  AccessRoleSummary,
  AccessUserSummary,
  AccountCatechistLinkStatus,
  PermissionKey,
  PermissionPair,
} from "./accessTypes";
export {
  ACADEMIC_YEAR_VIEW_PERMISSION,
  ACADEMIC_YEAR_WRITE_PERMISSIONS,
  ACTION_LABELS,
  ALL_SUPPORTED_PERMISSIONS,
  buildYearReadQueryScope,
  canSelectAcademicYearFilter,
  CATALOG_ROUTE_PERMISSIONS,
  CATECHIST_VIEW_PERMISSION,
  FUNCTION_LABELS,
  getYearReadAccessMode,
  hasAcademicYearViewPermission,
  hasAcademicYearWritePermission,
  hasCatechistViewPermission,
  isMissingCurrentAcademicYearError,
  isYearScopeMarkerConsistent,
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  meetsAccessRequirement,
  normalizeEffectivePermissions,
  parseYearScopeMarker,
  permissionKey,
  requireYearScopeMarker,
  sanitizeReturnTo,
  toPermissionKey,
  YEAR_SCOPE_MISMATCH_MESSAGE,
  YearScopeError,
  type AccessRequirement,
  type YearReadAccessMode,
  type YearReadQueryScope,
  type YearScopeErrorKind,
  type YearScopeMarker,
} from "./permissions";
