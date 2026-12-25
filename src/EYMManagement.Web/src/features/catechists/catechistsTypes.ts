import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";

export const catechistPageSizes = standardPageSizes;
export type CatechistPageSize = StandardPageSize;

export const catechistSorts = [
  "saint-name-asc",
  "saint-name-desc",
  "surname-asc",
  "surname-desc",
  "given-name-asc",
  "given-name-desc",
  "birth-date-asc",
  "birth-date-desc",
] as const;

export const catechistSortColumns = {
  "saint-name": "saintName",
  surname: "surnameAndMiddleName",
  "given-name": "givenName",
  "birth-date": "dateOfBirth",
} as const;

export const catechistSortKeys = Object.keys(
  catechistSortColumns,
) as (keyof typeof catechistSortColumns)[];

export type CatechistSort = (typeof catechistSorts)[number];

export function catechistSortKey(sort: CatechistSort) {
  return (
    catechistSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "given-name"
  );
}

export type CatechistId = string;
export type DateOnly = string;

export interface CatechistDraft {
  saintName: string;
  surnameAndMiddleName: string;
  givenName: string;
  dateOfBirth: DateOnly;
}

export interface Catechist extends CatechistDraft {
  id: CatechistId;
}

export interface CatechistListQuery {
  readonly q: string;
  readonly bornFrom: DateOnly | null;
  readonly bornTo: DateOnly | null;
  readonly sort: CatechistSort;
  readonly page: number;
  readonly pageSize: CatechistPageSize;
}

export interface CatechistPage {
  items: Catechist[];
  page: number;
  pageSize: CatechistPageSize;
  totalCount: number;
}

export type FictionalCatechistPreview = readonly CatechistDraft[];

export interface CatechistsDemoService {
  list(query: CatechistListQuery, signal: AbortSignal): Promise<CatechistPage>;
  create(input: CatechistDraft): Promise<Catechist>;
  update(id: CatechistId, input: CatechistDraft): Promise<Catechist>;
  remove(id: CatechistId): Promise<void>;
  applyImport(preview: FictionalCatechistPreview): Promise<{ added: number }>;
  snapshot(): readonly Catechist[];
}
