import type { ClassroomListQuery } from "./classroomsTypes";

export const classroomListKey = ["classrooms", "list"] as const;
export const liveClassroomListKey = ["live", "classrooms", "list"] as const;
export const classroomSummaryKey = ["demo", "classrooms", "summary"] as const;
export const classroomAcademicYearsLookupKey = [
  "classrooms",
  "lookup",
  "academic-years",
] as const;
export const classroomDivisionsLookupKey = [
  "classrooms",
  "lookup",
  "divisions",
] as const;
export const demoClassroomAcademicYearsLookupKey = [
  ...classroomSummaryKey,
  "lookup",
  "academic-years",
] as const;
export const demoClassroomDivisionsLookupKey = [
  ...classroomSummaryKey,
  "lookup",
  "divisions",
] as const;
export const classroomImportTemplatesKey = [
  "classrooms",
  "import",
  "templates",
] as const;

export const classroomsListKey = (query: ClassroomListQuery) =>
  [...classroomListKey, query] as const;

export const liveClassroomsListKey = (query: ClassroomListQuery) =>
  [...liveClassroomListKey, query] as const;
