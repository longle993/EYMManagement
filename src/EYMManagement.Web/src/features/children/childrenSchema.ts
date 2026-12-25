import { z } from "zod";
import { parseDisplayDate } from "@/lib/date-only";

export const dateOnlySchema = z.iso.date();
export const childDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nhập họ và tên.")
    .max(100, "Họ và tên tối đa 100 ký tự."),
  birthDate: z.iso.date("Nhập ngày sinh hợp lệ."),
  division: z.string().trim().min(1, "Chọn ngành."),
  divisionId: z.string().trim().min(1).optional(),
  classroom: z.string().trim().max(80, "Tên lớp tối đa 80 ký tự."),
});

export const childEditorSchema = childDraftSchema.extend({
  birthDate: z.string().transform((text, context) => {
    const parsed = parseDisplayDate(text);
    if (parsed !== null) return parsed;
    context.addIssue({
      code: "custom",
      message: "Nhập ngày sinh hợp lệ theo dd/MM/yyyy.",
    });
    return z.NEVER;
  }),
});
