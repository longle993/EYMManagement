import { describe, expect, it } from "vitest";
import {
  attendanceScheduleDraftSchema,
  attendanceScheduleEditorSchema,
} from "@/features/attendance-schedules/attendanceScheduleSchema";
import { createAttendanceSchedulesDemoService } from "@/features/attendance-schedules/attendanceSchedulesDemoService";
import {
  AttendanceScheduleRuleError,
  type AttendanceScheduleDraft,
  type AttendanceScheduleListQuery,
} from "@/features/attendance-schedules/attendanceScheduleTypes";
import {
  formatAttendanceWindow,
  generateScheduleSessions,
} from "@/features/attendance-schedules/scheduleRecurrence";

const baseQuery: AttendanceScheduleListQuery = {
  q: "",
  status: null,
  sort: "start-date-desc",
  page: 1,
  pageSize: 25,
};

function makeDraft(
  overrides: Partial<AttendanceScheduleDraft> = {},
): AttendanceScheduleDraft {
  return {
    name: "Sinh hoạt Chúa Nhật tháng 3",
    note: "Điểm danh tại sân nhà thờ",
    startDate: "2027-03-07",
    endDate: "2027-03-21",
    weekdays: [7],
    startTime: "08:00",
    endTime: "10:00",
    earlyMinutes: 15,
    lateMinutes: 10,
    ...overrides,
  };
}

describe("scheduleRecurrence and attendanceSchedulesDemoService", () => {
  it("expands inclusive weekdays, handles one-day and zero-match ranges, and formats attendance windows across midnight", () => {
    const sessions = generateScheduleSessions({
      startDate: "2027-03-07",
      endDate: "2027-03-21",
      weekdays: [7],
      startTime: "08:00",
      endTime: "10:00",
    });
    expect(sessions.map((s) => s.date)).toEqual([
      "2027-03-07",
      "2027-03-14",
      "2027-03-21",
    ]);

    // One-day range matching its weekday (2027-03-07 is Sunday = 7)
    expect(
      generateScheduleSessions({
        startDate: "2027-03-07",
        endDate: "2027-03-07",
        weekdays: [7],
        startTime: "08:00",
        endTime: "09:00",
      }),
    ).toHaveLength(1);

    // Zero-match range (2027-03-07 is Sunday, asking for Monday = 1)
    expect(
      generateScheduleSessions({
        startDate: "2027-03-07",
        endDate: "2027-03-07",
        weekdays: [1],
        startTime: "08:00",
        endTime: "09:00",
      }),
    ).toHaveLength(0);

    // Attendance window formatting including midnight wrap
    expect(formatAttendanceWindow("08:00", 15, 10)).toEqual({
      earlyFrom: "07:45",
      lateUntil: "08:10",
    });
    expect(formatAttendanceWindow("00:10", 30, 15)).toEqual({
      earlyFrom: "23:40 (hôm trước)",
      lateUntil: "00:25",
    });
    expect(formatAttendanceWindow("23:50", 10, 30)).toEqual({
      earlyFrom: "23:40",
      lateUntil: "00:20 (hôm sau)",
    });
  });

  it("rejects invalid dates, zero-match weekdays, invalid/equal/overnight hours, negative allowances, and past first session", async () => {
    const clock = () => new Date("2027-03-01T00:00:00+07:00");
    const service = createAttendanceSchedulesDemoService([], clock);

    // Reversed dates
    await expect(
      service.create(
        makeDraft({ startDate: "2027-03-21", endDate: "2027-03-07" }),
      ),
    ).rejects.toThrow();

    // Zero matching sessions
    await expect(
      service.create(
        makeDraft({
          startDate: "2027-03-07",
          endDate: "2027-03-07",
          weekdays: [1],
        }),
      ),
    ).rejects.toThrow(AttendanceScheduleRuleError);

    // Equal and reversed hours
    await expect(
      service.create(makeDraft({ startTime: "08:00", endTime: "08:00" })),
    ).rejects.toThrow();
    await expect(
      service.create(makeDraft({ startTime: "22:00", endTime: "02:00" })),
    ).rejects.toThrow();

    // Negative or non-integer allowances
    await expect(
      service.create(makeDraft({ earlyMinutes: -5 })),
    ).rejects.toThrow();
    await expect(
      service.create(makeDraft({ lateMinutes: 1.5 })),
    ).rejects.toThrow();

    // Past or exact-now first session in UTC+07:00
    await expect(
      service.create(
        makeDraft({
          startDate: "2027-03-01",
          endDate: "2027-03-01",
          weekdays: [1],
          startTime: "00:00",
          endTime: "01:00",
        }),
      ),
    ).rejects.toThrow(AttendanceScheduleRuleError);

    expect(service.snapshot()).toHaveLength(0);
  });

  it("enforces Vietnam UTC+07:00 exact first-minute cutoff and ignores earlyMinutes for cutoff", async () => {
    let now = new Date("2027-03-07T07:59:59+07:00");
    const service = createAttendanceSchedulesDemoService([], () => now);

    // Even though earlyMinutes=60 (07:00), cutoff is strictly 08:00:00+07:00
    const created = await service.create(
      makeDraft({
        startDate: "2027-03-07",
        endDate: "2027-03-14",
        weekdays: [7],
        startTime: "08:00",
        endTime: "10:00",
        earlyMinutes: 60,
        lateMinutes: 15,
      }),
    );

    // Metadata-only edit strictly before 08:00 succeeds and preserves sessions
    const originalSessions = created.sessions;
    const edited = await service.update(created.id, {
      ...makeDraft({
        name: "Đổi tên trước giờ",
        startDate: "2027-03-07",
        endDate: "2027-03-14",
        weekdays: [7],
        startTime: "08:00",
        endTime: "10:00",
        earlyMinutes: 60,
        lateMinutes: 20,
      }),
    });
    expect(edited.name).toBe("Đổi tên trước giờ");
    expect(edited.sessions).toEqual(originalSessions);

    // At exact start minute 08:00:00+07:00, both update and cancel are locked
    now = new Date("2027-03-07T08:00:00+07:00");
    await expect(
      service.update(
        created.id,
        makeDraft({
          name: "Sửa lúc bắt đầu",
          startDate: "2027-03-14",
          endDate: "2027-03-21",
        }),
      ),
    ).rejects.toThrow(AttendanceScheduleRuleError);
    await expect(service.cancel(created.id)).rejects.toThrow(
      AttendanceScheduleRuleError,
    );
    expect(service.snapshot()[0].name).toBe("Đổi tên trước giờ");
    expect(service.snapshot()[0].status).toBe("Active");
  });

  it("detects partial, identical, and contained overlaps while allowing touching endpoints, self-edit, and cancelled slot reuse", async () => {
    const clock = () => new Date("2027-03-01T00:00:00+07:00");
    const service = createAttendanceSchedulesDemoService([], clock);

    const first = await service.create(
      makeDraft({
        name: "Ca sáng",
        startDate: "2027-03-07",
        endDate: "2027-03-14",
        weekdays: [7],
        startTime: "08:00",
        endTime: "11:00",
        earlyMinutes: 30,
        lateMinutes: 30,
      }),
    );

    // Partial overlap rejected with dd/MM/yyyy and HH:mm–HH:mm
    await expect(
      service.create(
        makeDraft({
          name: "Trùng một phần",
          startDate: "2027-03-14",
          endDate: "2027-03-21",
          weekdays: [7],
          startTime: "10:30",
          endTime: "12:00",
        }),
      ),
    ).rejects.toThrow(/14\/03\/2027.*08:00–11:00/);

    // Identical and contained overlap rejected
    await expect(
      service.create(
        makeDraft({
          name: "Trùng y hệt",
          startDate: "2027-03-07",
          endDate: "2027-03-07",
          weekdays: [7],
          startTime: "08:00",
          endTime: "11:00",
        }),
      ),
    ).rejects.toThrow(AttendanceScheduleRuleError);
    await expect(
      service.create(
        makeDraft({
          name: "Lồng nhau",
          startDate: "2027-03-07",
          endDate: "2027-03-07",
          weekdays: [7],
          startTime: "09:00",
          endTime: "10:00",
        }),
      ),
    ).rejects.toThrow(AttendanceScheduleRuleError);

    // Touching endpoint (11:00-12:00 right after 08:00-11:00) is allowed despite earlyMinutes/lateMinutes
    const second = await service.create(
      makeDraft({
        name: "Ca tiếp nối",
        startDate: "2027-03-07",
        endDate: "2027-03-14",
        weekdays: [7],
        startTime: "11:00",
        endTime: "12:00",
        earlyMinutes: 45,
        lateMinutes: 45,
      }),
    );
    expect(second.sessions).toHaveLength(2);

    // Transactional edit failure: updating `second` to overlap `first` leaves `second` untouched
    await expect(
      service.update(
        second.id,
        makeDraft({
          name: "Sửa bị trùng",
          startDate: "2027-03-07",
          endDate: "2027-03-14",
          weekdays: [7],
          startTime: "10:00",
          endTime: "12:00",
        }),
      ),
    ).rejects.toThrow(AttendanceScheduleRuleError);
    const secondAfterFailedEdit = service
      .snapshot()
      .find((s) => s.id === second.id);
    expect(secondAfterFailedEdit?.name).toBe("Ca tiếp nối");
    expect(secondAfterFailedEdit?.startTime).toBe("11:00");

    // Self-edit shifting own hours succeeds without colliding with self
    const selfEdited = await service.update(
      first.id,
      makeDraft({
        name: "Ca sáng sửa",
        startDate: "2027-03-07",
        endDate: "2027-03-14",
        weekdays: [7],
        startTime: "08:30",
        endTime: "10:30",
      }),
    );
    expect(selfEdited.startTime).toBe("08:30");

    // Cancel preserves sessions, blocks re-edit/re-cancel, and immediately frees slots
    const cancelled = await service.cancel(first.id);
    expect(cancelled.status).toBe("Cancelled");
    expect(cancelled.sessions).toHaveLength(2);

    await expect(
      service.update(first.id, makeDraft({ name: "Mở lại" })),
    ).rejects.toThrow(AttendanceScheduleRuleError);
    await expect(service.cancel(first.id)).rejects.toThrow(
      AttendanceScheduleRuleError,
    );

    // Slot 08:30-10:30 is now free for a new schedule
    const reused = await service.create(
      makeDraft({
        name: "Ca sáng mới sau hủy",
        startDate: "2027-03-07",
        endDate: "2027-03-14",
        weekdays: [7],
        startTime: "08:30",
        endTime: "10:30",
      }),
    );
    expect(reused.status).toBe("Active");

    const listed = await service.list(baseQuery, new AbortController().signal);
    expect(listed.totalCount).toBe(3);
  });

  it("accepts nonnegative safe-integer allowances above 1440 and formats signed day offsets without precision loss (AC-05)", async () => {
    const largeAllowance = Number.MAX_SAFE_INTEGER;
    const draft1441 = attendanceScheduleDraftSchema.parse(
      makeDraft({ earlyMinutes: 1441, lateMinutes: 1441 }),
    );
    expect(draft1441.earlyMinutes).toBe(1441);
    expect(draft1441.lateMinutes).toBe(1441);

    const draftLarge = attendanceScheduleDraftSchema.parse(
      makeDraft({ earlyMinutes: largeAllowance, lateMinutes: largeAllowance }),
    );
    expect(draftLarge.earlyMinutes).toBe(largeAllowance);
    expect(draftLarge.lateMinutes).toBe(largeAllowance);

    const editorParsed = attendanceScheduleEditorSchema.parse({
      name: "Lịch lớn",
      note: "",
      startDate: "07/03/2027",
      endDate: "07/03/2027",
      weekdays: [7],
      startTime: "08:00",
      endTime: "10:00",
      earlyMinutes: "1441",
      lateMinutes: String(largeAllowance),
    });
    expect(editorParsed.earlyMinutes).toBe(1441);
    expect(editorParsed.lateMinutes).toBe(largeAllowance);

    // Rejects unsafe integer above MAX_SAFE_INTEGER
    expect(() =>
      attendanceScheduleEditorSchema.parse({
        name: "Lịch quá lớn",
        note: "",
        startDate: "07/03/2027",
        endDate: "07/03/2027",
        weekdays: [7],
        startTime: "08:00",
        endTime: "10:00",
        earlyMinutes: "9007199254740992",
        lateMinutes: "0",
      }),
    ).toThrow();

    // Signed day offsets for 1441, multi-day negative/positive, and MAX_SAFE_INTEGER
    expect(formatAttendanceWindow("08:00", 1441, 1441)).toEqual({
      earlyFrom: "07:59 (hôm trước)",
      lateUntil: "08:01 (hôm sau)",
    });
    expect(formatAttendanceWindow("08:00", 3000, 3000)).toEqual({
      earlyFrom: "06:00 (2 ngày trước)",
      lateUntil: "10:00 (+2 ngày)",
    });
    // Exact arithmetic with MAX_SAFE_INTEGER:
    // 480 - 9007199254740991 = -9007199254740511 = -6254999482459 * 1440 + 449 (07:29)
    // 480 + 9007199254740991 =  9007199254741471 =  6254999482459 * 1440 + 511 (08:31)
    expect(
      formatAttendanceWindow("08:00", largeAllowance, largeAllowance),
    ).toEqual({
      earlyFrom: "07:29 (6254999482459 ngày trước)",
      lateUntil: "08:31 (+6254999482459 ngày)",
    });

    const service = createAttendanceSchedulesDemoService(
      [],
      () => new Date("2027-03-01T00:00:00+07:00"),
    );
    const created = await service.create(
      makeDraft({ earlyMinutes: 1441, lateMinutes: largeAllowance }),
    );
    expect(created.earlyMinutes).toBe(1441);
    expect(created.lateMinutes).toBe(largeAllowance);
  });
});
