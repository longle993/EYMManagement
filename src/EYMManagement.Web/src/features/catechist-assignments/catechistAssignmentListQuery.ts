import { z } from "zod";
import {
  catechistAssignmentPageSizes,
  catechistAssignmentSorts,
  type CatechistAssignmentListQuery,
} from "./catechistAssignmentTypes";

export const defaultCatechistAssignmentListQuery: CatechistAssignmentListQuery =
  {
    q: "",
    academicYearId: null,
    classroomId: null,
    catechistId: null,
    sort: "class-code-asc",
    page: 1,
    pageSize: 25,
  };

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  academicYearId: z.string().trim().min(1).nullable().catch(null),
  classroomId: z.string().trim().min(1).nullable().catch(null),
  catechistId: z.string().trim().min(1).nullable().catch(null),
  sort: z.enum(catechistAssignmentSorts).catch("class-code-asc"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(
      z.union(catechistAssignmentPageSizes.map((size) => z.literal(size))),
    )
    .catch(25),
});

export function parseCatechistAssignmentListQuery(
  params: URLSearchParams,
): CatechistAssignmentListQuery {
  return schema.parse(Object.fromEntries(params));
}

export function parseLiveCatechistAssignmentListQuery(
  params: URLSearchParams,
): CatechistAssignmentListQuery {
  const cleaned = new URLSearchParams(params);
  cleaned.delete("q");
  cleaned.delete("sort");
  return parseCatechistAssignmentListQuery(cleaned);
}

export function serializeCatechistAssignmentListQuery(
  query: CatechistAssignmentListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(
    defaultCatechistAssignmentListQuery,
  ) as (keyof CatechistAssignmentListQuery)[]) {
    const value = query[key];
    if (value !== null && value !== defaultCatechistAssignmentListQuery[key])
      params.set(key, String(value));
  }
  return params;
}
