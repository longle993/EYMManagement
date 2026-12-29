import type { YearReadQueryScope } from "@/features/access";
import type {
  CatechistAssignmentCollectionFilter,
  CatechistAssignmentListQuery,
} from "./catechistAssignmentTypes";

export const catechistAssignmentListKey = [
  "catechist-assignments",
  "list",
] as const;
export const catechistAssignmentSummaryKey = [
  "catechist-assignments",
  "summary",
] as const;
export const liveCatechistAssignmentListKey = [
  "catechist-assignments",
  "live",
  "list",
] as const;
export const catechistAssignmentAcademicYearsLookupKey = [
  "catechist-assignments",
  "lookup",
  "academic-years",
] as const;
export const catechistAssignmentClassroomsLookupKey = [
  "catechist-assignments",
  "lookup",
  "classrooms",
] as const;
export const catechistAssignmentDivisionsLookupKey = [
  "catechist-assignments",
  "lookup",
  "divisions",
] as const;
export const catechistAssignmentCatechistsLookupKey = [
  "catechist-assignments",
  "lookup",
  "catechists",
] as const;

export function catechistAssignmentsListKey(
  query: CatechistAssignmentListQuery,
) {
  return [...catechistAssignmentListKey, query] as const;
}

export function liveCatechistAssignmentsListKey(
  scope: YearReadQueryScope,
  filter: CatechistAssignmentCollectionFilter,
) {
  return [...liveCatechistAssignmentListKey, scope, filter] as const;
}

export function liveCatechistAssignmentAcademicYearsLookupKey(
  scope: YearReadQueryScope,
) {
  return [...catechistAssignmentAcademicYearsLookupKey, scope] as const;
}

export function liveCatechistAssignmentClassroomsLookupKey(
  scope: YearReadQueryScope,
) {
  return [...catechistAssignmentClassroomsLookupKey, scope] as const;
}

export function liveCatechistAssignmentDivisionsLookupKey(
  scope: YearReadQueryScope,
) {
  return [...catechistAssignmentDivisionsLookupKey, scope] as const;
}

export function liveCatechistAssignmentCatechistsLookupKey(
  scope: YearReadQueryScope,
) {
  return [...catechistAssignmentCatechistsLookupKey, scope] as const;
}
