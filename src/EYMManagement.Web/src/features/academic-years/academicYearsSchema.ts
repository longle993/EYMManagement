import { z } from "zod";
import { parseDisplayDate } from "@/lib/date-only";

export const academicYearDraftSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nhập tên năm học.")
      .max(100, "Tên năm học tối đa 100 ký tự."),
    startDate: z.iso.date("Nhập ngày bắt đầu hợp lệ."),
    endDate: z.iso.date("Nhập ngày kết thúc hợp lệ."),
    setAsCurrent: z.boolean().optional(),
  })
  .refine((value) => value.endDate >= value.startDate, {
    path: ["endDate"],
    message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.",
  });

function displayDateField(message: string) {
  return z.string().transform((text, context) => {
    const parsed = parseDisplayDate(text);
    if (parsed !== null) return parsed;
    context.addIssue({ code: "custom", message });
    return z.NEVER;
  });
}

export const academicYearEditorSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nhập tên năm học.")
      .max(100, "Tên năm học tối đa 100 ký tự."),
    startDate: displayDateField("Nhập ngày bắt đầu hợp lệ theo dd/MM/yyyy."),
    endDate: displayDateField("Nhập ngày kết thúc hợp lệ theo dd/MM/yyyy."),
    setAsCurrent: z.boolean().optional(),
  })
  .refine((value) => value.endDate >= value.startDate, {
    path: ["endDate"],
    message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.",
  });
