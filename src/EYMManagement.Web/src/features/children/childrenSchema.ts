import { z } from "zod";
import { divisions } from "./childrenTypes";

export const dateOnlySchema = z.iso.date();
export const childDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nhập họ và tên.")
    .max(100, "Họ và tên tối đa 100 ký tự."),
  birthDate: z.iso.date("Nhập ngày sinh hợp lệ."),
  division: z
    .string()
    .refine(
      (division) => divisions.some((item) => item === division),
      "Chọn ngành.",
    ),
  classroom: z.string().trim().max(80, "Tên lớp tối đa 80 ký tự."),
});
