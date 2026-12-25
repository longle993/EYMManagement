import { z } from "zod";

export const catechistAssignmentDraftSchema = z.object({
  academicYearId: z.string().trim().min(1, "Chọn năm học."),
  classroomId: z.string().trim().min(1, "Chọn lớp học."),
  catechistId: z.string().trim().min(1, "Chọn giáo lý viên."),
});
