import { z } from "zod";
import {
  divisionPageSizes,
  divisionSorts,
  type DivisionListQuery,
} from "./divisionTypes";

export const defaultDivisionListQuery: DivisionListQuery = {
  q: "",
  sort: "name-asc",
  page: 1,
  pageSize: 25,
};

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  sort: z.enum(divisionSorts).catch("name-asc"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(z.union(divisionPageSizes.map((size) => z.literal(size))))
    .catch(25),
});

export function parseDivisionListQuery(
  params: URLSearchParams,
): DivisionListQuery {
  return schema.parse(Object.fromEntries(params));
}

export function serializeDivisionListQuery(
  query: DivisionListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(
    defaultDivisionListQuery,
  ) as (keyof DivisionListQuery)[]) {
    const value = query[key];
    if (value !== defaultDivisionListQuery[key]) params.set(key, String(value));
  }
  return params;
}

export function parseLiveDivisionListQuery(params: URLSearchParams) {
  const paging = new URLSearchParams(params);
  paging.delete("q");
  paging.delete("sort");
  return parseDivisionListQuery(paging);
}
