export const pageSizes = [10, 25, 50, 100] as const;

export const childSorts = [
  "name-asc",
  "name-desc",
  "birth-date-asc",
  "birth-date-desc",
  "division-asc",
  "division-desc",
  "classroom-asc",
  "classroom-desc",
] as const;

export const childSortColumns = {
  name: "name",
  "birth-date": "birthDate",
  division: "division",
  classroom: "classroom",
} as const;

export const childSortKeys = Object.keys(
  childSortColumns,
) as (keyof typeof childSortColumns)[];

export function childSortKey(sort: ChildSort) {
  return (
    childSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "name"
  );
}

export const liveChildSorts = [
  "name-asc",
  "name-desc",
  "birth-date-asc",
  "birth-date-desc",
] as const;

export const liveChildSortColumns = {
  name: "fullName",
  "birth-date": "dateOfBirth",
} as const;

export const liveChildSortKeys = Object.keys(
  liveChildSortColumns,
) as (keyof typeof liveChildSortColumns)[];

export type LiveChildSort = (typeof liveChildSorts)[number];

export function liveChildSortKey(sort: LiveChildSort | ChildSort) {
  return (
    liveChildSortKeys.find(
      (key) => sort === `${key}-asc` || sort === `${key}-desc`,
    ) ?? "name"
  );
}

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
export type SelectedChildIds = readonly [ChildId, ...ChildId[]];

export interface ChildDraft {
  name: string;
  birthDate: DateOnly;
  division: string;
  divisionId?: string;
  classroom: string;
}

export interface Child extends ChildDraft {
  id: ChildId;
}

export interface LiveChildDraft {
  saintName: string;
  surnameAndMiddleName: string;
  givenName: string;
  dateOfBirth: DateOnly;
  parentPhone: string;
}

export interface LiveChild extends LiveChildDraft {
  id: ChildId;
  fullName: string;
}

export interface ChildListQuery {
  readonly q: string;
  readonly division?: string | null;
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

export interface LiveChildPage {
  items: LiveChild[];
  page: number;
  pageSize: PageSize;
  totalCount: number;
}

export type BulkDeleteFailureKind =
  | "rolled-back"
  | "uncertain"
  | "in-use"
  | "not-found"
  | "forbidden"
  | "validation";

export class ChildBulkDeleteError extends Error {
  constructor(
    readonly kind: BulkDeleteFailureKind,
    message: string,
  ) {
    super(message);
    this.name = "ChildBulkDeleteError";
  }
}

export interface ChildWorkbookTemplate {
  readonly id: string;
  readonly label: string;
  readonly revision: string;
  readonly isDefault: boolean;
  readonly defaultMode: string;
  readonly allowedModes: readonly string[];
}

export interface ChildImportIssueItem {
  readonly row: number | null;
  readonly column: string | null;
  readonly code: string;
  readonly message: string;
}

export interface ChildImportPreviewResult {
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
  readonly errors: readonly ChildImportIssueItem[];
}

export interface ChildImportConfirmResult {
  readonly created: number;
  readonly updated: number;
  readonly skipped: number;
}

export interface DownloadedWorkbook {
  readonly blob: Blob;
  readonly filename: string;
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

export interface ChildrenLiveService {
  list(query: ChildListQuery, signal: AbortSignal): Promise<LiveChildPage>;
  get?(id: ChildId, signal?: AbortSignal): Promise<LiveChild>;
  create(input: LiveChildDraft): Promise<LiveChild>;
  update(id: ChildId, input: LiveChildDraft): Promise<LiveChild>;
  deleteSelected(ids: SelectedChildIds): Promise<void>;
  listImportTemplates(
    signal?: AbortSignal,
  ): Promise<readonly ChildWorkbookTemplate[]>;
  downloadBlankTemplate(
    templateId: string,
    signal?: AbortSignal,
  ): Promise<DownloadedWorkbook>;
  previewImport(
    templateId: string,
    file: Blob,
    mode?: string,
    signal?: AbortSignal,
  ): Promise<ChildImportPreviewResult>;
  confirmImport(
    templateId: string,
    file: Blob,
    previewToken: string,
    mode?: string,
    signal?: AbortSignal,
  ): Promise<ChildImportConfirmResult>;
  exportWorkbook(signal?: AbortSignal): Promise<DownloadedWorkbook>;
}
