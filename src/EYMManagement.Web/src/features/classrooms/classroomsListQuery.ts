import { z } from "zod";
import {
  classroomPageSizes,
  classroomSorts,
  type ClassroomListQuery,
} from "./classroomsTypes";

export const defaultClassroomListQuery: ClassroomListQuery = {
  q: "",
  academicYearId: null,
  divisionId: null,
  sort: "code-asc",
  page: 1,
  pageSize: 25,
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  academicYearId: z.string().trim().regex(uuidPattern).nullable().catch(null),
  divisionId: z.string().trim().regex(uuidPattern).nullable().catch(null),
  sort: z.enum(classroomSorts).catch("code-asc"),
  page: z.coerce.number().int().positive().safe().catch(1),
  pageSize: z.coerce
    .number()
    .pipe(z.union(classroomPageSizes.map((size) => z.literal(size))))
    .catch(25),
});

export function parseClassroomListQuery(
  params: URLSearchParams,
): ClassroomListQuery {
  return schema.parse(Object.fromEntries(params));
}

export function serializeClassroomListQuery(
  query: ClassroomListQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(
    defaultClassroomListQuery,
  ) as (keyof ClassroomListQuery)[]) {
    const value = query[key];
    if (
      value !== null &&
      value !== undefined &&
      value !== defaultClassroomListQuery[key]
    )
      params.set(key, String(value));
  }
  return params;
}
