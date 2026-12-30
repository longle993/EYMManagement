import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import type { YearScopeMarker } from "@/features/access";

export const divisionPageSizes = standardPageSizes;
export type DivisionPageSize = StandardPageSize;

export const divisionSorts = [
  "name-asc",
  "name-desc",
  "classroom-count-asc",
  "classroom-count-desc",
] as const;

export const divisionSortColumns = {
  name: "name",
  "classroom-count": "classroomCount",
} as const;

export const divisionSortKeys = Object.keys(
  divisionSortColumns,
) as (keyof typeof divisionSortColumns)[];

export type DivisionSort = (typeof divisionSorts)[number];

export function divisionSortKey(sort: DivisionSort) {
  return (
    divisionSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "name"
  );
}

export type DivisionId = string;

export interface DivisionDraft {
  name: string;
}

export interface Division extends DivisionDraft {
  id: DivisionId;
}

export interface DivisionRow extends Division {
  classroomCount: number;
}

export interface DivisionTableRow extends Division {
  classroomCount: number | null;
}

export interface DivisionListQuery {
  readonly q: string;
  readonly sort: DivisionSort;
  readonly page: number;
  readonly pageSize: DivisionPageSize;
}

export interface DivisionPage {
  items: DivisionRow[];
  page: number;
  pageSize: DivisionPageSize;
  totalCount: number;
}

export interface DivisionTablePage {
  items: DivisionTableRow[];
  page: number;
  pageSize: DivisionPageSize;
  totalCount: number;
}

export class DivisionRuleError extends Error {
  readonly field?: keyof DivisionDraft;
  constructor(message: string, field?: keyof DivisionDraft) {
    super(message);
    this.name = "DivisionRuleError";
    this.field = field;
  }
}

export interface ScopedDivisionClassroomCounts {
  readonly countsByDivision: Readonly<Record<string, number>>;
  readonly scopeMarker: YearScopeMarker;
}

export interface DivisionsDemoService {
  list(query: DivisionListQuery, signal: AbortSignal): Promise<DivisionPage>;
  create(input: DivisionDraft): Promise<Division>;
  update(id: DivisionId, input: DivisionDraft): Promise<Division>;
  remove(id: DivisionId): Promise<void>;
  snapshot(): readonly Division[];
}

export interface DivisionsLiveService {
  list(signal?: AbortSignal): Promise<Division[]>;
  listClassroomCounts(signal?: AbortSignal): Promise<ScopedDivisionClassroomCounts>;
  page(
    paging: Pick<DivisionListQuery, "page" | "pageSize">,
    signal?: AbortSignal,
  ): Promise<DivisionTablePage>;
  get(id: DivisionId, signal?: AbortSignal): Promise<Division>;
  create(input: DivisionDraft): Promise<Division>;
  update(id: DivisionId, input: DivisionDraft): Promise<Division>;
  remove(id: DivisionId): Promise<void>;
}
