import { z } from "zod";
import {
  academicYearPageSizes,
  academicYearSorts,
  type AcademicYearListQuery,
} from "./academicYearsTypes";

export const defaultAcademicYearListQuery: AcademicYearListQuery = {
  q: "",
  sort: "start-date-desc",
  page: 1,
  pageSize: 25,
};

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  sort: z.enum(academicYearSorts).catch("start-date-desc"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(z.union(academicYearPageSizes.map((size) => z.literal(size))))
    .catch(25),
});

export function parseAcademicYearListQuery(
  params: URLSearchParams,
): AcademicYearListQuery {
  return schema.parse(Object.fromEntries(params));
}

export function serializeAcademicYearListQuery(
  query: AcademicYearListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(
    defaultAcademicYearListQuery,
  ) as (keyof AcademicYearListQuery)[]) {
    const value = query[key];
    if (value !== defaultAcademicYearListQuery[key])
      params.set(key, String(value));
  }
  return params;
}

export function parseLiveAcademicYearListQuery(params: URLSearchParams) {
  const paging = new URLSearchParams(params);
  paging.delete("q");
  paging.delete("sort");
  return parseAcademicYearListQuery(paging);
}
