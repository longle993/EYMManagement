import { z } from "zod";
import {
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import { getVietnamViewMonth } from "./catechistAttendanceTime";

export interface CatechistAttendanceListQuery {
  readonly month: string;
  readonly catechistId: string | null;
  readonly scheduleId: string | null;
  readonly lessonDate: string | null;
  readonly page: number;
  readonly pageSize: StandardPageSize;
}

const VIEW_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function createCatechistAttendanceQueryCodec(now: () => Date = () => new Date()) {
  const defaultMonth = () => getVietnamViewMonth(now());

  const parse = (params: URLSearchParams): CatechistAttendanceListQuery => {
    const rawMonth = params.get("month")?.trim() ?? "";
    const month = VIEW_MONTH_PATTERN.test(rawMonth) ? rawMonth : defaultMonth();
    const rawCatechist = params.get("catechistId")?.trim() ?? "";
    const rawSchedule = params.get("scheduleId")?.trim() ?? "";
    const rawDate = params.get("lessonDate")?.trim() ?? "";
    const page = z.coerce.number().int().positive().safe().catch(1).parse(params.get("page"));
    const pageSize = z.coerce
      .number()
      .pipe(z.union(standardPageSizes.map((s) => z.literal(s))))
      .catch(25)
      .parse(params.get("pageSize"));

    return {
      month,
      catechistId: rawCatechist || null,
      scheduleId: rawSchedule || null,
      lessonDate: DATE_ONLY_PATTERN.test(rawDate) ? rawDate : null,
      page,
      pageSize,
    };
  };

  const serialize = (query: CatechistAttendanceListQuery): URLSearchParams => {
    const params = new URLSearchParams();
    if (query.month && query.month !== defaultMonth()) {
      params.set("month", query.month);
    }
    if (query.catechistId) params.set("catechistId", query.catechistId);
    if (query.scheduleId) params.set("scheduleId", query.scheduleId);
    if (query.lessonDate) params.set("lessonDate", query.lessonDate);
    if (query.page !== 1) params.set("page", String(query.page));
    if (query.pageSize !== 25) params.set("pageSize", String(query.pageSize));
    return params;
  };

  return { parse, serialize };
}
