import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import type { YearScopeMarker } from "@/features/access";
import type {
  AcademicYear,
  AcademicYearId,
} from "@/features/academic-years/academicYearsTypes";
import type { Division, DivisionId } from "@/features/divisions/divisionTypes";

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
export type SelectedClassroomIds = readonly [ClassroomId, ...ClassroomId[]];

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
  readonly divisionId: DivisionId | null;
  readonly division?: string | null;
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

export interface LiveClassroomRecord {
  readonly id: ClassroomId;
  readonly academicYearId: AcademicYearId;
  readonly classCode: string;
  readonly name: string;
  readonly divisionId: DivisionId;
}

export interface LiveClassroomPage {
  items: LiveClassroomRecord[];
  page: number;
  pageSize: ClassroomPageSize;
  totalCount: number;
  scopeMarker?: YearScopeMarker;
}

export interface ScopedAcademicYearsResult {
  readonly items: readonly AcademicYear[];
  readonly scopeMarker: YearScopeMarker;
}

export interface ScopedClassroomCountsResult {
  readonly items: readonly LiveClassroomRecord[];
  readonly totalCount: number;
  readonly countsByAcademicYear: Readonly<Record<string, number>>;
  readonly countsByDivision: Readonly<Record<string, number>>;
  readonly scopeMarker: YearScopeMarker;
}

export type BulkDeleteFailureKind =
  | "rolled-back"
  | "uncertain"
  | "in-use"
  | "not-found"
  | "forbidden"
  | "validation";

export class ClassroomBulkDeleteError extends Error {
  constructor(
    readonly kind: BulkDeleteFailureKind,
    message: string,
  ) {
    super(message);
    this.name = "ClassroomBulkDeleteError";
  }
}

export interface ClassroomWorkbookTemplate {
  readonly id: string;
  readonly label: string;
  readonly revision: string;
  readonly isDefault: boolean;
  readonly defaultMode: string;
  readonly allowedModes: readonly string[];
}

export interface ClassroomImportIssueItem {
  readonly row: number | null;
  readonly column: string | null;
  readonly code: string;
  readonly message: string;
}

export interface ClassroomImportPreviewResult {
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
  readonly errors: readonly ClassroomImportIssueItem[];
}

export interface ClassroomImportConfirmResult {
  readonly created: number;
  readonly updated: number;
  readonly skipped: number;
}

export interface DownloadedClassroomWorkbook {
  readonly blob: Blob;
  readonly filename: string;
  readonly scopeMarker?: YearScopeMarker;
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

export interface ClassroomsLiveService {
  list(
    query: ClassroomListQuery,
    signal: AbortSignal,
  ): Promise<LiveClassroomPage>;
  listAllForCounts?(
    signal?: AbortSignal,
  ): Promise<ScopedClassroomCountsResult>;
  get?(id: ClassroomId, signal?: AbortSignal): Promise<LiveClassroomRecord>;
  count?(
    filters?: { academicYearId?: string; divisionId?: string },
    signal?: AbortSignal,
  ): Promise<{ totalCount: number; scopeMarker: YearScopeMarker }>;
  listAcademicYears(
    signal?: AbortSignal,
  ): Promise<readonly AcademicYear[] | ScopedAcademicYearsResult>;
  listDivisions(signal?: AbortSignal): Promise<readonly Division[]>;
  create(input: ClassroomDraft): Promise<LiveClassroomRecord>;
  update(id: ClassroomId, input: ClassroomDraft): Promise<LiveClassroomRecord>;
  deleteSelected(ids: SelectedClassroomIds): Promise<void>;
  listImportTemplates(
    signal?: AbortSignal,
  ): Promise<readonly ClassroomWorkbookTemplate[]>;
  downloadBlankTemplate(
    templateId: string,
    signal?: AbortSignal,
  ): Promise<DownloadedClassroomWorkbook>;
  previewImport(
    templateId: string,
    file: Blob,
    mode?: string,
    signal?: AbortSignal,
  ): Promise<ClassroomImportPreviewResult>;
  confirmImport(
    templateId: string,
    file: Blob,
    previewToken: string,
    mode?: string,
    signal?: AbortSignal,
  ): Promise<ClassroomImportConfirmResult>;
  exportWorkbook(
    academicYearId?: AcademicYearId | null,
    signal?: AbortSignal,
  ): Promise<DownloadedClassroomWorkbook>;
}
