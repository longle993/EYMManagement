import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable } from "@/components/tables/DataTable";
import { TablePagination } from "@/components/tables/TablePagination";
import { DateField } from "@/components/ui/date-field";
import { Input } from "@/components/ui/input";
import {
  buildYearReadQueryScope,
  useAccessSession,
  useAccessState,
} from "@/features/access";
import { cn } from "@/lib/cn";
import { formatDisplayDate, parseDisplayDate } from "@/lib/date-only";
import {
  parseAttendanceReportQuery,
  serializeAttendanceReportQuery,
  type AttendanceReportTab,
  type AttendanceReportUrlQuery,
} from "./attendanceReportQuery";
import {
  AttendanceReportError,
  createAttendanceReportService,
  hasCoreReportPermissions,
  hasExportReportPermissions,
  isExportScopeMatching,
  REPORT_SCOPE_PERMISSIONS,
  type AttendanceReportRowModel,
} from "./attendanceReportService";

const TAB_DEFINITIONS: readonly {
  readonly id: AttendanceReportTab;
  readonly label: string;
}[] = [
  { id: "catechists", label: "Theo giáo lý viên" },
  { id: "lessons", label: "Theo buổi học" },
  { id: "details", label: "Chi tiết" },
];

function formatRate(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return "—";
  const pct = rate * 100;
  return `${Number.isInteger(pct) ? pct.toFixed(0) : pct.toFixed(1)}%`;
}

function formatTimeShort(value: string | null): string {
  if (!value) return "—";
  const match = /^(\d{2}:\d{2})/.exec(value.trim());
  return match ? match[1] : value;
}

function formatCheckedInTime(value: string | null): string {
  if (!value) return "—";
  const match = /T(\d{2}:\d{2}:\d{2})/.exec(value);
  if (match) return match[1];
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(parsed);
}

function StatusBadge({ status }: { status: string | null }) {
  switch (status) {
    case "on-time":
      return (
        <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          Đúng giờ
        </span>
      );
    case "late":
      return (
        <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
          Đi trễ
        </span>
      );
    case "excused":
      return (
        <span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-800">
          Vắng có phép
        </span>
      );
    case "unexcused":
      return (
        <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-800">
          Vắng không phép
        </span>
      );
    default:
      return <span className="text-muted">—</span>;
  }
}

function ReportCombobox({
  id,
  options,
  value,
  onValueChange,
  placeholder = "Chọn một mục",
  disabled = false,
}: {
  id: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const listId = `${id}-options`;
  const selected = options.find((option) => option.value === value);

  return (
    <Popover.Root
      open={open && !disabled}
      onOpenChange={(next) => setOpen(next && !disabled)}
    >
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-expanded={open && !disabled}
          aria-haspopup="listbox"
          aria-controls={open && !disabled ? listId : undefined}
          className="flex h-9 min-h-9 w-full min-w-0 items-center justify-between gap-1 rounded-field border border-border bg-surface px-2.5 text-left text-sm disabled:opacity-55"
        >
          <span className={cn("min-w-0 truncate", !selected && "text-muted")}>
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-muted transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className="eym-popup z-[70] flex max-h-60 w-[max(12rem,var(--radix-popover-trigger-width))] flex-col overflow-y-auto rounded-field border border-border bg-surface p-1 shadow-lg"
        >
          <ul id={listId} role="listbox" className="space-y-0.5">
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  onClick={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onValueChange(option.value);
                      setOpen(false);
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-field px-2.5 py-2 text-sm hover:bg-accent",
                    isSelected && "bg-accent font-medium text-primary",
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check aria-hidden className="size-4 shrink-0" />}
                </li>
              );
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function AttendanceReportWorkspace() {
  const id = useId();
  const session = useAccessSession();
  const access = useAccessState();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canReadCore = hasCoreReportPermissions(access.permissions);
  const canViewYears = access.permissions.has("ACADEMIC_YEAR:VIEW");
  const canAssignment = access.permissions.has("CATECHIST_ASSIGNMENT:VIEW");
  const canFilterDivisions =
    canAssignment && access.permissions.has("DIVISION:VIEW");
  const canFilterClassrooms =
    canAssignment && access.permissions.has("CLASS:VIEW");
  const canExport = hasExportReportPermissions(access.permissions);

  const accessScope = useMemo(
    () => buildYearReadQueryScope(access, REPORT_SCOPE_PERMISSIONS),
    [access],
  );

  const service = useMemo(
    () => createAttendanceReportService(session),
    [session],
  );

  const query = useMemo(
    () => parseAttendanceReportQuery(searchParams),
    [searchParams],
  );

  const [searchInput, setSearchInput] = useState(query.q);
  const [fromDateInput, setFromDateInput] = useState(
    query.fromDate ? formatDisplayDate(query.fromDate) : "",
  );
  const [toDateInput, setToDateInput] = useState(
    query.toDate ? formatDisplayDate(query.toDate) : "",
  );

  useEffect(() => {
    setSearchInput(query.q);
  }, [query.q]);

  useEffect(() => {
    setFromDateInput(query.fromDate ? formatDisplayDate(query.fromDate) : "");
  }, [query.fromDate]);

  useEffect(() => {
    setToDateInput(query.toDate ? formatDisplayDate(query.toDate) : "");
  }, [query.toDate]);

  const changeQuery = useCallback(
    (patch: Partial<AttendanceReportUrlQuery>, replace = false) => {
      const next: AttendanceReportUrlQuery = {
        ...query,
        ...patch,
      };
      setSearchParams(serializeAttendanceReportQuery(next), { replace });
    },
    [query, setSearchParams],
  );

  // Immediately cancel and purge all cached report data and abort any in-flight export whenever access scope changes (TC-11, AR-CVG-02).
  const previousScopeRef = useRef<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const scopeFingerprint = `${accessScope.generation}|${accessScope.accessRevision}|${accessScope.permissions}|${accessScope.yearScopeMode}`;
  useEffect(() => {
    if (
      previousScopeRef.current !== null &&
      previousScopeRef.current !== scopeFingerprint
    ) {
      exportAbortRef.current?.abort();
      exportAbortRef.current = null;
      void queryClient.cancelQueries({
        queryKey: ["attendance-reporting", "report"],
      });
      queryClient.removeQueries({
        queryKey: ["attendance-reporting", "report"],
      });
    }
    previousScopeRef.current = scopeFingerprint;
  }, [scopeFingerprint, queryClient]);

  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
      exportAbortRef.current = null;
    };
  }, []);

  const yearsQuery = useQuery({
    queryKey: [
      "attendance-reporting",
      "years",
      access.generation,
      access.accessRevision,
      accessScope.yearScopeMode,
    ],
    enabled: canViewYears,
    retry: false,
    staleTime: 30_000,
    queryFn: ({ signal }) => service.listEligibleYears(signal),
  });

  const effectiveQuery = useMemo<AttendanceReportUrlQuery>(
    () => ({
      ...query,
      divisionId: canFilterDivisions ? query.divisionId : null,
      classroomId: canFilterClassrooms ? query.classroomId : null,
    }),
    [query, canFilterDivisions, canFilterClassrooms],
  );

  const reportQuery = useQuery({
    queryKey: [
      "attendance-reporting",
      "report",
      accessScope.generation,
      accessScope.accessRevision,
      accessScope.permissions,
      accessScope.yearScopeMode,
      effectiveQuery.tab,
      effectiveQuery.academicYearId,
      effectiveQuery.fromDate,
      effectiveQuery.toDate,
      effectiveQuery.divisionId,
      effectiveQuery.classroomId,
      effectiveQuery.q,
      effectiveQuery.page,
      effectiveQuery.pageSize,
    ],
    enabled: canReadCore,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => service.read(effectiveQuery, signal),
  });

  // Only expose report data when core permissions are active and query succeeded for the current scope.
  const reportData =
    canReadCore && reportQuery.isSuccess ? reportQuery.data : undefined;

  const yearOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const y of yearsQuery.data ?? []) {
      map.set(y.id, y.name);
    }
    for (const y of reportData?.filterOptions.academicYears ?? []) {
      map.set(y.id, y.name);
    }
    return [...map.entries()].map(([value, label]) => ({ value, label }));
  }, [yearsQuery.data, reportData?.filterOptions.academicYears]);

  const activeYearId =
    query.academicYearId ??
    reportData?.academicYearId ??
    yearsQuery.data?.find((y) => y.isCurrent)?.id ??
    yearsQuery.data?.[0]?.id ??
    "";

  const divisionOptions = useMemo(() => {
    const list = reportData?.filterOptions.divisions ?? [];
    return [
      { value: "", label: "Tất cả ngành" },
      ...list.map((d) => ({ value: d.id, label: d.name })),
    ];
  }, [reportData?.filterOptions.divisions]);

  const classroomOptions = useMemo(() => {
    const list = reportData?.filterOptions.classrooms ?? [];
    const filtered = effectiveQuery.divisionId
      ? list.filter((c) => c.divisionId === effectiveQuery.divisionId)
      : list;
    return [
      { value: "", label: "Tất cả lớp" },
      ...filtered.map((c) => ({ value: c.id, label: c.name })),
    ];
  }, [reportData?.filterOptions.classrooms, effectiveQuery.divisionId]);

  const exportMutation = useMutation({
    mutationFn: async () => {
      exportAbortRef.current?.abort();
      const controller = new AbortController();
      exportAbortRef.current = controller;
      const capturedScope = buildYearReadQueryScope(
        session.state(),
        REPORT_SCOPE_PERMISSIONS,
      );
      const capturedQuery = effectiveQuery;
      try {
        const blob = await service.exportWorkbook(
          capturedQuery,
          controller.signal,
        );
        return { blob, capturedScope, capturedQuery, controller };
      } finally {
        if (exportAbortRef.current === controller) {
          exportAbortRef.current = null;
        }
      }
    },
    onSuccess: ({ blob, capturedScope, capturedQuery, controller }) => {
      // Synchronously verify current access scope right before initiating the browser download (AR-CVG-02).
      if (
        controller.signal.aborted ||
        !isExportScopeMatching(session.state(), capturedScope, capturedQuery)
      ) {
        return;
      }
      if (!blob) {
        toast.info("Không có dữ liệu phù hợp để xuất Excel.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "catechist-attendance.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    },
    onError: (error) => {
      if (
        error instanceof AttendanceReportError &&
        error.kind === "stale-access"
      ) {
        return;
      }
      toast.error(
        error instanceof AttendanceReportError
          ? error.message
          : "Không thể xuất tệp Excel báo cáo điểm danh.",
      );
    },
  });

  const catechistColumns = useMemo<ColumnDef<AttendanceReportRowModel>[]>(() => {
    const cols: ColumnDef<AttendanceReportRowModel>[] = [
      {
        id: "catechistName",
        header: "Giáo lý viên",
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.catechistName ?? "—"}
          </span>
        ),
      },
    ];
    if (canFilterClassrooms) {
      cols.push({
        id: "classroomLabels",
        header: "Lớp học",
        cell: ({ row }) =>
          row.original.classroomLabels.length > 0
            ? row.original.classroomLabels.join(", ")
            : "—",
      });
    }
    cols.push(
      {
        id: "totalLessons",
        header: "Tổng buổi",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.totalLessons ?? 0}
          </span>
        ),
      },
      {
        id: "present",
        header: "Có mặt",
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.present ?? 0}</span>
        ),
      },
      {
        id: "onTime",
        header: "Đúng giờ",
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.onTime ?? 0}</span>
        ),
      },
      {
        id: "late",
        header: "Đi trễ",
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.late ?? 0}</span>
        ),
      },
      {
        id: "absent",
        header: "Vắng (CP/KP)",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.absent ?? 0} ({row.original.excused ?? 0}/
            {row.original.unexcused ?? 0})
          </span>
        ),
      },
      {
        id: "attendanceRate",
        header: "Tỷ lệ",
        cell: ({ row }) => (
          <span className="tabular-nums font-medium">
            {formatRate(row.original.attendanceRate)}
          </span>
        ),
      },
    );
    return cols;
  }, [canFilterClassrooms]);

  const lessonColumns = useMemo<ColumnDef<AttendanceReportRowModel>[]>(
    () => [
      {
        id: "lessonDate",
        header: "Ngày học",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.lessonDate
              ? formatDisplayDate(row.original.lessonDate)
              : "—"}
          </span>
        ),
      },
      {
        id: "scheduleName",
        header: "Lịch điểm danh",
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.scheduleName ?? "—"}
          </span>
        ),
      },
      {
        id: "expected",
        header: "Dự kiến",
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.expected ?? "—"}</span>
        ),
      },
      {
        id: "present",
        header: "Có mặt",
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.present ?? 0}</span>
        ),
      },
      {
        id: "late",
        header: "Đi trễ",
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.late ?? 0}</span>
        ),
      },
      {
        id: "absent",
        header: "Vắng (CP/KP)",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.absent ?? 0} ({row.original.excused ?? 0}/
            {row.original.unexcused ?? 0})
          </span>
        ),
      },
    ],
    [],
  );

  const detailColumns = useMemo<ColumnDef<AttendanceReportRowModel>[]>(
    () => [
      {
        id: "catechistName",
        header: "Giáo lý viên",
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.catechistName ?? "—"}
          </span>
        ),
      },
      {
        id: "lessonDate",
        header: "Ngày học",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.lessonDate
              ? formatDisplayDate(row.original.lessonDate)
              : "—"}
          </span>
        ),
      },
      {
        id: "startTime",
        header: "Giờ bắt đầu",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatTimeShort(row.original.startTime)}
          </span>
        ),
      },
      {
        id: "checkedInAt",
        header: "Điểm danh đầu tiên",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatCheckedInTime(row.original.checkedInAt)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Trạng thái",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "minutesLate",
        header: "Số phút trễ",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.minutesLate !== null ? row.original.minutesLate : "—"}
          </span>
        ),
      },
    ],
    [],
  );

  const activeColumns =
    query.tab === "lessons"
      ? lessonColumns
      : query.tab === "details"
        ? detailColumns
        : catechistColumns;

  const totalCount = reportData?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / query.pageSize));
  const summary = reportData?.summary;

  const isForbidden =
    !canReadCore ||
    (reportQuery.isError &&
      reportQuery.error instanceof AttendanceReportError &&
      reportQuery.error.kind === "forbidden");

  const errorMessage = isForbidden
    ? "Bạn không có quyền truy cập dữ liệu báo cáo điểm danh."
    : reportQuery.error instanceof AttendanceReportError
      ? reportQuery.error.message
      : "Không thể tải báo cáo điểm danh giáo lý viên.";

  const effectiveFromDisplay =
    fromDateInput ||
    (reportData?.fromDate ? formatDisplayDate(reportData.fromDate) : "");
  const effectiveToDisplay =
    toDateInput ||
    (reportData?.toDate ? formatDisplayDate(reportData.toDate) : "");

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Điểm danh" },
          { label: "Báo cáo điểm danh" },
        ]}
      />

      <section className="panel overflow-hidden md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="shrink-0 space-y-3 border-b border-border px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold sm:text-2xl">
              Báo cáo điểm danh giáo lý viên
            </h1>
            {canExport && (
              <ActionButton
                action="export"
                label="Xuất Excel"
                variant="outline"
                loading={exportMutation.isPending}
                disabled={
                  !reportData ||
                  reportData.summary.totalLessons === 0 ||
                  exportMutation.isPending
                }
                onClick={() => exportMutation.mutate()}
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {canViewYears && (
              <FormField id={`${id}-year`} label="Năm học">
                <ReportCombobox
                  id={`${id}-year`}
                  options={yearOptions}
                  value={activeYearId}
                  onValueChange={(value) =>
                    changeQuery({
                      academicYearId: value || null,
                      fromDate: null,
                      toDate: null,
                      divisionId: null,
                      classroomId: null,
                      page: 1,
                    })
                  }
                  placeholder="Chọn năm học"
                />
              </FormField>
            )}

            <FormField id={`${id}-fromDate`} label="Từ ngày">
              <DateField
                id={`${id}-fromDate`}
                value={effectiveFromDisplay}
                onChange={(next) => {
                  setFromDateInput(next);
                  const trimmed = next.trim();
                  if (!trimmed) {
                    changeQuery({ fromDate: null, page: 1 });
                    return;
                  }
                  const iso = parseDisplayDate(trimmed);
                  if (iso) {
                    changeQuery({ fromDate: iso, page: 1 });
                  }
                }}
              />
            </FormField>

            <FormField id={`${id}-toDate`} label="Đến ngày">
              <DateField
                id={`${id}-toDate`}
                value={effectiveToDisplay}
                onChange={(next) => {
                  setToDateInput(next);
                  const trimmed = next.trim();
                  if (!trimmed) {
                    changeQuery({ toDate: null, page: 1 });
                    return;
                  }
                  const iso = parseDisplayDate(trimmed);
                  if (iso) {
                    changeQuery({ toDate: iso, page: 1 });
                  }
                }}
              />
            </FormField>

            {canFilterDivisions && (
              <FormField id={`${id}-division`} label="Ngành">
                <ReportCombobox
                  id={`${id}-division`}
                  options={divisionOptions}
                  value={effectiveQuery.divisionId ?? ""}
                  onValueChange={(value) =>
                    changeQuery({
                      divisionId: value || null,
                      classroomId: null,
                      page: 1,
                    })
                  }
                />
              </FormField>
            )}

            {canFilterClassrooms && (
              <FormField id={`${id}-classroom`} label="Lớp học">
                <ReportCombobox
                  id={`${id}-classroom`}
                  options={classroomOptions}
                  value={effectiveQuery.classroomId ?? ""}
                  onValueChange={(value) =>
                    changeQuery({
                      classroomId: value || null,
                      page: 1,
                    })
                  }
                />
              </FormField>
            )}

            <FormField id={`${id}-search`} label="Tìm giáo lý viên">
              <Input
                id={`${id}-search`}
                type="search"
                aria-label="Tìm giáo lý viên"
                placeholder="Nhập tên giáo lý viên..."
                value={searchInput}
                onChange={(event) => {
                  const next = event.target.value;
                  setSearchInput(next);
                  if (next.trim() === "" && query.q !== "") {
                    changeQuery({ q: "", page: 1 });
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    changeQuery({ q: searchInput.trim(), page: 1 });
                  }
                }}
                onBlur={() => {
                  if (searchInput.trim() !== query.q) {
                    changeQuery({ q: searchInput.trim(), page: 1 });
                  }
                }}
                className="h-9 text-sm"
              />
            </FormField>
          </div>

          {summary && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              <div className="rounded-field border border-border bg-secondary/40 px-3 py-2">
                <div className="text-xs text-muted">Tổng giáo lý viên</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums">
                  {summary.totalCatechists}
                </div>
              </div>
              <div className="rounded-field border border-border bg-secondary/40 px-3 py-2">
                <div className="text-xs text-muted">Tổng buổi học</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums">
                  {summary.totalLessons}
                </div>
              </div>
              <div className="rounded-field border border-border bg-secondary/40 px-3 py-2">
                <div className="text-xs text-muted">Có mặt</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums">
                  {summary.present}
                </div>
              </div>
              <div className="rounded-field border border-border bg-emerald-50 px-3 py-2">
                <div className="text-xs text-emerald-700">Đúng giờ</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-emerald-800">
                  {summary.onTime}
                </div>
              </div>
              <div className="rounded-field border border-border bg-amber-50 px-3 py-2">
                <div className="text-xs text-amber-700">Đi trễ</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-amber-800">
                  {summary.late}
                </div>
              </div>
              <div className="rounded-field border border-border bg-rose-50 px-3 py-2">
                <div className="text-xs text-rose-700">Vắng mặt</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-rose-800">
                  {summary.absent}
                  <span className="ml-1 text-xs font-normal text-muted">
                    ({summary.excused} CP / {summary.unexcused} KP)
                  </span>
                </div>
              </div>
              <div className="rounded-field border border-border bg-accent/60 px-3 py-2">
                <div className="text-xs text-primary">Tỷ lệ điểm danh</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-primary">
                  {formatRate(summary.attendanceRate)}
                </div>
              </div>
            </div>
          )}

          <div
            role="tablist"
            aria-label="Chế độ xem báo cáo điểm danh"
            className="flex flex-wrap gap-1 border-t border-border pt-2"
          >
            {TAB_DEFINITIONS.map((tab) => {
              const selected = query.tab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => changeQuery({ tab: tab.id, page: 1 })}
                  className={cn(
                    "min-h-10 rounded-field px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    selected
                      ? "bg-primary text-white"
                      : "bg-secondary text-foreground hover:bg-accent",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {isForbidden ? (
          <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:p-6">
            <div
              role="alert"
              className="max-w-lg rounded-field bg-danger-surface px-4 py-3 text-center text-sm text-danger"
            >
              {errorMessage}
            </div>
          </div>
        ) : reportQuery.isPending ? (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center">
            <AsyncState state="loading" />
          </div>
        ) : reportQuery.isError ? (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center">
            <AsyncState
              state="error"
              message={errorMessage}
              retry={
                reportQuery.error instanceof AttendanceReportError &&
                (reportQuery.error.kind === "validation" ||
                  reportQuery.error.kind === "missing-current-year")
                  ? undefined
                  : () => void reportQuery.refetch()
              }
            />
          </div>
        ) : !reportData || reportData.items.length === 0 ? (
          <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center">
            <AsyncState
              state="empty"
              message="Không có dữ liệu điểm danh phù hợp với bộ lọc đã chọn."
            />
          </div>
        ) : (
          <DataTable
            label="Bảng báo cáo điểm danh giáo lý viên"
            data={[...reportData.items]}
            columns={activeColumns}
            rowId={(row) =>
              `${row.catechistId ?? "c"}-${row.scheduleId ?? "s"}-${row.lessonDate ?? "d"}-${row.startTime ?? "t"}`
            }
            fillHeight
          />
        )}

        {reportData && (
          <TablePagination
            label="Phân trang báo cáo điểm danh"
            page={query.page}
            pages={totalPages}
            pageSize={query.pageSize}
            totalCount={totalCount}
            onPageChange={(page) => changeQuery({ page })}
            onPageSizeChange={(pageSize) => changeQuery({ pageSize, page: 1 })}
          />
        )}
      </section>
    </div>
  );
}
