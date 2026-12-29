import type { YearReadQueryScope } from "@/features/access";
import type { ClassroomListQuery } from "./classroomsTypes";

export const classroomListKey = ["classrooms", "list"] as const;
export const liveClassroomListKey = ["live", "classrooms", "list"] as const;
export const liveClassroomCountsKey = ["live", "classrooms", "counts"] as const;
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

export const liveClassroomsListKey = (
  scope: YearReadQueryScope,
  query: ClassroomListQuery,
) => [...liveClassroomListKey, scope, query] as const;

export const liveClassroomsCountsKey = (scope: YearReadQueryScope) =>
  [...liveClassroomCountsKey, scope] as const;

export const liveClassroomAcademicYearsLookupKey = (
  scope: YearReadQueryScope,
) => [...classroomAcademicYearsLookupKey, scope] as const;

export const liveClassroomDivisionsLookupKey = (scope: YearReadQueryScope) =>
  [...classroomDivisionsLookupKey, scope] as const;

export const liveClassroomImportTemplatesKey = (scope: YearReadQueryScope) =>
  [...classroomImportTemplatesKey, scope] as const;
