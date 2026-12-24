export const pageSizes = [10, 25, 50, 100] as const;
export const childSorts = ["name-asc", "name-desc"] as const;
export const divisions = [
  "Ấu nhi",
  "Thiếu nhi",
  "Nghĩa sĩ",
  "Hiệp sĩ",
] as const;
export type ChildId = string;
export type DateOnly = string;
export type PageSize = (typeof pageSizes)[number];
export type ChildSort = (typeof childSorts)[number];

export interface ChildDraft {
  name: string;
  birthDate: DateOnly;
  division: string;
  classroom: string;
}

export interface Child extends ChildDraft {
  id: ChildId;
}

export interface ChildListQuery {
  readonly q: string;
  readonly division: string | null;
  readonly bornFrom: DateOnly | null;
  readonly bornTo: DateOnly | null;
  readonly sort: ChildSort;
  readonly page: number;
  readonly pageSize: PageSize;
}

export interface ChildPage {
  items: Child[];
  page: number;
  pageSize: PageSize;
  totalCount: number;
}

export type FictionalChildPreview = readonly ChildDraft[];
export interface ImportSummary {
  added: number;
}

export interface ChildrenDemoService {
  list(query: ChildListQuery, signal: AbortSignal): Promise<ChildPage>;
  create(input: ChildDraft): Promise<Child>;
  update(id: ChildId, input: ChildDraft): Promise<Child>;
  remove(id: ChildId): Promise<void>;
  applyImport(preview: FictionalChildPreview): Promise<ImportSummary>;
  snapshot(): readonly Child[];
}
