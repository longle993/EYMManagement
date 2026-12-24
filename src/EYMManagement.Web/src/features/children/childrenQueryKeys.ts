import type { ChildListQuery } from "./childrenTypes";

export const childListKey = ["demo", "children", "list"] as const;
export const childSummaryKey = ["demo", "children", "summary"] as const;

export function childrenListKey(query: ChildListQuery) {
  return [...childListKey, query] as const;
}
