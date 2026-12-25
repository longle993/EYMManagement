import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";

export const academicYearPageSizes = standardPageSizes;
export type AcademicYearPageSize = StandardPageSize;

export const academicYearSorts = [
  "name-asc",
  "name-desc",
  "start-date-asc",
  "start-date-desc",
  "end-date-asc",
  "end-date-desc",
] as const;

export const academicYearSortColumns = {
  name: "name",
  "start-date": "startDate",
  "end-date": "endDate",
} as const;

export const academicYearSortKeys = Object.keys(
  academicYearSortColumns,
) as (keyof typeof academicYearSortColumns)[];

export type AcademicYearSort = (typeof academicYearSorts)[number];

export function academicYearSortKey(sort: AcademicYearSort) {
  return (
    academicYearSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "start-date"
  );
}

export type AcademicYearId = string;
export type DateOnly = string;

export interface AcademicYearDraft {
  name: string;
  startDate: DateOnly;
  endDate: DateOnly;
}

export interface AcademicYear extends AcademicYearDraft {
  id: AcademicYearId;
}

export interface AcademicYearRow extends AcademicYear {
  classroomCount: number;
}

export interface AcademicYearListQuery {
  readonly q: string;
  readonly sort: AcademicYearSort;
  readonly page: number;
  readonly pageSize: AcademicYearPageSize;
}

export interface AcademicYearPage {
  items: AcademicYearRow[];
  page: number;
  pageSize: AcademicYearPageSize;
  totalCount: number;
}

export class AcademicYearRuleError extends Error {
  readonly field?: keyof AcademicYearDraft;
  constructor(message: string, field?: keyof AcademicYearDraft) {
    super(message);
    this.name = "AcademicYearRuleError";
    this.field = field;
  }
}

export interface AcademicYearsDemoService {
  list(
    query: AcademicYearListQuery,
    signal: AbortSignal,
  ): Promise<AcademicYearPage>;
  create(input: AcademicYearDraft): Promise<AcademicYear>;
  update(id: AcademicYearId, input: AcademicYearDraft): Promise<AcademicYear>;
  remove(id: AcademicYearId): Promise<void>;
  snapshot(): readonly AcademicYear[];
}
