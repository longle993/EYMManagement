import { useId } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";
import {
  attendanceScheduleStatusLabels,
  type AttendanceSchedule,
} from "./attendanceScheduleTypes";
import { formatAttendanceWindow, formatWeekdays } from "./scheduleRecurrence";

export function AttendanceScheduleDetailDialog({
  schedule,
  open = true,
  onExited,
  close,
  restoreFocus,
}: {
  schedule: AttendanceSchedule;
  open?: boolean;
  onExited?: () => void;
  close: () => void;
  restoreFocus: () => void;
}) {
  const id = useId();
  const windowClock = formatAttendanceWindow(
    schedule.startTime,
    schedule.earlyMinutes,
    schedule.lateMinutes,
  );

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
                {schedule.name}
              </Dialog.Title>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  schedule.status === "Active"
                    ? "bg-accent text-primary"
                    : "bg-secondary text-muted",
                )}
              >
                {attendanceScheduleStatusLabels[schedule.status]}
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
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-muted">
                Thời gian áp dụng
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {formatDisplayDate(schedule.startDate)} –{" "}
                {formatDisplayDate(schedule.endDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">
                Các thứ trong tuần
              </dt>
              <dd className="mt-0.5 font-medium">
                {formatWeekdays(schedule.weekdays)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Khung giờ học</dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {schedule.startTime} – {schedule.endTime}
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
                Sớm {schedule.earlyMinutes} phút · Trễ {schedule.lateMinutes}{" "}
                phút
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Ghi chú</dt>
              <dd className="mt-0.5">{schedule.note || "—"}</dd>
            </div>
          </dl>

          <div>
            <h3 className="mb-2 text-sm font-semibold">
              Danh sách buổi học ({schedule.sessions.length} buổi)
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
                  </tr>
                </thead>
                <tbody>
                  {schedule.sessions.map((session, index) => (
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
                        {session.startTime} – {session.endTime}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="outline" onClick={close}>
            Đóng
          </Button>
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}
