import { z } from "zod";
import {
  buildYearReadQueryScope,
  MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
  type PublicSessionState,
  type WebAccessSession,
  type YearReadQueryScope,
} from "@/features/access";
import { getApiCatalogAcademicYears } from "@/services/generated/academic-years/academic-years";
import {
  exportAttendanceReport,
  getAttendanceReport,
} from "@/services/generated/attendance-report/attendance-report";
import { HttpError } from "@/services/http";
import type {
  AttendanceReportTab,
  AttendanceReportUrlQuery,
} from "./attendanceReportQuery";

export interface ReportAcademicYearOption {
  readonly id: string;
  readonly name: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly isCurrent: boolean;
}

export interface ReportCohortOption {
  readonly id: string;
  readonly name: string;
  readonly divisionId: string | null;
}

export interface AttendanceReportSummaryModel {
  readonly totalCatechists: number;
  readonly totalLessons: number;
  readonly present: number;
  readonly onTime: number;
  readonly late: number;
  readonly absent: number;
  readonly excused: number;
  readonly unexcused: number;
  readonly rateNumerator: number;
  readonly rateDenominator: number;
  readonly attendanceRate: number | null;
}

export interface AttendanceReportRowModel {
  readonly catechistId: string | null;
  readonly catechistName: string | null;
  readonly scheduleId: string | null;
  readonly scheduleName: string | null;
  readonly lessonDate: string | null;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly checkedInAt: string | null;
  readonly status: string | null;
  readonly minutesLate: number | null;
  readonly expected: number | null;
  readonly totalLessons: number | null;
  readonly present: number | null;
  readonly onTime: number | null;
  readonly late: number | null;
  readonly absent: number | null;
  readonly excused: number | null;
  readonly unexcused: number | null;
  readonly rateNumerator: number | null;
  readonly rateDenominator: number | null;
  readonly attendanceRate: number | null;
  readonly classroomLabels: readonly string[];
  readonly divisionLabels: readonly string[];
}

export interface AttendanceReportModel {
  readonly academicYearId: string;
  readonly academicYearName: string | null;
  readonly fromDate: string;
  readonly toDate: string | null;
  readonly tab: AttendanceReportTab;
  readonly page: number;
  readonly pageSize: number;
  readonly totalCount: number;
  readonly summary: AttendanceReportSummaryModel;
  readonly items: readonly AttendanceReportRowModel[];
  readonly filterOptions: {
    readonly academicYears: readonly ReportAcademicYearOption[];
    readonly divisions: readonly ReportCohortOption[];
    readonly classrooms: readonly ReportCohortOption[];
  };
}

export class AttendanceReportError extends Error {
  constructor(
    message: string,
    readonly kind:
      | "forbidden"
      | "validation"
      | "missing-current-year"
      | "not-found"
      | "stale-access"
      | "unavailable",
  ) {
    super(message);
    this.name = "AttendanceReportError";
  }
}

export const REPORT_CORE_PERMISSIONS = [
  "REPORT:VIEW",
  "CATECHIST_ATTENDANCE:VIEW",
  "CATECHIST:VIEW",
  "LESSON_SCHEDULE:VIEW",
] as const;

export const REPORT_SCOPE_PERMISSIONS = [
  ...REPORT_CORE_PERMISSIONS,
  "REPORT:EXPORT",
  "ACADEMIC_YEAR:VIEW",
  "ACADEMIC_YEAR:CREATE",
  "ACADEMIC_YEAR:UPDATE",
  "ACADEMIC_YEAR:DELETE",
  "DIVISION:VIEW",
  "CLASS:VIEW",
  "CATECHIST_ASSIGNMENT:VIEW",
] as const;

export function hasCoreReportPermissions(
  permissions: ReadonlySet<string>,
): boolean {
  return REPORT_CORE_PERMISSIONS.every((key) => permissions.has(key));
}

export function hasExportReportPermissions(
  permissions: ReadonlySet<string>,
): boolean {
  return (
    hasCoreReportPermissions(permissions) &&
    permissions.has("REPORT:EXPORT") &&
    permissions.has("ACADEMIC_YEAR:VIEW")
  );
}

export function isExportQueryAuthorized(
  permissions: ReadonlySet<string>,
  query: Pick<AttendanceReportUrlQuery, "divisionId" | "classroomId">,
): boolean {
  if (!hasExportReportPermissions(permissions)) {
    return false;
  }
  if (
    query.divisionId &&
    !(
      permissions.has("CATECHIST_ASSIGNMENT:VIEW") &&
      permissions.has("DIVISION:VIEW")
    )
  ) {
    return false;
  }
  if (
    query.classroomId &&
    !(
      permissions.has("CATECHIST_ASSIGNMENT:VIEW") &&
      permissions.has("CLASS:VIEW")
    )
  ) {
    return false;
  }
  return true;
}

export function isExportScopeMatching(
  current: Pick<
    PublicSessionState,
    "status" | "generation" | "accessRevision" | "permissions"
  >,
  captured: YearReadQueryScope,
  query: Pick<AttendanceReportUrlQuery, "divisionId" | "classroomId">,
): boolean {
  if (current.status !== "verified") {
    return false;
  }
  if (!isExportQueryAuthorized(current.permissions, query)) {
    return false;
  }
  const currentScope = buildYearReadQueryScope(
    current,
    REPORT_SCOPE_PERMISSIONS,
  );
  return (
    currentScope.generation === captured.generation &&
    currentScope.accessRevision === captured.accessRevision &&
    currentScope.permissions === captured.permissions &&
    currentScope.yearScopeMode === captured.yearScopeMode
  );
}

const optNumber = z
  .union([z.number(), z.string()])
  .transform((v) => Number(v))
  .nullable()
  .optional()
  .transform((v) => (v === undefined || v === null || Number.isNaN(v) ? null : v));

const reqNumber = z
  .union([z.number(), z.string()])
  .transform((v) => Number(v));

const optionSchema = z.object({
  id: z.string(),
  name: z.string(),
  divisionId: z.string().nullable().optional().transform((v) => v ?? null),
});

const yearOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  isCurrent: z.boolean().optional().default(false),
});

const summarySchema = z.object({
  totalCatechists: reqNumber,
  totalLessons: reqNumber,
  present: reqNumber,
  onTime: reqNumber,
  late: reqNumber,
  absent: reqNumber,
  excused: reqNumber,
  unexcused: reqNumber,
  rateNumerator: reqNumber,
  rateDenominator: reqNumber,
  attendanceRate: optNumber,
});

const rowSchema = z.object({
  catechistId: z.string().nullable().optional().transform((v) => v ?? null),
  catechistName: z.string().nullable().optional().transform((v) => v ?? null),
  scheduleId: z.string().nullable().optional().transform((v) => v ?? null),
  scheduleName: z.string().nullable().optional().transform((v) => v ?? null),
  lessonDate: z.string().nullable().optional().transform((v) => v ?? null),
  startTime: z.string().nullable().optional().transform((v) => v ?? null),
  endTime: z.string().nullable().optional().transform((v) => v ?? null),
  checkedInAt: z.string().nullable().optional().transform((v) => v ?? null),
  status: z.string().nullable().optional().transform((v) => v ?? null),
  minutesLate: optNumber,
  expected: optNumber,
  totalLessons: optNumber,
  present: optNumber,
  onTime: optNumber,
  late: optNumber,
  absent: optNumber,
  excused: optNumber,
  unexcused: optNumber,
  rateNumerator: optNumber,
  rateDenominator: optNumber,
  attendanceRate: optNumber,
  classroomLabels: z
    .array(z.string())
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  divisionLabels: z
    .array(z.string())
    .nullable()
    .optional()
    .transform((v) => v ?? []),
});

const reportDtoSchema = z.object({
  academicYearId: z.string(),
  academicYearName: z.string().nullable(),
  fromDate: z.string(),
  toDate: z.string().nullable(),
  tab: z.enum(["catechists", "lessons", "details"]),
  page: reqNumber,
  pageSize: reqNumber,
  totalCount: reqNumber,
  summary: summarySchema,
  items: z.array(rowSchema),
  filterOptions: z.object({
    academicYears: z.array(yearOptionSchema),
    divisions: z.array(optionSchema),
    classrooms: z.array(optionSchema),
  }),
});

function combineSignals(
  a?: AbortSignal,
  b?: AbortSignal,
): AbortSignal | undefined {
  if (a && b && typeof AbortSignal.any === "function") {
    return AbortSignal.any([a, b]);
  }
  return a ?? b;
}

function classifyReportError(
  error: unknown,
  fallback: string,
): AttendanceReportError {
  if (error instanceof AttendanceReportError) return error;
  if (error instanceof HttpError) {
    if (error.status === 403 || error.kind === "forbidden") {
      return new AttendanceReportError(
        "Bạn không có quyền truy cập dữ liệu báo cáo điểm danh.",
        "forbidden",
      );
    }
    if (error.problemCode === "current_academic_year_not_selected") {
      return new AttendanceReportError(
        MISSING_CURRENT_ACADEMIC_YEAR_MESSAGE,
        "missing-current-year",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new AttendanceReportError(
        "Khoảng ngày không hợp lệ hoặc nằm ngoài phạm vi năm học đã chọn.",
        "validation",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new AttendanceReportError(
        "Không tìm thấy năm học hoặc bộ lọc phù hợp trong phạm vi truy cập.",
        "not-found",
      );
    }
    if (error.status === 503 || error.problemCode === "storage_busy") {
      return new AttendanceReportError(
        "Hệ thống lưu trữ đang bận hoặc gặp lỗi. Vui lòng thử lại.",
        "unavailable",
      );
    }
  }
  return new AttendanceReportError(fallback, "unavailable");
}

export interface AttendanceReportService {
  listEligibleYears(signal?: AbortSignal): Promise<ReportAcademicYearOption[]>;
  read(
    query: AttendanceReportUrlQuery,
    signal?: AbortSignal,
  ): Promise<AttendanceReportModel>;
  exportWorkbook(
    query: AttendanceReportUrlQuery,
    signal?: AbortSignal,
  ): Promise<Blob | null>;
}

export function createAttendanceReportService(
  session: WebAccessSession,
): AttendanceReportService {
  return {
    async listEligibleYears(signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogAcademicYears({
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return raw
        .map((year) => ({
          id: year.id,
          name: year.name,
          startDate: year.startDate,
          endDate: year.endDate,
          isCurrent: Boolean(year.isCurrent),
        }))
        .sort((a, b) => {
          if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
          return b.startDate.localeCompare(a.startDate);
        });
    },

    async read(query, signal) {
      const initial = session.state();
      if (
        initial.status !== "verified" ||
        !hasCoreReportPermissions(initial.permissions)
      ) {
        throw new AttendanceReportError(
          "Bạn không có quyền truy cập dữ liệu báo cáo điểm danh.",
          "forbidden",
        );
      }

      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getAttendanceReport(
            {
              tab: query.tab,
              page: query.page,
              pageSize: query.pageSize,
              ...(query.academicYearId
                ? { academicYearId: query.academicYearId }
                : {}),
              ...(query.fromDate ? { fromDate: query.fromDate } : {}),
              ...(query.toDate ? { toDate: query.toDate } : {}),
              ...(query.divisionId ? { divisionId: query.divisionId } : {}),
              ...(query.classroomId ? { classroomId: query.classroomId } : {}),
              ...(query.q.trim() ? { q: query.q.trim() } : {}),
            },
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );

        // Discard any response whose access scope changed while the request was in flight (TC-11).
        const after = session.state();
        if (
          after.status !== "verified" ||
          after.generation !== initial.generation ||
          after.accessRevision !== initial.accessRevision ||
          !hasCoreReportPermissions(after.permissions)
        ) {
          throw new AttendanceReportError(
            "Quyền truy cập đã thay đổi trong khi tải báo cáo.",
            "stale-access",
          );
        }

        const parsed = reportDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyReportError(
          error,
          "Không thể tải báo cáo điểm danh giáo lý viên.",
        );
      }
    },

    async exportWorkbook(query, signal) {
      const initial = session.state();
      const initialScope = buildYearReadQueryScope(
        initial,
        REPORT_SCOPE_PERMISSIONS,
      );
      if (!isExportScopeMatching(initial, initialScope, query)) {
        throw new AttendanceReportError(
          "Bạn không có quyền xuất tệp Excel báo cáo điểm danh.",
          "forbidden",
        );
      }

      try {
        const raw = await session.withToken((token, sessionSignal) =>
          exportAttendanceReport(
            {
              ...(query.academicYearId
                ? { academicYearId: query.academicYearId }
                : {}),
              ...(query.fromDate ? { fromDate: query.fromDate } : {}),
              ...(query.toDate ? { toDate: query.toDate } : {}),
              ...(query.divisionId ? { divisionId: query.divisionId } : {}),
              ...(query.classroomId ? { classroomId: query.classroomId } : {}),
              ...(query.q.trim() ? { q: query.q.trim() } : {}),
            },
            {
              bearerToken: token,
              signal: combineSignals(signal, sessionSignal),
            },
          ),
        );

        // Discard any pending workbook if access generation, revision, or required/year-scope grants changed (AR-CVG-02).
        const after = session.state();
        if (
          signal?.aborted ||
          !isExportScopeMatching(after, initialScope, query)
        ) {
          throw new AttendanceReportError(
            "Quyền truy cập đã thay đổi trong khi xuất báo cáo.",
            "stale-access",
          );
        }

        if (!(raw instanceof Blob) || raw.size === 0) {
          return null;
        }
        return raw;
      } catch (error) {
        throw classifyReportError(
          error,
          "Không thể xuất tệp Excel báo cáo điểm danh.",
        );
      }
    },
  };
}
