import type { PermissionKey, PermissionPair } from "./accessTypes";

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
];

export const FUNCTION_ORDER: readonly string[] = [
  "ACADEMIC_YEAR",
  "DIVISION",
  "CLASS",
  "CHILD",
  "CATECHIST",
  "CATECHIST_ASSIGNMENT",
  "LESSON_SCHEDULE",
];

export const ACTION_ORDER: readonly string[] = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "IMPORT",
  "EXPORT",
  "CANCEL",
];

export const FUNCTION_LABELS: Record<string, string> = {
  ACADEMIC_YEAR: "Năm học",
  DIVISION: "Ngành",
  CLASS: "Lớp học",
  CHILD: "Thiếu nhi",
  CATECHIST: "Giáo lý viên",
  CATECHIST_ASSIGNMENT: "Phân công giáo lý viên",
  LESSON_SCHEDULE: "Đăng ký lịch điểm danh",
};

export const ACTION_LABELS: Record<string, string> = {
  VIEW: "Xem",
  CREATE: "Thêm",
  UPDATE: "Cập nhật",
  DELETE: "Xóa",
  IMPORT: "Nhập Excel",
  EXPORT: "Xuất Excel",
  CANCEL: "Hủy lịch",
};

export function toPermissionKey(pair: PermissionPair): PermissionKey {
  return `${pair.function}:${pair.action}`;
}

export function permissionKey(fn: string, action: string): PermissionKey {
  return `${fn}:${action}`;
}

export const CATALOG_ROUTE_PERMISSIONS: Record<string, PermissionKey> = {
  "/academic-years": "ACADEMIC_YEAR:VIEW",
  "/divisions": "DIVISION:VIEW",
  "/classrooms": "CLASS:VIEW",
  "/children": "CHILD:VIEW",
  "/catechists": "CATECHIST:VIEW",
  "/catechist-assignments": "CATECHIST_ASSIGNMENT:VIEW",
  "/attendance-schedules": "LESSON_SCHEDULE:VIEW",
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
    "/admin/accounts",
    "/admin/roles",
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
