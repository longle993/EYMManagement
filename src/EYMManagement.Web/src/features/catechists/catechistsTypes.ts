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
export type SelectedCatechistIds = readonly [CatechistId, ...CatechistId[]];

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

export interface CatechistLookupOption {
  readonly id: CatechistId;
  readonly fullName: string;
  readonly dateOfBirth: DateOnly;
}

export interface CatechistLookupPage {
  readonly items: readonly CatechistLookupOption[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

export interface CatechistLookupApi {
  search(
    params: { q?: string; page: number; pageSize: number },
    signal?: AbortSignal,
  ): Promise<CatechistLookupPage>;
  getById(
    id: CatechistId,
    signal?: AbortSignal,
  ): Promise<CatechistLookupOption | null>;
}

export type BulkDeleteFailureKind =
  | "rolled-back"
  | "uncertain"
  | "in-use"
  | "not-found"
  | "forbidden"
  | "validation";

export class CatechistBulkDeleteError extends Error {
  constructor(
    readonly kind: BulkDeleteFailureKind,
    message: string,
  ) {
    super(message);
    this.name = "CatechistBulkDeleteError";
  }
}

export interface CatechistWorkbookTemplate {
  readonly id: string;
  readonly label: string;
  readonly revision: string;
  readonly isDefault: boolean;
  readonly defaultMode: string;
  readonly allowedModes: readonly string[];
}

export interface CatechistImportIssueItem {
  readonly row: number | null;
  readonly column: string | null;
  readonly code: string;
  readonly message: string;
}

export interface CatechistImportPreviewResult {
  readonly valid: boolean;
  readonly mode: string;
  readonly templateRevision: string;
  readonly previewToken: string | null;
  readonly expiresAtUtc: string | null;
  readonly summary: {
    readonly creates: number;
    readonly updates: number;
    readonly skips: number;
    readonly errors: number;
    readonly countsComplete: boolean;
  };
  readonly errors: readonly CatechistImportIssueItem[];
}

export interface CatechistImportConfirmResult {
  readonly created: number;
  readonly updated: number;
  readonly skipped: number;
}

export interface DownloadedCatechistWorkbook {
  readonly blob: Blob;
  readonly filename: string;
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

export interface CatechistsLiveService {
  list(query: CatechistListQuery, signal: AbortSignal): Promise<CatechistPage>;
  create(input: CatechistDraft): Promise<Catechist>;
  update(id: CatechistId, input: CatechistDraft): Promise<Catechist>;
  deleteSelected(ids: SelectedCatechistIds): Promise<void>;
  listImportTemplates(
    signal?: AbortSignal,
  ): Promise<readonly CatechistWorkbookTemplate[]>;
  downloadBlankTemplate(
    templateId: string,
    signal?: AbortSignal,
  ): Promise<DownloadedCatechistWorkbook>;
  previewImport(
    templateId: string,
    file: Blob,
    mode?: string,
    signal?: AbortSignal,
  ): Promise<CatechistImportPreviewResult>;
  confirmImport(
    templateId: string,
    file: Blob,
    previewToken: string,
    mode?: string,
    signal?: AbortSignal,
  ): Promise<CatechistImportConfirmResult>;
  exportWorkbook(signal?: AbortSignal): Promise<DownloadedCatechistWorkbook>;
}
