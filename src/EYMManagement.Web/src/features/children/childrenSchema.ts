import { z } from "zod";
import { calendarIso, parseDisplayDate } from "@/lib/date-only";

export const dateOnlySchema = z.iso.date();

function parseEditorDate(text: string): string | null {
  const trimmed = text.trim();
  const display = parseDisplayDate(trimmed);
  if (display !== null) return display;
  const iso = dateOnlySchema.safeParse(trimmed);
  return iso.success ? iso.data : null;
}

function isNotFutureDate(isoDate: string) {
  return isoDate <= calendarIso(new Date());
}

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
    const parsed = parseEditorDate(text);
    if (parsed !== null) return parsed;
    context.addIssue({
      code: "custom",
      message: "Nhập ngày sinh hợp lệ theo dd/MM/yyyy.",
    });
    return z.NEVER;
  }),
});

export const liveChildDraftSchema = z.object({
  saintName: z.string().trim().max(60, "Tên thánh tối đa 60 ký tự."),
  surnameAndMiddleName: z
    .string()
    .trim()
    .min(1, "Nhập họ và tên đệm.")
    .max(80, "Họ và tên đệm tối đa 80 ký tự."),
  givenName: z
    .string()
    .trim()
    .min(1, "Nhập tên.")
    .max(40, "Tên tối đa 40 ký tự."),
  dateOfBirth: z.iso
    .date("Nhập ngày sinh hợp lệ.")
    .refine(isNotFutureDate, "Ngày sinh không được lớn hơn ngày hiện tại."),
  parentPhone: z
    .string()
    .trim()
    .max(20, "Số điện thoại phụ huynh tối đa 20 ký tự."),
});

export const liveChildEditorSchema = liveChildDraftSchema.extend({
  dateOfBirth: z
    .string()
    .transform((text, context) => {
      const parsed = parseEditorDate(text);
      if (parsed !== null) return parsed;
      context.addIssue({
        code: "custom",
        message: "Nhập ngày sinh hợp lệ theo dd/MM/yyyy.",
      });
      return z.NEVER;
    })
    .refine(isNotFutureDate, "Ngày sinh không được lớn hơn ngày hiện tại."),
});
