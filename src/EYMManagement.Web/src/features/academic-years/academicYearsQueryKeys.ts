import type { AcademicYearListQuery } from "./academicYearsTypes";

export const academicYearListKey = ["academic-years", "list"] as const;
export const academicYearSummaryKey = ["academic-years", "summary"] as const;
export const academicYearsListKey = (query: AcademicYearListQuery) =>
  [...academicYearListKey, query] as const;
