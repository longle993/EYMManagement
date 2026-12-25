import type { CatechistAssignmentListQuery } from "./catechistAssignmentTypes";

export const catechistAssignmentListKey = [
  "catechist-assignments",
  "list",
] as const;
export const catechistAssignmentSummaryKey = [
  "catechist-assignments",
  "summary",
] as const;

export function catechistAssignmentsListKey(
  query: CatechistAssignmentListQuery,
) {
  return [...catechistAssignmentListKey, query] as const;
}
