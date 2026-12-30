import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import type { YearScopeMarker } from "@/features/access";
import type {
  AcademicYear,
  AcademicYearId,
} from "@/features/academic-years/academicYearsTypes";
import type {
  Catechist,
  CatechistId,
} from "@/features/catechists/catechistsTypes";
import type {
  ClassroomId,
  LiveClassroomRecord,
} from "@/features/classrooms/classroomsTypes";
import type { Division } from "@/features/divisions/divisionTypes";
import type { HttpResponseMeta } from "@/services/http";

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

export interface CatechistAssignmentKey {
  readonly academicYearId: AcademicYearId;
  readonly classroomId: ClassroomId;
  readonly catechistId: CatechistId;
}

export interface LiveCatechistAssignment extends CatechistAssignmentKey {
  readonly id: CatechistAssignmentId;
}

export interface CatechistAssignmentCollectionFilter {
  readonly academicYearId?: AcademicYearId | null;
  readonly classroomId?: ClassroomId | null;
  readonly catechistId?: CatechistId | null;
}

export interface AssignmentClassroomOption {
  readonly id: ClassroomId;
  readonly academicYearId: AcademicYearId;
  readonly classCode: string;
  readonly name: string;
  readonly divisionId?: string;
  readonly division?: string;
}

export interface ScopedAssignmentAcademicYearsResult {
  readonly items: readonly AcademicYear[];
  readonly scopeMarker: YearScopeMarker;
}

export interface ScopedAssignmentClassroomsResult {
  readonly items: readonly LiveClassroomRecord[];
  readonly scopeMarker: YearScopeMarker;
}

export interface CatechistAssignmentListResult {
  readonly items: readonly LiveCatechistAssignment[];
  readonly scopeMarker?: YearScopeMarker;
  readonly responseMeta?: HttpResponseMeta;
  readonly yearScopeMarker?: YearScopeMarker;
}

export interface CatechistAssignmentPagedResult {
  readonly items: readonly LiveCatechistAssignment[];
  readonly page: number;
  readonly pageSize: CatechistAssignmentPageSize;
  readonly totalCount: number;
  readonly scopeMarker: YearScopeMarker;
}

export interface CatechistAssignmentsLiveService {
  list(
    filter?: CatechistAssignmentCollectionFilter,
    signal?: AbortSignal,
  ): Promise<CatechistAssignmentListResult>;
  page?(
    academicYearId: AcademicYearId,
    filter: Pick<CatechistAssignmentCollectionFilter, "classroomId" | "catechistId">,
    paging: { page: number; pageSize: CatechistAssignmentPageSize },
    signal?: AbortSignal,
  ): Promise<CatechistAssignmentPagedResult>;
  listAcademicYears?(
    signal?: AbortSignal,
  ): Promise<ScopedAssignmentAcademicYearsResult>;
  listClassrooms?(
    signal?: AbortSignal,
  ): Promise<ScopedAssignmentClassroomsResult>;
  listDivisions?(signal?: AbortSignal): Promise<readonly Division[]>;
  listCatechists?(signal?: AbortSignal): Promise<readonly Catechist[]>;
  create(
    input: CatechistAssignmentDraft,
    signal?: AbortSignal,
  ): Promise<LiveCatechistAssignment>;
  remove(key: CatechistAssignmentKey, signal?: AbortSignal): Promise<void>;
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
