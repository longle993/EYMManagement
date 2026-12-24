import { z } from "zod";
import { dateOnlySchema } from "./childrenSchema";
import {
  childSorts,
  divisions,
  pageSizes,
  type ChildListQuery,
} from "./childrenTypes";

export const defaultChildListQuery: ChildListQuery = {
  q: "",
  division: null,
  bornFrom: null,
  bornTo: null,
  sort: "name-asc",
  page: 1,
  pageSize: 25,
};

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  division: z.enum(divisions).nullable().catch(null),
  bornFrom: dateOnlySchema.nullable().catch(null),
  bornTo: dateOnlySchema.nullable().catch(null),
  sort: z.enum(childSorts).catch("name-asc"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(z.union(pageSizes.map((size) => z.literal(size))))
    .catch(25),
});

export function parseChildListQuery(params: URLSearchParams): ChildListQuery {
  const result = schema.parse(Object.fromEntries(params));
  return result.bornFrom && result.bornTo && result.bornFrom > result.bornTo
    ? { ...result, bornFrom: null, bornTo: null }
    : result;
}

export function serializeChildListQuery(
  query: ChildListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(
    defaultChildListQuery,
  ) as (keyof ChildListQuery)[]) {
    const value = query[key];
    if (value !== null && value !== defaultChildListQuery[key])
      params.set(key, String(value));
  }
  return params;
}
