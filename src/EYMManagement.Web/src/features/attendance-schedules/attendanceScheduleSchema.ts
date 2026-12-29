import { z } from "zod";
import { parseDisplayDate } from "@/lib/date-only";
import {
  type ScheduleWeekday,
} from "./attendanceScheduleTypes";
import {
  generateScheduleSessions,
  normalizeWeekdays,
  parseTimeToMinutes,
} from "./scheduleRecurrence";

const weekdaySchema: z.ZodType<ScheduleWeekday, ScheduleWeekday> = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
]);

const timeSchema = z
  .string()
  .trim()
  .refine(
    (value) => parseTimeToMinutes(value) !== null,
    "Nhập giờ hợp lệ theo HH:mm.",
  );

const allowanceSchema = z
  .number({ error: "Nhập số phút không âm." })
  .int("Số phút phải là số nguyên.")
  .min(0, "Số phút không được âm.")
  .refine(Number.isSafeInteger, "Số phút vượt quá giới hạn hợp lệ.");

export const attendanceScheduleDraftSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nhập tên lịch điểm danh.")
      .max(120, "Tên lịch điểm danh tối đa 120 ký tự."),
    note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự."),
    startDate: z.iso.date("Nhập từ ngày hợp lệ."),
    endDate: z.iso.date("Nhập đến ngày hợp lệ."),
    weekdays: z
      .array(weekdaySchema)
      .min(1, "Chọn ít nhất một thứ trong tuần.")
      .transform(normalizeWeekdays),
    startTime: timeSchema,
    endTime: timeSchema,
    earlyMinutes: allowanceSchema,
    lateMinutes: allowanceSchema,
  })
  .superRefine((data, context) => {
    if (data.endDate < data.startDate) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Đến ngày phải lớn hơn hoặc bằng từ ngày.",
      });
    }
    const startMin = parseTimeToMinutes(data.startTime);
    const endMin = parseTimeToMinutes(data.endTime);
    if (startMin !== null && endMin !== null && endMin <= startMin) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.",
      });
    }
  });

const allowanceInputSchema = z.string().transform((text, context) => {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  if (!/^\d+$/.test(trimmed)) {
    context.addIssue({
      code: "custom",
      message: "Nhập số nguyên không âm.",
    });
    return z.NEVER;
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 0) {
    context.addIssue({
      code: "custom",
      message: "Số phút vượt quá giới hạn hợp lệ.",
    });
    return z.NEVER;
  }
  return value;
});

const displayDateSchema = (label: string) =>
  z.string().transform((text, context) => {
    const parsed = parseDisplayDate(text.trim());
    if (parsed !== null) return parsed;
    context.addIssue({
      code: "custom",
      message: `Nhập ${label} hợp lệ theo dd/MM/yyyy.`,
    });
    return z.NEVER;
  });

export const attendanceScheduleEditorSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nhập tên lịch điểm danh.")
      .max(120, "Tên lịch điểm danh tối đa 120 ký tự."),
    note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự."),
    startDate: displayDateSchema("từ ngày"),
    endDate: displayDateSchema("đến ngày"),
    weekdays: z
      .array(weekdaySchema)
      .min(1, "Chọn ít nhất một thứ trong tuần.")
      .transform(normalizeWeekdays),
    startTime: timeSchema,
    endTime: timeSchema,
    earlyMinutes: allowanceInputSchema,
    lateMinutes: allowanceInputSchema,
  })
  .superRefine((data, context) => {
    if (data.endDate < data.startDate) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Đến ngày phải lớn hơn hoặc bằng từ ngày.",
      });
      return;
    }
    const startMin = parseTimeToMinutes(data.startTime);
    const endMin = parseTimeToMinutes(data.endTime);
    if (startMin !== null && endMin !== null && endMin <= startMin) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.",
      });
    }
    if (
      generateScheduleSessions({
        startDate: data.startDate,
        endDate: data.endDate,
        weekdays: data.weekdays,
        startTime: data.startTime,
        endTime: data.endTime,
      }).length === 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["weekdays"],
        message:
          "Khoảng ngày và các thứ đã chọn không tạo ra buổi học nào.",
      });
    }
  });

export type AttendanceScheduleEditorValues = z.input<
  typeof attendanceScheduleEditorSchema
>;

export const MAX_ALLOWANCE_INT64 = 9_223_372_036_854_775_807n;

const API_TIME_PATTERN =
  /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,7}))?)?$/;

export function parseTimeToTicks(value: string): bigint | null {
  const match = API_TIME_PATTERN.exec(value.trim());
  if (!match) return null;
  const hours = BigInt(match[1]);
  const minutes = BigInt(match[2]);
  const seconds = BigInt(match[3] ?? "0");
  const fraction = (match[4] ?? "").padEnd(7, "0");
  const ticks = BigInt(fraction);
  return ((hours * 60n + minutes) * 60n + seconds) * 10_000_000n + ticks;
}

export function normalizeApiTime(value: string): string {
  const trimmed = value.trim();
  if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

export function formatTimeMinutes(value: string): string {
  const match = API_TIME_PATTERN.exec(value.trim());
  if (!match) return value;
  return `${match[1]}:${match[2]}`;
}

export function parseVietnamInstantMs(date: string, time: string): number {
  const match = API_TIME_PATTERN.exec(time.trim());
  if (!match) return Number.NaN;
  const hh = match[1];
  const mm = match[2];
  const ss = match[3] ?? "00";
  const frac = match[4];
  if (!frac) {
    return Date.parse(`${date}T${hh}:${mm}:${ss}+07:00`);
  }
  const ms = frac.slice(0, 3).padEnd(3, "0");
  return Date.parse(`${date}T${hh}:${mm}:${ss}.${ms}+07:00`);
}

const liveTimeSchema = z
  .string()
  .trim()
  .refine(
    (value) => parseTimeToTicks(value) !== null,
    "Nhập giờ hợp lệ theo HH:mm.",
  );

const liveAllowanceInputSchema = z.string().transform((text, context) => {
  const trimmed = text.trim();
  if (trimmed === "") return "0";
  if (!/^\d+$/.test(trimmed)) {
    context.addIssue({
      code: "custom",
      message: "Nhập số nguyên không âm.",
    });
    return z.NEVER;
  }
  const value = BigInt(trimmed);
  if (value < 0n || value > MAX_ALLOWANCE_INT64) {
    context.addIssue({
      code: "custom",
      message: "Số phút vượt quá giới hạn hợp lệ.",
    });
    return z.NEVER;
  }
  return value.toString();
});

export interface LiveScheduleTimePreservation {
  readonly initialStartDisplay: string;
  readonly persistedStartTime: string;
  readonly initialEndDisplay: string;
  readonly persistedEndTime: string;
}

export function createAttendanceScheduleLiveEditorSchema(
  preserved?: LiveScheduleTimePreservation,
) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Nhập tên lịch điểm danh.")
        .max(120, "Tên lịch điểm danh tối đa 120 ký tự."),
      note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự."),
      startDate: displayDateSchema("từ ngày"),
      endDate: displayDateSchema("đến ngày"),
      weekdays: z
        .array(weekdaySchema)
        .min(1, "Chọn ít nhất một thứ trong tuần.")
        .transform(normalizeWeekdays),
      startTime: liveTimeSchema,
      endTime: liveTimeSchema,
      earlyMinutes: liveAllowanceInputSchema,
      lateMinutes: liveAllowanceInputSchema,
    })
    .transform((data) => {
      const resolvedStartTime =
        preserved && data.startTime === preserved.initialStartDisplay
          ? preserved.persistedStartTime
          : normalizeApiTime(data.startTime);
      const resolvedEndTime =
        preserved && data.endTime === preserved.initialEndDisplay
          ? preserved.persistedEndTime
          : normalizeApiTime(data.endTime);
      return {
        name: data.name,
        note: data.note,
        startDate: data.startDate,
        endDate: data.endDate,
        weekdays: data.weekdays,
        startTime: resolvedStartTime,
        endTime: resolvedEndTime,
        earlyMinutesText: data.earlyMinutes,
        lateMinutesText: data.lateMinutes,
      };
    })
    .superRefine((data, context) => {
      if (data.endDate < data.startDate) {
        context.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "Đến ngày phải lớn hơn hoặc bằng từ ngày.",
        });
        return;
      }
      const startTicks = parseTimeToTicks(data.startTime);
      const endTicks = parseTimeToTicks(data.endTime);
      if (startTicks !== null && endTicks !== null && endTicks <= startTicks) {
        context.addIssue({
          code: "custom",
          path: ["endTime"],
          message: "Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.",
        });
      }
      if (
        generateScheduleSessions({
          startDate: data.startDate,
          endDate: data.endDate,
          weekdays: data.weekdays,
          startTime: formatTimeMinutes(data.startTime),
          endTime: formatTimeMinutes(data.endTime),
        }).length === 0
      ) {
        context.addIssue({
          code: "custom",
          path: ["weekdays"],
          message:
            "Khoảng ngày và các thứ đã chọn không tạo ra buổi học nào.",
        });
      }
    });
}
