import type { YearReadQueryScope } from "@/features/access";
import type { AcademicYearListQuery } from "./academicYearsTypes";

export const academicYearListKey = ["academic-years", "list"] as const;
export const academicYearSummaryKey = ["academic-years", "summary"] as const;
export const liveAcademicYearListKey = ["live", "academic-years", "list"] as const;
export const liveAcademicYearClassroomCountsKey = [
  "live",
  "academic-years",
  "classroom-counts",
] as const;

export const academicYearsListKey = (query: AcademicYearListQuery) =>
  [...academicYearListKey, query] as const;

export const liveAcademicYearsListKey = (scope: YearReadQueryScope) =>
  [...liveAcademicYearListKey, scope] as const;

export const liveAcademicYearsClassroomCountsKey = (
  scope: YearReadQueryScope,
) => [...liveAcademicYearClassroomCountsKey, scope] as const;
