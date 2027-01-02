import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  QrCode,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAccessSession, useAccessState } from "@/features/access";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";
import {
  createQrAttendanceService,
  qrAttendanceQueryKeys,
  QrAttendanceServiceError,
  type QrLesson,
  type QrWindowStatus,
} from "./qrAttendanceService";
import { useQrScanner } from "./useQrScanner";

const POLL_INTERVAL_MS = 5_000;
const QR_ATTENDANCE_SCAN_PERMISSION = "QR_ATTENDANCE:SCAN";

const vietnamTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const vietnamTimeWithSecondsFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const windowStatusLabels: Record<QrWindowStatus, string> = {
  open: "Đang mở điểm danh",
  upcoming: "Sắp mở điểm danh",
  closed: "Đã đóng điểm danh",
};

const windowStatusStyles: Record<QrWindowStatus, string> = {
  open: "bg-success-surface text-success",
  upcoming: "bg-information-surface text-information",
  closed: "bg-secondary text-muted",
};

type ScanFeedback =
  | {
      readonly kind: "success";
      readonly title: string;
      readonly displayName: string;
      readonly checkedInAt: string;
    }
  | {
      readonly kind: "duplicate" | "unusable" | "uncertain" | "error";
      readonly title: string;
      readonly detail?: string;
    };

function lessonKeyOf(lesson: {
  readonly scheduleId: string;
  readonly lessonDate: string;
}): string {
  return `${lesson.scheduleId}:${lesson.lessonDate}`;
}

function formatVietnamTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return vietnamTimeFormatter.format(date);
}

function formatVietnamTimeWithSeconds(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return vietnamTimeWithSecondsFormatter.format(date);
}

function formatCheckInWindow(lesson: QrLesson): string {
  const opens = formatVietnamTime(lesson.checkInOpensAt);
  const closesMs = Date.parse(lesson.checkInClosesAt);
  const endsMs = Date.parse(lesson.endsAt);
  if (Number.isNaN(closesMs)) {
    return `${opens} – ${formatVietnamTime(lesson.checkInClosesAt)}`;
  }

  // Backend checkInClosesAt is exclusive: either minuteAfterLast or exact endsAt.
  if (!Number.isNaN(endsMs) && closesMs === endsMs) {
    return `${opens} – trước ${formatVietnamTime(lesson.endsAt)}`;
  }

  const inclusiveLastMinute = new Date(closesMs - 60_000);
  const opensMs = Date.parse(lesson.checkInOpensAt);
  if (!Number.isNaN(opensMs) && inclusiveLastMinute.getTime() < opensMs) {
    return `${opens} – trước ${formatVietnamTime(lesson.checkInClosesAt)}`;
  }
  return `${opens} – ${vietnamTimeFormatter.format(inclusiveLastMinute)}`;
}

function isLessonOpenAt(lesson: QrLesson, serverNowIso: string): boolean {
  if (lesson.windowStatus !== "open") return false;
  const serverNowMs = Date.parse(serverNowIso);
  const closesAtMs = Date.parse(lesson.checkInClosesAt);
  if (
    !Number.isNaN(serverNowMs) &&
    !Number.isNaN(closesAtMs) &&
    serverNowMs >= closesAtMs
  ) {
    return false;
  }
  return true;
}

export function QrAttendanceWorkspace() {
  const session = useAccessSession();
  const access = useAccessState();
  const queryClient = useQueryClient();

  const canScan =
    access.status === "verified" &&
    access.permissions.has(QR_ATTENDANCE_SCAN_PERMISSION);

  const service = useMemo(() => createQrAttendanceService(session), [session]);

  const [activeLesson, setActiveLesson] = useState<QrLesson | null>(null);
  const [scannerSessionId, setScannerSessionId] = useState(0);
  const [scannerStoppedReason, setScannerStoppedReason] = useState<
    string | null
  >(null);
  const [scanFeedback, setScanFeedback] = useState<ScanFeedback | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [openingAttendance, setOpeningAttendance] = useState(false);

  const [pickerLessons, setPickerLessons] = useState<
    readonly QrLesson[] | null
  >(null);
  const [selectedPickerKey, setSelectedPickerKey] = useState<string | null>(
    null,
  );
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [pickerConfirming, setPickerConfirming] = useState(false);

  const scanAbortRef = useRef<AbortController | null>(null);
  const lessonSelectionAbortRef = useRef<AbortController | null>(null);
  const activeContextRef = useRef<{
    sessionId: number;
    authGeneration: number;
    lessonKey: string | null;
    canScan: boolean;
  }>({
    sessionId: 0,
    authGeneration: access.generation,
    lessonKey: null,
    canScan,
  });

  useEffect(() => {
    activeContextRef.current = {
      sessionId: scannerSessionId,
      authGeneration: access.generation,
      lessonKey: activeLesson ? lessonKeyOf(activeLesson) : null,
      canScan,
    };
  }, [scannerSessionId, access.generation, activeLesson, canScan]);

  const cancelLessonSelection = useCallback(() => {
    lessonSelectionAbortRef.current?.abort();
    lessonSelectionAbortRef.current = null;
  }, []);

  const closeScannerAndClear = useCallback(
    (clearCache: boolean) => {
      cancelLessonSelection();
      if (scanAbortRef.current) {
        scanAbortRef.current.abort();
        scanAbortRef.current = null;
      }
      activeContextRef.current = {
        ...activeContextRef.current,
        sessionId: activeContextRef.current.sessionId + 1,
        lessonKey: null,
      };
      setScannerSessionId((current) => current + 1);
      setActiveLesson(null);
      setScannerStoppedReason(null);
      setScanFeedback(null);
      setActionMessage(null);
      setOpeningAttendance(false);
      setPickerLessons(null);
      setSelectedPickerKey(null);
      setPickerError(null);
      setPickerConfirming(false);
      if (clearCache) {
        queryClient.removeQueries({ queryKey: qrAttendanceQueryKeys.all });
      }
    },
    [cancelLessonSelection, queryClient],
  );

  // Immediately release camera and clear sensitive state when authorization is lost.
  useEffect(() => {
    if (!canScan) {
      closeScannerAndClear(true);
    }
  }, [canScan, closeScannerAndClear]);

  // Ensure any in-flight scan is aborted and sensitive data removed on unmount.
  useEffect(() => {
    return () => {
      cancelLessonSelection();
      if (scanAbortRef.current) {
        scanAbortRef.current.abort();
        scanAbortRef.current = null;
      }
      queryClient.removeQueries({ queryKey: qrAttendanceQueryKeys.all });
    };
  }, [cancelLessonSelection, queryClient]);

  const lessonsQuery = useQuery({
    queryKey: qrAttendanceQueryKeys.lessons(access.generation),
    queryFn: ({ signal }) => service.listLessons(signal),
    enabled: canScan,
    refetchInterval: canScan ? POLL_INTERVAL_MS : false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: false,
  });

  const activeLessonKey = activeLesson ? lessonKeyOf(activeLesson) : null;
  const summaryEnabled =
    canScan && activeLesson !== null && scannerStoppedReason === null;

  const summaryQuery = useQuery({
    queryKey: activeLesson
      ? qrAttendanceQueryKeys.summary(
          access.generation,
          activeLesson.scheduleId,
          activeLesson.lessonDate,
        )
      : ["qr-attendance", "summary", "idle"],
    queryFn: ({ signal }) =>
      service.readSummary(
        {
          scheduleId: activeLesson!.scheduleId,
          lessonDate: activeLesson!.lessonDate,
        },
        signal,
      ),
    enabled: summaryEnabled,
    refetchInterval: summaryEnabled ? POLL_INTERVAL_MS : false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: false,
    gcTime: 0,
  });

  // Refresh lesson list explicitly on browser reconnect or window focus.
  useEffect(() => {
    if (!canScan) return;
    const handleRefresh = () => {
      void lessonsQuery.refetch();
    };
    window.addEventListener("online", handleRefresh);
    window.addEventListener("focus", handleRefresh);
    return () => {
      window.removeEventListener("online", handleRefresh);
      window.removeEventListener("focus", handleRefresh);
    };
  }, [canScan, lessonsQuery]);

  // Stop scanner immediately if lessons or summary polling reports auth loss.
  useEffect(() => {
    const lessonsError = lessonsQuery.error;
    const summaryError = summaryQuery.error;

    const isAuthFailure = (error: unknown) =>
      error instanceof QrAttendanceServiceError &&
      (error.kind === "unauthorized" || error.kind === "forbidden");

    if (isAuthFailure(lessonsError) || isAuthFailure(summaryError)) {
      closeScannerAndClear(true);
      return;
    }

    if (
      activeLesson &&
      scannerStoppedReason === null &&
      summaryError instanceof QrAttendanceServiceError &&
      (summaryError.kind === "lesson_unavailable" ||
        summaryError.kind === "window_closed")
    ) {
      if (scanAbortRef.current) {
        scanAbortRef.current.abort();
        scanAbortRef.current = null;
      }
      setScannerStoppedReason(
        "Buổi học đã đóng điểm danh hoặc không còn khả dụng. Camera đã dừng.",
      );
      void lessonsQuery.refetch();
    }
  }, [
    lessonsQuery,
    summaryQuery.error,
    activeLesson,
    scannerStoppedReason,
    closeScannerAndClear,
  ]);

  // Keep camera pinned to its lesson; stop if that lesson disappears or closes.
  useEffect(() => {
    if (!activeLesson || scannerStoppedReason !== null || !lessonsQuery.data) {
      return;
    }
    const matched = lessonsQuery.data.items.find(
      (item) =>
        item.scheduleId === activeLesson.scheduleId &&
        item.lessonDate === activeLesson.lessonDate,
    );
    function stopAtWindowEnd() {
      scanAbortRef.current?.abort();
      scanAbortRef.current = null;
      setScanFeedback(null);
      setScannerStoppedReason(
        "Buổi học đã kết thúc thời gian điểm danh hoặc không còn khả dụng. Camera đã dừng.",
      );
    }

    if (!matched || !isLessonOpenAt(matched, lessonsQuery.data.serverNow)) {
      stopAtWindowEnd();
      return;
    }

    const elapsedSinceRead = Date.now() - lessonsQuery.dataUpdatedAt;
    const remaining =
      Date.parse(matched.checkInClosesAt) -
      Date.parse(lessonsQuery.data.serverNow) -
      elapsedSinceRead;
    const timer = window.setTimeout(stopAtWindowEnd, Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [
    activeLesson,
    scannerStoppedReason,
    lessonsQuery.data,
    lessonsQuery.dataUpdatedAt,
  ]);

  const startScannerForLesson = useCallback((lesson: QrLesson) => {
    if (scanAbortRef.current) {
      scanAbortRef.current.abort();
      scanAbortRef.current = null;
    }
    setActionMessage(null);
    setPickerLessons(null);
    setSelectedPickerKey(null);
    setPickerError(null);
    setScannerStoppedReason(null);
    setScanFeedback(null);
    setScannerSessionId((current) => current + 1);
    setActiveLesson(lesson);
  }, []);

  const playSuccessSoundRef = useRef<() => void>(() => {});

  const handleDecode = useCallback(
    async (token: string) => {
      const {
        sessionId,
        authGeneration,
        lessonKey,
        canScan: allowed,
      } = activeContextRef.current;

      if (!allowed || !activeLesson || !lessonKey || scannerStoppedReason) {
        return;
      }

      const controller = new AbortController();
      scanAbortRef.current = controller;

      const isStillCurrent = () => {
        const current = session.state();
        return (
          !controller.signal.aborted &&
          current.status === "verified" &&
          current.generation === authGeneration &&
          current.permissions.has(QR_ATTENDANCE_SCAN_PERMISSION) &&
          activeContextRef.current.sessionId === sessionId &&
          activeContextRef.current.lessonKey === lessonKey
        );
      };

      try {
        const receipt = await service.scan(
          {
            scheduleId: activeLesson.scheduleId,
            lessonDate: activeLesson.lessonDate,
          },
          token,
          controller.signal,
        );

        if (!isStillCurrent()) {
          return;
        }

        setScanFeedback({
          kind: "success",
          title: "Điểm danh thành công",
          displayName: receipt.displayName,
          checkedInAt: receipt.checkedInAt,
        });
        playSuccessSoundRef.current();
        void queryClient.invalidateQueries({
          queryKey: qrAttendanceQueryKeys.summary(
            authGeneration,
            activeLesson.scheduleId,
            activeLesson.lessonDate,
          ),
        });
      } catch (error) {
        if (!isStillCurrent()) {
          return;
        }

        const serviceError =
          error instanceof QrAttendanceServiceError
            ? error
            : new QrAttendanceServiceError("unavailable");

        if (serviceError.kind === "cancelled") {
          return;
        }

        if (
          serviceError.kind === "unauthorized" ||
          serviceError.kind === "forbidden"
        ) {
          closeScannerAndClear(true);
          return;
        }

        if (
          serviceError.kind === "lesson_unavailable" ||
          serviceError.kind === "window_closed"
        ) {
          setScannerStoppedReason(
            "Buổi học đã đóng điểm danh hoặc không còn khả dụng. Camera đã dừng.",
          );
          setScanFeedback({
            kind: "error",
            title: serviceError.message,
          });
          void lessonsQuery.refetch();
          return;
        }

        if (serviceError.kind === "already_checked_in") {
          setScanFeedback({
            kind: "duplicate",
            title: "Giáo lý viên đã điểm danh cho buổi học này.",
          });
          void queryClient.invalidateQueries({
            queryKey: qrAttendanceQueryKeys.summary(
              authGeneration,
              activeLesson.scheduleId,
              activeLesson.lessonDate,
            ),
          });
          return;
        }

        if (serviceError.kind === "code_unusable") {
          setScanFeedback({
            kind: "unusable",
            title: "Mã QR không hợp lệ hoặc không còn sử dụng được.",
          });
          return;
        }

        if (
          serviceError.kind === "network" ||
          serviceError.kind === "write_unconfirmed"
        ) {
          setScanFeedback({
            kind: "uncertain",
            title: "Chưa thể xác nhận kết quả điểm danh",
            detail:
              "Kết nối mạng bị gián đoạn hoặc chưa nhận được xác nhận từ máy chủ. Vui lòng kiểm tra danh sách hoặc quét lại khi có mạng.",
          });
          return;
        }

        setScanFeedback({
          kind: "error",
          title: serviceError.message,
        });
      } finally {
        if (scanAbortRef.current === controller) {
          scanAbortRef.current = null;
        }
      }
    },
    [
      activeLesson,
      scannerStoppedReason,
      service,
      session,
      queryClient,
      closeScannerAndClear,
      lessonsQuery,
    ],
  );

  const cameraActive =
    canScan && activeLesson !== null && scannerStoppedReason === null;
  const scannerKey =
    cameraActive && activeLessonKey
      ? `${access.generation}:${scannerSessionId}:${activeLessonKey}`
      : null;

  const scanner = useQrScanner({
    active: cameraActive,
    sessionKey: scannerKey,
    onDecode: handleDecode,
  });

  useEffect(() => {
    playSuccessSoundRef.current = scanner.playSuccessSound;
  }, [scanner.playSuccessSound]);

  function isCurrentLessonSelection(controller: AbortController) {
    const current = session.state();
    return (
      !controller.signal.aborted &&
      current.status === "verified" &&
      current.generation === access.generation &&
      current.permissions.has(QR_ATTENDANCE_SCAN_PERMISSION)
    );
  }

  async function handleOpenAttendance() {
    if (!canScan || lessonSelectionAbortRef.current) return;
    const controller = new AbortController();
    lessonSelectionAbortRef.current = controller;
    setOpeningAttendance(true);
    setActionMessage(null);
    try {
      const fresh = await service.listLessons(controller.signal);
      if (!isCurrentLessonSelection(controller)) return;
      queryClient.setQueryData(
        qrAttendanceQueryKeys.lessons(access.generation),
        fresh,
      );
      const openLessons = fresh.items.filter((item) =>
        isLessonOpenAt(item, fresh.serverNow),
      );
      if (openLessons.length === 0) {
        setActionMessage("Hiện chưa có buổi học nào đang mở điểm danh.");
        return;
      }
      if (openLessons.length === 1) {
        startScannerForLesson(openLessons[0]);
        return;
      }
      setPickerLessons(openLessons);
      setSelectedPickerKey(null);
      setPickerError(null);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (
        error instanceof QrAttendanceServiceError &&
        (error.kind === "unauthorized" || error.kind === "forbidden")
      ) {
        closeScannerAndClear(true);
        return;
      }
      setActionMessage(
        error instanceof QrAttendanceServiceError
          ? error.message
          : "Không thể kiểm tra danh sách buổi học đang mở điểm danh.",
      );
    } finally {
      if (lessonSelectionAbortRef.current === controller) {
        lessonSelectionAbortRef.current = null;
        setOpeningAttendance(false);
      }
    }
  }

  async function handleConfirmPickerLesson() {
    if (
      !canScan ||
      !pickerLessons ||
      !selectedPickerKey ||
      lessonSelectionAbortRef.current
    ) {
      return;
    }
    const controller = new AbortController();
    lessonSelectionAbortRef.current = controller;
    setPickerConfirming(true);
    setPickerError(null);
    try {
      const fresh = await service.listLessons(controller.signal);
      if (!isCurrentLessonSelection(controller)) return;
      queryClient.setQueryData(
        qrAttendanceQueryKeys.lessons(access.generation),
        fresh,
      );
      const openLessons = fresh.items.filter((item) =>
        isLessonOpenAt(item, fresh.serverNow),
      );
      const chosen = openLessons.find(
        (item) => lessonKeyOf(item) === selectedPickerKey,
      );
      if (!chosen) {
        setPickerLessons(openLessons.length > 0 ? openLessons : null);
        setSelectedPickerKey(null);
        setPickerError(
          "Buổi học đã chọn không còn mở điểm danh. Vui lòng chọn buổi học khác.",
        );
        return;
      }
      startScannerForLesson(chosen);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (
        error instanceof QrAttendanceServiceError &&
        (error.kind === "unauthorized" || error.kind === "forbidden")
      ) {
        closeScannerAndClear(true);
        return;
      }
      setPickerError(
        error instanceof QrAttendanceServiceError
          ? error.message
          : "Không thể xác minh buổi học đã chọn. Vui lòng thử lại.",
      );
    } finally {
      if (lessonSelectionAbortRef.current === controller) {
        lessonSelectionAbortRef.current = null;
        setPickerConfirming(false);
      }
    }
  }

  if (!canScan) {
    return (
      <div className="flex flex-col gap-3">
        <Breadcrumb
          items={[
            { label: "Tổng quan", to: "/" },
            { label: "Điểm danh" },
            { label: "Điểm danh QR" },
          ]}
        />
        <section className="panel p-6">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-field bg-danger-surface p-4 text-sm text-danger"
          >
            <AlertCircle aria-hidden className="mt-0.5 size-5 shrink-0" />
            <div>
              <h1 className="font-semibold">Không có quyền điểm danh QR</h1>
              <p className="mt-1">
                Tài khoản hiện tại không có quyền quét mã điểm danh giáo lý
                viên.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const lessons = lessonsQuery.data?.items ?? [];
  const openCount = lessonsQuery.data
    ? lessons.filter((item) =>
        isLessonOpenAt(item, lessonsQuery.data.serverNow),
      ).length
    : 0;

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Điểm danh" },
          { label: "Điểm danh QR" },
        ]}
      />
      <section className="panel md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="shrink-0 border-b border-border px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold sm:text-2xl">Điểm danh QR</h1>
              <p className="mt-0.5 text-sm text-muted">
                Danh sách buổi học hôm nay và 7 ngày tới theo giờ Việt Nam.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  void lessonsQuery.refetch();
                }}
                loading={lessonsQuery.isFetching && !lessonsQuery.isPending}
              >
                <RefreshCw aria-hidden className="size-4" />
                Làm mới
              </Button>
              <Button
                variant="primary"
                loading={openingAttendance}
                onClick={() => {
                  void handleOpenAttendance();
                }}
              >
                <QrCode aria-hidden className="size-4" />
                Điểm danh
              </Button>
            </div>
          </div>
          {actionMessage && (
            <div
              role="status"
              className="mt-3 flex items-center gap-2 rounded-field bg-information-surface px-3 py-2 text-sm text-information"
            >
              <AlertCircle aria-hidden className="size-4 shrink-0" />
              <span>{actionMessage}</span>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-5">
          {lessonsQuery.isPending && <AsyncState state="loading" />}
          {lessonsQuery.isError && (
            <AsyncState
              state="error"
              message={
                lessonsQuery.error instanceof QrAttendanceServiceError
                  ? lessonsQuery.error.message
                  : "Không thể tải danh sách buổi học."
              }
              retry={() => {
                void lessonsQuery.refetch();
              }}
            />
          )}
          {lessonsQuery.isSuccess &&
            (lessons.length === 0 ? (
              <AsyncState
                state="empty"
                message="Không có buổi học nào trong hôm nay và 7 ngày tới."
              />
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted sm:text-sm">
                  <span>
                    Tổng cộng{" "}
                    <strong className="font-semibold text-foreground">
                      {lessons.length}
                    </strong>{" "}
                    buổi học ({openCount} đang mở điểm danh)
                  </span>
                  <span className="tabular-nums">
                    Cập nhật lúc{" "}
                    {formatVietnamTimeWithSeconds(lessonsQuery.data.serverNow)}
                  </span>
                </div>
                <ul className="grid gap-3 md:grid-cols-2">
                  {lessons.map((lesson) => {
                    const key = lessonKeyOf(lesson);
                    return (
                      <li
                        key={key}
                        className={cn(
                          "rounded-card border bg-surface p-4 transition-colors",
                          lesson.windowStatus === "open"
                            ? "border-primary/40"
                            : "border-border",
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h2 className="text-base font-semibold text-foreground">
                            {lesson.name}
                          </h2>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
                              windowStatusStyles[lesson.windowStatus],
                            )}
                          >
                            {windowStatusLabels[lesson.windowStatus]}
                          </span>
                        </div>
                        <dl className="mt-3 grid gap-1.5 text-sm text-muted">
                          <div className="flex items-center justify-between gap-2">
                            <dt>Ngày học</dt>
                            <dd className="font-medium tabular-nums text-foreground">
                              {formatDisplayDate(lesson.lessonDate)}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <dt>Khung giờ học</dt>
                            <dd className="font-medium tabular-nums text-foreground">
                              {formatVietnamTime(lesson.startsAt)} –{" "}
                              {formatVietnamTime(lesson.endsAt)}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <dt>Khung điểm danh</dt>
                            <dd className="font-medium tabular-nums text-foreground">
                              {formatCheckInWindow(lesson)}
                            </dd>
                          </div>
                        </dl>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
        </div>
      </section>

      <Dialog.Root
        open={pickerLessons !== null}
        onOpenChange={(open) => {
          if (!open) {
            cancelLessonSelection();
            setPickerConfirming(false);
            setPickerLessons(null);
            setSelectedPickerKey(null);
            setPickerError(null);
          }
        }}
      >
        <DialogContent width="md" fullscreenMobile>
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
            <Dialog.Title className="text-lg font-semibold">
              Chọn buổi học để điểm danh
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Đóng">
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <div className="space-y-3 overflow-y-auto px-5 py-4">
            <Dialog.Description className="text-sm text-muted">
              Hiện có nhiều buổi học đang mở điểm danh cùng lúc. Vui lòng chọn
              một buổi học trước khi mở camera.
            </Dialog.Description>
            {pickerError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-field bg-danger-surface p-3 text-sm text-danger"
              >
                <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>{pickerError}</span>
              </div>
            )}
            <div
              role="radiogroup"
              aria-label="Danh sách buổi học đang mở điểm danh"
              className="space-y-2"
            >
              {(pickerLessons ?? []).map((lesson) => {
                const key = lessonKeyOf(lesson);
                const selected = selectedPickerKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setSelectedPickerKey(key);
                      setPickerError(null);
                    }}
                    className={cn(
                      "flex w-full flex-col gap-1 rounded-card border p-3.5 text-left transition-colors",
                      selected
                        ? "border-primary bg-accent/60"
                        : "border-border bg-surface hover:bg-accent/30",
                    )}
                  >
                    <span className="font-semibold text-foreground">
                      {lesson.name}
                    </span>
                    <span className="text-xs tabular-nums text-muted">
                      {formatDisplayDate(lesson.lessonDate)} ·{" "}
                      {formatVietnamTime(lesson.startsAt)} –{" "}
                      {formatVietnamTime(lesson.endsAt)} · Điểm danh:{" "}
                      {formatCheckInWindow(lesson)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">
            <Dialog.Close asChild>
              <Button variant="outline">Hủy</Button>
            </Dialog.Close>
            <Button
              variant="primary"
              disabled={!selectedPickerKey}
              loading={pickerConfirming}
              onClick={() => {
                void handleConfirmPickerLesson();
              }}
            >
              <Camera aria-hidden className="size-4" />
              Mở camera
            </Button>
          </div>
        </DialogContent>
      </Dialog.Root>

      <Dialog.Root
        open={activeLesson !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeScannerAndClear(false);
          }
        }}
      >
        <DialogContent width="lg" fullscreenMobile>
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-lg font-semibold">
                {activeLesson?.name ?? "Quét mã điểm danh"}
              </Dialog.Title>
              {activeLesson && (
                <Dialog.Description className="mt-0.5 text-xs tabular-nums text-muted sm:text-sm">
                  {formatDisplayDate(activeLesson.lessonDate)} ·{" "}
                  {formatVietnamTime(activeLesson.startsAt)} –{" "}
                  {formatVietnamTime(activeLesson.endsAt)} · Điểm danh:{" "}
                  {formatCheckInWindow(activeLesson)}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Đóng máy quét">
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="space-y-4 overflow-y-auto px-5 py-4">
            {scannerStoppedReason ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-card bg-warning-surface p-4 text-sm text-warning"
              >
                <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold">Phiên quét đã dừng</p>
                  <p>{scannerStoppedReason}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-card border border-border bg-foreground/95">
                  <video
                    ref={scanner.videoRef}
                    playsInline
                    muted
                    autoPlay
                    aria-label="Khung hình camera quét mã QR"
                    className="aspect-video w-full object-cover"
                  />
                  {scanner.status === "starting" && (
                    <div className="absolute inset-0 flex items-center justify-center bg-foreground/70 text-sm text-surface">
                      Đang khởi động camera...
                    </div>
                  )}
                </div>

                {scanner.status === "error" && scanner.errorMessage && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-danger-surface p-4 text-sm text-danger"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle
                        aria-hidden
                        className="mt-0.5 size-5 shrink-0"
                      />
                      <span>{scanner.errorMessage}</span>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={scanner.retryCamera}
                    >
                      <Camera aria-hidden className="size-4" />
                      Thử lại mở camera
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div aria-live="polite" aria-atomic="true">
              {!scannerStoppedReason && scanFeedback?.kind === "success" && (
                <div className="flex items-start gap-3 rounded-card bg-success-surface p-4 text-success">
                  <CheckCircle2
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide">
                      {scanFeedback.title}
                    </p>
                    <p className="mt-0.5 text-base font-semibold">
                      {scanFeedback.displayName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-sm tabular-nums">
                      <Clock aria-hidden className="size-3.5" />
                      {formatVietnamTimeWithSeconds(scanFeedback.checkedInAt)}
                    </p>
                  </div>
                </div>
              )}

              {scanFeedback && scanFeedback.kind !== "success" && (
                <div
                  role="alert"
                  className={cn(
                    "flex items-start gap-3 rounded-card p-4 text-sm",
                    scanFeedback.kind === "duplicate" ||
                      scanFeedback.kind === "uncertain"
                      ? "bg-warning-surface text-warning"
                      : "bg-danger-surface text-danger",
                  )}
                >
                  <AlertTriangle
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0"
                  />
                  <div>
                    <p className="font-semibold">{scanFeedback.title}</p>
                    {scanFeedback.detail && (
                      <p className="mt-1">{scanFeedback.detail}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {!scannerStoppedReason && (
              <div className="rounded-card border border-border bg-background/50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Users aria-hidden className="size-4 text-primary" />
                    Đã điểm danh gần đây
                  </h2>
                  <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                    Tổng: {summaryQuery.data?.total ?? 0}
                  </span>
                </div>

                {summaryQuery.isPending && !summaryQuery.data && (
                  <p className="mt-3 text-sm text-muted">
                    Đang tải danh sách điểm danh...
                  </p>
                )}

                {summaryQuery.isError && !summaryQuery.data && (
                  <p className="mt-3 text-sm text-danger">
                    Không thể tải danh sách người đã điểm danh.
                  </p>
                )}

                {summaryQuery.data &&
                  (summaryQuery.data.recent.length === 0 ? (
                    <p className="mt-3 text-sm text-muted">
                      Chưa có giáo lý viên nào điểm danh cho buổi học này.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-border">
                      {summaryQuery.data.recent.map((attendee, index) => (
                        <li
                          key={`${attendee.displayName}-${attendee.checkedInAt}-${index}`}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span className="font-medium text-foreground">
                            {attendee.displayName}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted">
                            {formatVietnamTimeWithSeconds(attendee.checkedInAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ))}
              </div>
            )}
          </div>

          <div className="flex justify-end border-t border-border px-5 py-3">
            <Dialog.Close asChild>
              <Button variant="outline">Đóng</Button>
            </Dialog.Close>
          </div>
        </DialogContent>
      </Dialog.Root>
    </div>
  );
}
