import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import type { AcademicYearId } from "@/features/academic-years/academicYearsTypes";
import type { CatechistId } from "@/features/catechists/catechistsTypes";
import type { ClassroomId } from "@/features/classrooms/classroomsTypes";

export const catechistAssignmentPageSizes = standardPageSizes;
export type CatechistAssignmentPageSize = StandardPageSize;

export const catechistAssignmentSorts = [
  "class-code-asc",
  "class-code-desc",
  "classroom-name-asc",
  "classroom-name-desc",
  "academic-year-asc",
  "academic-year-desc",
  "division-asc",
  "division-desc",
  "catechist-asc",
  "catechist-desc",
] as const;

export const catechistAssignmentSortColumns = {
  "academic-year": "academicYearName",
  "class-code": "classCode",
  "classroom-name": "classroomName",
  division: "divisionName",
  catechist: "catechistName",
} as const;

export const catechistAssignmentSortKeys = Object.keys(
  catechistAssignmentSortColumns,
) as (keyof typeof catechistAssignmentSortColumns)[];

export type CatechistAssignmentSort = (typeof catechistAssignmentSorts)[number];

export function catechistAssignmentSortKey(sort: CatechistAssignmentSort) {
  return (
    catechistAssignmentSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "class-code"
  );
}

export type CatechistAssignmentId = string;

export interface CatechistAssignmentDraft {
  academicYearId: AcademicYearId;
  classroomId: ClassroomId;
  catechistId: CatechistId;
}

export interface CatechistAssignment {
  id: CatechistAssignmentId;
  classroomId: ClassroomId;
  catechistId: CatechistId;
}

export interface CatechistAssignmentRow extends CatechistAssignment {
  academicYearId: AcademicYearId;
  academicYearName: string;
  classCode: string;
  classroomName: string;
  divisionName: string;
  catechistName: string;
}

export interface CatechistAssignmentListQuery {
  readonly q: string;
  readonly academicYearId: AcademicYearId | null;
  readonly classroomId: ClassroomId | null;
  readonly catechistId: CatechistId | null;
  readonly sort: CatechistAssignmentSort;
  readonly page: number;
  readonly pageSize: CatechistAssignmentPageSize;
}

export interface CatechistAssignmentPage {
  items: CatechistAssignmentRow[];
  page: number;
  pageSize: CatechistAssignmentPageSize;
  totalCount: number;
}

export class CatechistAssignmentRuleError extends Error {
  readonly field?: keyof CatechistAssignmentDraft;
  constructor(message: string, field?: keyof CatechistAssignmentDraft) {
    super(message);
    this.name = "CatechistAssignmentRuleError";
    this.field = field;
  }
}

export interface CatechistAssignmentsDemoService {
  list(
    query: CatechistAssignmentListQuery,
    signal: AbortSignal,
  ): Promise<CatechistAssignmentPage>;
  create(input: CatechistAssignmentDraft): Promise<CatechistAssignment>;
  remove(id: CatechistAssignmentId): Promise<void>;
  countByClassroom(classroomId: ClassroomId): number;
  countByCatechist(catechistId: CatechistId): number;
  snapshot(): readonly CatechistAssignment[];
}
