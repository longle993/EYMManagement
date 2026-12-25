import type { ClassroomListQuery } from "./classroomsTypes";

export const classroomListKey = ["classrooms", "list"] as const;
export const classroomSummaryKey = ["classrooms", "summary"] as const;
export const classroomsListKey = (query: ClassroomListQuery) =>
  [...classroomListKey, query] as const;
