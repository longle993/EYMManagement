import { z } from "zod";
import { catechistDateOnlySchema } from "./catechistsSchema";
import {
  catechistPageSizes,
  catechistSorts,
  type CatechistListQuery,
} from "./catechistsTypes";

export const defaultCatechistListQuery: CatechistListQuery = {
  q: "",
  bornFrom: null,
  bornTo: null,
  sort: "given-name-asc",
  page: 1,
  pageSize: 25,
};

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  bornFrom: catechistDateOnlySchema.nullable().catch(null),
  bornTo: catechistDateOnlySchema.nullable().catch(null),
  sort: z.enum(catechistSorts).catch("given-name-asc"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(z.union(catechistPageSizes.map((size) => z.literal(size))))
    .catch(25),
});

export function parseCatechistListQuery(
  params: URLSearchParams,
): CatechistListQuery {
  const result = schema.parse(Object.fromEntries(params));
  return result.bornFrom && result.bornTo && result.bornFrom > result.bornTo
    ? { ...result, bornFrom: null, bornTo: null }
    : result;
}

export function serializeCatechistListQuery(
  query: CatechistListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(
    defaultCatechistListQuery,
  ) as (keyof CatechistListQuery)[]) {
    const value = query[key];
    if (value !== null && value !== defaultCatechistListQuery[key])
      params.set(key, String(value));
  }
  return params;
}
