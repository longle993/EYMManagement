import { z } from "zod";

export const classroomDraftSchema = z.object({
  academicYearId: z.string().trim().min(1, "Chọn năm học."),
  classCode: z
    .string()
    .trim()
    .min(1, "Nhập mã lớp.")
    .max(30, "Mã lớp tối đa 30 ký tự."),
  name: z
    .string()
    .trim()
    .min(1, "Nhập tên lớp.")
    .max(100, "Tên lớp tối đa 100 ký tự."),
  division: z.string().trim().min(1, "Chọn ngành."),
});
