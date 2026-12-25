import type { DivisionListQuery } from "./divisionTypes";

export const divisionListKey = ["divisions", "list"] as const;
export const divisionSummaryKey = ["divisions", "summary"] as const;

export function divisionsListKey(query: DivisionListQuery) {
  return [...divisionListKey, query] as const;
}
