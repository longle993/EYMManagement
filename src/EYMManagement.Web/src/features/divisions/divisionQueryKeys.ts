import type { YearReadQueryScope } from "@/features/access";
import type { DivisionListQuery } from "./divisionTypes";

export const divisionListKey = ["divisions", "list"] as const;
export const divisionSummaryKey = ["divisions", "summary"] as const;
export const liveDivisionListKey = ["live", "divisions", "list"] as const;
export const liveDivisionClassroomCountsKey = [
  "live",
  "divisions",
  "classroom-counts",
] as const;

export function divisionsListKey(query: DivisionListQuery) {
  return [...divisionListKey, query] as const;
}

export function liveDivisionsListKey(scope: YearReadQueryScope) {
  return [...liveDivisionListKey, scope] as const;
}

export function liveDivisionsClassroomCountsKey(scope: YearReadQueryScope) {
  return [...liveDivisionClassroomCountsKey, scope] as const;
}
