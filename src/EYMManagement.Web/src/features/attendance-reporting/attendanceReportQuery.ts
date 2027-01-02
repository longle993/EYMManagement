import { z } from "zod";
import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";

export const attendanceReportTabs = [
  "catechists",
  "lessons",
  "details",
] as const;
export type AttendanceReportTab = (typeof attendanceReportTabs)[number];

export interface AttendanceReportUrlQuery {
  readonly tab: AttendanceReportTab;
  readonly academicYearId: string | null;
  readonly fromDate: string | null;
  readonly toDate: string | null;
  readonly divisionId: string | null;
  readonly classroomId: string | null;
  readonly q: string;
  readonly page: number;
  readonly pageSize: StandardPageSize;
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseAttendanceReportQuery(
  params: URLSearchParams,
): AttendanceReportUrlQuery {
  const rawTab = params.get("tab")?.trim() ?? "";
  const tab: AttendanceReportTab =
    rawTab === "lessons" || rawTab === "details" ? rawTab : "catechists";
  const academicYearId = params.get("academicYearId")?.trim() || null;
  const rawFrom = params.get("fromDate")?.trim() ?? "";
  const rawTo = params.get("toDate")?.trim() ?? "";
  const divisionId = params.get("divisionId")?.trim() || null;
  const classroomId = params.get("classroomId")?.trim() || null;
  const q = params.get("q")?.trim() ?? "";
  const page = z.coerce
    .number()
    .int()
    .positive()
    .safe()
    .catch(1)
    .parse(params.get("page"));
  const pageSize = z.coerce
    .number()
    .pipe(z.union(standardPageSizes.map((s) => z.literal(s))))
    .catch(25)
    .parse(params.get("pageSize"));

  return {
    tab,
    academicYearId,
    fromDate: DATE_ONLY_PATTERN.test(rawFrom) ? rawFrom : null,
    toDate: DATE_ONLY_PATTERN.test(rawTo) ? rawTo : null,
    divisionId,
    classroomId,
    q,
    page,
    pageSize,
  };
}

export function serializeAttendanceReportQuery(
  query: AttendanceReportUrlQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  if (query.tab !== "catechists") params.set("tab", query.tab);
  if (query.academicYearId) params.set("academicYearId", query.academicYearId);
  if (query.fromDate) params.set("fromDate", query.fromDate);
  if (query.toDate) params.set("toDate", query.toDate);
  if (query.divisionId) params.set("divisionId", query.divisionId);
  if (query.classroomId) params.set("classroomId", query.classroomId);
  if (query.q.trim()) params.set("q", query.q.trim());
  if (query.page !== 1) params.set("page", String(query.page));
  if (query.pageSize !== 25) params.set("pageSize", String(query.pageSize));
  return params;
}
