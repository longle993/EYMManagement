import { z } from "zod";
import {
  classroomPageSizes,
  classroomSorts,
  type ClassroomListQuery,
} from "./classroomsTypes";

export const defaultClassroomListQuery: ClassroomListQuery = {
  q: "",
  academicYearId: null,
  division: null,
  sort: "code-asc",
  page: 1,
  pageSize: 25,
};

const schema = z.object({
  q: z.string().trim().max(100).catch(""),
  academicYearId: z.string().trim().min(1).nullable().catch(null),
  division: z.string().trim().min(1).nullable().catch(null),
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
    if (value !== null && value !== defaultClassroomListQuery[key])
      params.set(key, String(value));
  }
  return params;
}
