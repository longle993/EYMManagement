import { HttpError } from "@/services/http";
import type {
  AccessRequirement as BaseAccessRequirement,
  PermissionKey,
  PermissionPair,
} from "./accessTypes";

export type AccessRequirement =
  | BaseAccessRequirement
  | { kind: "catechist-qr-roster" }
  | { kind: "catechist-attendance" };

export function meetsAccessRequirement(
  requirement: AccessRequirement,
  isAdministrator: boolean,
  permissions: ReadonlySet<string>,
): boolean {
  switch (requirement.kind) {
    case "session":
      return true;
    case "administrator":
      return isAdministrator;
    case "catalog":
      return permissions.has(requirement.permission);
    case "catechist-qr-roster":
      return ["VIEW", "ISSUE", "EXPORT", "REISSUE"].some((action) =>
        permissions.has(permissionKey("CATECHIST_QR", action)),
      );
    case "catechist-attendance":
      return (
        permissions.has(permissionKey("CATECHIST_ATTENDANCE", "VIEW")) ||
        permissions.has(permissionKey("CATECHIST_ATTENDANCE", "CREATE"))
      );
  }
}

export const ALL_SUPPORTED_PERMISSIONS: readonly PermissionPair[] = [
  { function: "ACADEMIC_YEAR", action: "VIEW" },
  { function: "ACADEMIC_YEAR", action: "CREATE" },
  { function: "ACADEMIC_YEAR", action: "UPDATE" },
  { function: "ACADEMIC_YEAR", action: "DELETE" },
  { function: "DIVISION", action: "VIEW" },
  { function: "DIVISION", action: "CREATE" },
  { function: "DIVISION", action: "UPDATE" },
  { function: "DIVISION", action: "DELETE" },
  { function: "CLASS", action: "VIEW" },
  { function: "CLASS", action: "CREATE" },
  { function: "CLASS", action: "UPDATE" },
  { function: "CLASS", action: "DELETE" },
  { function: "CLASS", action: "IMPORT" },
  { function: "CLASS", action: "EXPORT" },
  { function: "CHILD", action: "VIEW" },
  { function: "CHILD", action: "CREATE" },
  { function: "CHILD", action: "UPDATE" },
  { function: "CHILD", action: "DELETE" },
  { function: "CHILD", action: "IMPORT" },
  { function: "CHILD", action: "EXPORT" },
  { function: "CHILD_ENROLLMENT", action: "VIEW" },
  { function: "CHILD_ENROLLMENT", action: "CREATE" },
  { function: "CHILD_ENROLLMENT", action: "UPDATE" },
  { function: "CHILD_ENROLLMENT", action: "DELETE" },
  { function: "CATECHIST", action: "VIEW" },
  { function: "CATECHIST", action: "CREATE" },
  { function: "CATECHIST", action: "UPDATE" },
  { function: "CATECHIST", action: "DELETE" },
  { function: "CATECHIST", action: "IMPORT" },
  { function: "CATECHIST", action: "EXPORT" },
  { function: "CATECHIST_ASSIGNMENT", action: "VIEW" },
  { function: "CATECHIST_ASSIGNMENT", action: "CREATE" },
  { function: "CATECHIST_ASSIGNMENT", action: "DELETE" },
  { function: "LESSON_SCHEDULE", action: "VIEW" },
  { function: "LESSON_SCHEDULE", action: "CREATE" },
  { function: "LESSON_SCHEDULE", action: "UPDATE" },
  { function: "LESSON_SCHEDULE", action: "CANCEL" },
  { function: "CATECHIST_ATTENDANCE", action: "VIEW" },
  { function: "CATECHIST_ATTENDANCE", action: "CREATE" },
  { function: "CATECHIST_ATTENDANCE", action: "UPDATE" },
  { function: "CATECHIST_ATTENDANCE", action: "DELETE" },
  { function: "CATECHIST_QR", action: "VIEW" },
  { function: "CATECHIST_QR", action: "ISSUE" },
  { function: "CATECHIST_QR", action: "EXPORT" },
  { function: "CATECHIST_QR", action: "REISSUE" },
  { function: "QR_ATTENDANCE", action: "SCAN" },
  { function: "CATECHIST_ATTENDANCE_LEAVE", action: "VIEW" },
  { function: "CATECHIST_ATTENDANCE_LEAVE", action: "CREATE" },
  { function: "CATECHIST_ATTENDANCE_LEAVE", action: "UPDATE" },
  { function: "CATECHIST_ATTENDANCE_LEAVE", action: "DELETE" },
  { function: "REPORT", action: "VIEW" },
  { function: "REPORT", action: "EXPORT" },
  { function: "DASHBOARD", action: "VIEW" },
];

export interface PermissionFunctionGroup {
  readonly id: string;
  readonly label: string;
  readonly functions: readonly string[];
}

export const FUNCTION_GROUPS: readonly PermissionFunctionGroup[] = [
  {
    id: "overview",
    label: "Tổng quan",
    functions: ["DASHBOARD"],
  },
  {
    id: "catalog",
    label: "Danh mục",
    functions: ["DIVISION", "ACADEMIC_YEAR", "CLASS"],
  },
  {
    id: "management",
    label: "Quản lý",
    functions: [
      "CHILD",
      "CHILD_ENROLLMENT",
      "CATECHIST",
      "CATECHIST_ASSIGNMENT",
      "CATECHIST_QR",
    ],
  },
  {
    id: "attendance",
    label: "Điểm danh",
    functions: [
      "LESSON_SCHEDULE",
      "CATECHIST_ATTENDANCE",
      "CATECHIST_ATTENDANCE_LEAVE",
      "QR_ATTENDANCE",
      "REPORT",
    ],
  },
];

export const FUNCTION_ORDER: readonly string[] = [
  "ACADEMIC_YEAR",
  "DIVISION",
  "CLASS",
  "CHILD",
  "CHILD_ENROLLMENT",
  "CATECHIST",
  "CATECHIST_ASSIGNMENT",
  "LESSON_SCHEDULE",
  "CATECHIST_ATTENDANCE",
  "CATECHIST_ATTENDANCE_LEAVE",
  "CATECHIST_QR",
  "QR_ATTENDANCE",
  "REPORT",
  "DASHBOARD",
];

export const ACTION_ORDER: readonly string[] = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "IMPORT",
  "EXPORT",
  "CANCEL",
  "ISSUE",
  "REISSUE",
  "SCAN",
];

export const FUNCTION_LABELS: Record<string, string> = {
  ACADEMIC_YEAR: "Năm học",
  DIVISION: "Ngành",
  CLASS: "Lớp học",
  CHILD: "Thiếu nhi",
  CHILD_ENROLLMENT: "Ghi danh thiếu nhi",
  CATECHIST: "Giáo lý viên",
  CATECHIST_ASSIGNMENT: "Phân công giáo lý viên",
  LESSON_SCHEDULE: "Đăng ký lịch điểm danh",
  CATECHIST_ATTENDANCE: "Điểm danh giáo lý viên",
  CATECHIST_ATTENDANCE_LEAVE: "Nghỉ phép giáo lý viên",
  CATECHIST_QR: "Mã QR giáo lý viên",
  QR_ATTENDANCE: "Điểm danh QR",
  REPORT: "Báo cáo điểm danh",
  DASHBOARD: "Bảng điều khiển",
};

export const ACTION_LABELS: Record<string, string> = {
  VIEW: "Xem",
  CREATE: "Thêm",
  UPDATE: "Cập nhật",
  DELETE: "Xóa",
  IMPORT: "Nhập Excel",
  EXPORT: "Xuất Excel",
  CANCEL: "Hủy lịch",
  ISSUE: "Cấp mã",
  REISSUE: "Cấp lại mã",
  SCAN: "Quét mã",
};

export function toPermissionKey(pair: PermissionPair): PermissionKey {
  return `${pair.function}:${pair.action}`;
}

export function permissionKey(fn: string, action: string): PermissionKey {
  return `${fn}:${action}`;
}

export const CATECHIST_VIEW_PERMISSION: PermissionKey = "CATECHIST:VIEW";

export function hasCatechistViewPermission(
  permissions: ReadonlySet<string>,
): boolean {
  return permissions.has(CATECHIST_VIEW_PERMISSION);
}

export const ACADEMIC_YEAR_VIEW_PERMISSION: PermissionKey =
  "ACADEMIC_YEAR:VIEW";

export const ACADEMIC_YEAR_WRITE_PERMISSIONS: readonly PermissionKey[] = [
  "ACADEMIC_YEAR:CREATE",
  "ACADEMIC_YEAR:UPDATE",
  "ACADEMIC_YEAR:DELETE",
];

export type YearReadAccessMode = "all-years" | "current-only";

export type YearScopeMarker = "all" | `current-${string}`;

export interface YearReadQueryScope {
  readonly generation: number;
  readonly accessRevision: number;
  readonly permissions: string;
  readonly yearScopeMode: YearReadAccessMode;
}

export type YearScopeErrorKind =
  | "missing-header"
  | "malformed-header"
  | "scope-mismatch"
  | "missing-current-year";

export const MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE =
  "Chưa có năm học hiện tại được chọn. Vui lòng liên hệ quản trị viên để thiết lập năm học hiện tại.";

export const YEAR_SCOPE_MISMATCH_MESSAGE =
  "Phạm vi năm học đã thay đổi trong khi tải dữ liệu. Vui lòng thử lại.";

export class YearScopeError extends Error {
  constructor(
    readonly kind: YearScopeErrorKind,
    message?: string,
  ) {
    super(
      message ??
        (kind === "missing-current-year"
          ? MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE
          : YEAR_SCOPE_MISMATCH_MESSAGE),
    );
    this.name = "YearScopeError";
  }
}

const CURRENT_YEAR_SCOPE_MARKER_PATTERN = /^current-[0-9a-f]{64}$/;

export function hasAcademicYearViewPermission(
  permissions: ReadonlySet<string>,
): boolean {
  return permissions.has(ACADEMIC_YEAR_VIEW_PERMISSION);
}

export function hasAcademicYearWritePermission(
  permissions: ReadonlySet<string>,
): boolean {
  return ACADEMIC_YEAR_WRITE_PERMISSIONS.some((key) => permissions.has(key));
}

export function getYearReadAccessMode(
  permissions: ReadonlySet<string>,
): YearReadAccessMode {
  return hasAcademicYearWritePermission(permissions)
    ? "all-years"
    : "current-only";
}

export function canSelectAcademicYearFilter(
  permissions: ReadonlySet<string>,
): boolean {
  return (
    hasAcademicYearViewPermission(permissions) &&
    hasAcademicYearWritePermission(permissions)
  );
}

export function normalizeEffectivePermissions(
  permissions: ReadonlySet<string>,
  relevantKeys?: readonly string[],
): string {
  const keys = relevantKeys
    ? relevantKeys.filter((key) => permissions.has(key))
    : [...permissions];
  return [...new Set(keys)].sort().join(",");
}

export function buildYearReadQueryScope(
  access: {
    readonly generation: number;
    readonly accessRevision: number;
    readonly permissions: ReadonlySet<string>;
  },
  relevantKeys?: readonly string[],
): YearReadQueryScope {
  return {
    generation: access.generation,
    accessRevision: access.accessRevision,
    permissions: normalizeEffectivePermissions(
      access.permissions,
      relevantKeys,
    ),
    yearScopeMode: getYearReadAccessMode(access.permissions),
  };
}

export function parseYearScopeMarker(
  raw: string | null | undefined,
): YearScopeMarker | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "all") return "all";
  if (CURRENT_YEAR_SCOPE_MARKER_PATTERN.test(trimmed)) {
    return trimmed as YearScopeMarker;
  }
  return null;
}

export function requireYearScopeMarker(
  raw: string | null | undefined,
): YearScopeMarker {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    throw new YearScopeError("missing-header");
  }
  const parsed = parseYearScopeMarker(raw);
  if (!parsed) {
    throw new YearScopeError("malformed-header");
  }
  return parsed;
}

export function isYearScopeMarkerConsistent(
  markers: readonly (YearScopeMarker | null | undefined)[],
): boolean {
  if (markers.length === 0) return true;
  const first = markers[0];
  if (!first) return false;
  return markers.every((marker) => marker === first);
}

export function isMissingCurrentAcademicYearError(error: unknown): boolean {
  if (error instanceof YearScopeError) {
    return error.kind === "missing-current-year";
  }
  return (
    error instanceof HttpError &&
    error.status === 404 &&
    error.problemCode === "current_academic_year_not_selected"
  );
}

export const CATALOG_ROUTE_PERMISSIONS: Record<string, PermissionKey> = {
  "/academic-years": "ACADEMIC_YEAR:VIEW",
  "/divisions": "DIVISION:VIEW",
  "/classrooms": "CLASS:VIEW",
  "/children": "CHILD:VIEW",
  "/catechists": "CATECHIST:VIEW",
  "/catechist-assignments": "CATECHIST_ASSIGNMENT:VIEW",
  "/attendance-schedules": "LESSON_SCHEDULE:VIEW",
  "/qr-attendance": "QR_ATTENDANCE:SCAN",
  "/reports/catechist-attendance": "REPORT:VIEW",
};

export function getRecognizedInternalPaths(
  isDev = import.meta.env.DEV,
): ReadonlySet<string> {
  const paths = [
    "/",
    "/academic-years",
    "/divisions",
    "/classrooms",
    "/children",
    "/catechists",
    "/catechist-assignments",
    "/attendance-schedules",
    "/catechist-qr-management",
    "/catechist-attendance",
    "/qr-attendance",
    "/reports/catechist-attendance",
    "/admin/accounts",
    "/admin/roles",
    "/admin/dashboards",
  ];
  if (isDev) {
    paths.push("/design-system");
  }
  return new Set(paths);
}

export function sanitizeReturnTo(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  try {
    const parsed = new URL(raw, "http://eym.local");
    if (parsed.origin !== "http://eym.local") {
      return "/";
    }
    const recognized = getRecognizedInternalPaths();
    if (!recognized.has(parsed.pathname)) {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return "/";
  }
}
