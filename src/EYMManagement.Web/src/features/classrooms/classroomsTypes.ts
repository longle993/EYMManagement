import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import type { AcademicYearId } from "@/features/academic-years/academicYearsTypes";
import type { DivisionId } from "@/features/divisions/divisionTypes";

export const classroomPageSizes = standardPageSizes;
export type ClassroomPageSize = StandardPageSize;

export const classroomSorts = [
  "code-asc",
  "code-desc",
  "name-asc",
  "name-desc",
  "academic-year-asc",
  "academic-year-desc",
  "division-asc",
  "division-desc",
] as const;

export const classroomSortColumns = {
  code: "classCode",
  name: "name",
  "academic-year": "academicYearName",
  division: "division",
} as const;

export const classroomSortKeys = Object.keys(
  classroomSortColumns,
) as (keyof typeof classroomSortColumns)[];

export type ClassroomSort = (typeof classroomSorts)[number];

export function classroomSortKey(sort: ClassroomSort) {
  return (
    classroomSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "code"
  );
}

export type ClassroomId = string;

export interface ClassroomDraft {
  academicYearId: AcademicYearId;
  classCode: string;
  name: string;
  division: string;
}

export interface Classroom extends ClassroomDraft {
  id: ClassroomId;
  divisionId?: DivisionId;
}

export interface ClassroomRow extends Classroom {
  academicYearName: string;
}

export interface ClassroomListQuery {
  readonly q: string;
  readonly academicYearId: AcademicYearId | null;
  readonly division: string | null;
  readonly sort: ClassroomSort;
  readonly page: number;
  readonly pageSize: ClassroomPageSize;
}

export interface ClassroomPage {
  items: ClassroomRow[];
  page: number;
  pageSize: ClassroomPageSize;
  totalCount: number;
}

export type FictionalClassroomPreview = readonly ClassroomDraft[];

export class ClassroomRuleError extends Error {
  readonly field?: keyof ClassroomDraft;
  constructor(message: string, field?: keyof ClassroomDraft) {
    super(message);
    this.name = "ClassroomRuleError";
    this.field = field;
  }
}

export interface ClassroomsDemoService {
  list(query: ClassroomListQuery, signal: AbortSignal): Promise<ClassroomPage>;
  create(input: ClassroomDraft): Promise<Classroom>;
  update(id: ClassroomId, input: ClassroomDraft): Promise<Classroom>;
  remove(id: ClassroomId): Promise<void>;
  applyImport(preview: FictionalClassroomPreview): Promise<{ added: number }>;
  countByAcademicYear(academicYearId: AcademicYearId): number;
  countByDivision(divisionId: DivisionId): number;
  snapshot(): readonly Classroom[];
}
