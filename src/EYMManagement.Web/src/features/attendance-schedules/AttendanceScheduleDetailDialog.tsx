import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";
import {
  formatLessonQrTime,
  formatTimeMinutes,
  lessonEditCutoff,
  lessonQrWindow,
} from "./attendanceScheduleSchema";
import {
  attendanceScheduleStatusLabels,
  type AttendanceScheduleId,
  type AttendanceScheduleLiveDetail,
  type AttendanceScheduleLiveSummary,
  type AttendanceScheduleSession,
  type LessonOccurrenceHours,
} from "./attendanceScheduleTypes";
import { LessonOccurrenceEditorDialog } from "./LessonOccurrenceEditorDialog";
import { formatWeekdays, parseTimeToMinutes } from "./scheduleRecurrence";

const MINUTES_PER_DAY = 1440n;

function formatClockMinutesBigInt(
  startMinutes: number,
  deltaMinutes: bigint,
): string {
  const total = BigInt(startMinutes) + deltaMinutes;
  let dayOffset = total / MINUTES_PER_DAY;
  let normalized = total % MINUTES_PER_DAY;
  if (normalized < 0n) {
    normalized += MINUTES_PER_DAY;
    dayOffset -= 1n;
  }
  const normalizedNum = Number(normalized);
  const hh = String(Math.floor(normalizedNum / 60)).padStart(2, "0");
  const mm = String(normalizedNum % 60).padStart(2, "0");
  if (dayOffset === -1n) return `${hh}:${mm} (hôm trước)`;
  if (dayOffset === 1n) return `${hh}:${mm} (hôm sau)`;
  if (dayOffset < -1n) {
    return `${hh}:${mm} (${(-dayOffset).toString()} ngày trước)`;
  }
  if (dayOffset > 1n) return `${hh}:${mm} (+${dayOffset.toString()} ngày)`;
  return `${hh}:${mm}`;
}

function formatExactAttendanceWindow(
  startTime: string,
  earlyMinutesText: string,
  lateMinutesText: string,
): { earlyFrom: string; lateUntil: string } {
  const start = parseTimeToMinutes(formatTimeMinutes(startTime)) ?? 0;
  const early = /^\d+$/.test(earlyMinutesText) ? BigInt(earlyMinutesText) : 0n;
  const late = /^\d+$/.test(lateMinutesText) ? BigInt(lateMinutesText) : 0n;
  return {
    earlyFrom: formatClockMinutesBigInt(start, -early),
    lateUntil: formatClockMinutesBigInt(start, late),
  };
}

export function AttendanceScheduleDetailDialog({
  schedule,
  loadDetail,
  detailQueryKey,
  open = true,
  onExited,
  close,
  restoreFocus,
  now = () => new Date(),
  saveOccurrence,
}: {
  schedule: AttendanceScheduleLiveSummary;
  loadDetail: (
    id: AttendanceScheduleId,
    signal?: AbortSignal,
  ) => Promise<AttendanceScheduleLiveDetail>;
  detailQueryKey: readonly unknown[];
  open?: boolean;
  onExited?: () => void;
  close: () => void;
  restoreFocus: () => void;
  now?: () => Date;
  saveOccurrence?: (
    lesson: AttendanceScheduleSession,
    hours: LessonOccurrenceHours,
  ) => Promise<void>;
}) {
  const id = useId();
  const [editingLesson, setEditingLesson] =
    useState<AttendanceScheduleSession | null>(null);
  const editTriggerRef = useRef<HTMLElement | null>(null);
  const detailQuery = useQuery({
    queryKey: detailQueryKey,
    queryFn: ({ signal }) => loadDetail(schedule.id, signal),
    enabled: open,
    retry: false,
  });

  const detail = detailQuery.data;
  const displayName = detail?.name ?? schedule.name;
  const displayStatus = detail?.status ?? schedule.status;
  const windowClock = detail
    ? formatExactAttendanceWindow(
        detail.startTime,
        detail.earlyMinutesText,
        detail.lateMinutesText,
      )
    : null;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
    >
      <DialogContent
        width="md"
        aria-describedby={`${id}-description`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
          onExited?.();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Dialog.Title className="text-lg font-bold">
                {displayName}
              </Dialog.Title>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  displayStatus === "Active"
                    ? "bg-accent text-primary"
                    : "bg-secondary text-muted",
                )}
              >
                {attendanceScheduleStatusLabels[displayStatus]}
              </span>
            </div>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Chi tiết lịch điểm danh và danh sách các buổi học đã tạo.
            </Dialog.Description>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            onClick={close}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {detailQuery.isPending && <AsyncState state="loading" />}
          {detailQuery.isError && (
            <AsyncState
              state="error"
              message="Không thể tải chi tiết lịch điểm danh."
              retry={() => {
                void detailQuery.refetch();
              }}
            />
          )}
          {detail && windowClock && (
            <>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-muted">
                    Thời gian áp dụng
                  </dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatDisplayDate(detail.startDate)} –{" "}
                    {formatDisplayDate(detail.endDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">
                    Các thứ trong tuần
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {formatWeekdays(detail.weekdays)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">
                    Khung giờ học
                  </dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatTimeMinutes(detail.startTime)} –{" "}
                    {formatTimeMinutes(detail.endTime)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">
                    Khung giờ điểm danh
                  </dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {windowClock.earlyFrom} – {windowClock.lateUntil}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">
                    Điểm danh sớm / trễ
                  </dt>
                  <dd className="mt-0.5 tabular-nums">
                    Sớm {detail.earlyMinutesText} phút · Trễ{" "}
                    {detail.lateMinutesText} phút
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Ghi chú</dt>
                  <dd className="mt-0.5">{detail.note || "—"}</dd>
                </div>
              </dl>

              <div>
                <h3 className="mb-2 text-sm font-semibold">
                  Danh sách buổi học ({detail.lessons.length} buổi)
                </h3>
                <div className="max-h-56 overflow-y-auto rounded-field border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-secondary">
                      <tr className="border-b border-border">
                        <th scope="col" className="px-3 py-2 font-semibold">
                          #
                        </th>
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Ngày
                        </th>
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Khung giờ
                        </th>
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Giờ QR
                        </th>
                        {saveOccurrence && detail.status === "Active" && (
                          <th scope="col" className="px-3 py-2 font-semibold">
                            Thao tác
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {detail.lessons.map((session, index) => {
                        const qrWindow = lessonQrWindow(session, detail);
                        const cutoff = lessonEditCutoff(
                          session.date,
                          session,
                          detail,
                        );
                        const editable =
                          Boolean(saveOccurrence) &&
                          detail.status === "Active" &&
                          Number.isFinite(cutoff) &&
                          now().getTime() < cutoff;
                        return (
                          <tr
                            key={`${session.date}-${session.startTime}`}
                            className="border-b border-border last:border-0"
                          >
                            <td className="px-3 py-1.5 tabular-nums text-muted">
                              {index + 1}
                            </td>
                            <td className="px-3 py-1.5 font-medium tabular-nums">
                              {formatDisplayDate(session.date)}
                            </td>
                            <td className="px-3 py-1.5 tabular-nums">
                              {formatTimeMinutes(session.startTime)} –{" "}
                              {formatTimeMinutes(session.endTime)}
                            </td>
                            <td className="px-3 py-1.5 tabular-nums">
                              {qrWindow
                                ? `QR ${formatLessonQrTime(qrWindow.opens)} – ${formatLessonQrTime(qrWindow.closes)}`
                                : "—"}
                            </td>
                            {saveOccurrence && detail.status === "Active" && (
                              <td className="px-3 py-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={!editable}
                                  onClick={(event) => {
                                    editTriggerRef.current =
                                      event.currentTarget;
                                    setEditingLesson(session);
                                  }}
                                >
                                  Sửa giờ buổi này
                                </Button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="outline" onClick={close}>
            Đóng
          </Button>
        </div>
      </DialogContent>
      {editingLesson && detail && saveOccurrence && (
        <LessonOccurrenceEditorDialog
          lesson={editingLesson}
          schedule={detail}
          now={now}
          close={() => setEditingLesson(null)}
          restoreFocus={() => editTriggerRef.current?.focus()}
          save={(hours) => saveOccurrence(editingLesson, hours)}
        />
      )}
    </Dialog.Root>
  );
}
