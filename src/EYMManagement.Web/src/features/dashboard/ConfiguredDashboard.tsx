import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, ExternalLink } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AsyncState } from "@/components/feedback/AsyncState";
import {
  BentoCard,
  BentoDashboardSkeleton,
  BentoGrid,
  RadialProgress,
  type BentoCardSpan,
} from "@/components/widgets/BentoDashboard";
import {
  buildYearReadQueryScope,
  useAccessSession,
  useAccessState,
} from "@/features/access";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";
import { DashboardShortcuts } from "./DashboardShortcuts";
import { LessonCalendar, type CalendarLessonItem } from "./DashboardWidgets";
import {
  createDashboardLiveService,
  DASHBOARD_SCOPE_PERMISSIONS,
  DASHBOARD_WIDGET_KIND_LABELS,
  DashboardError,
  hasDashboardCoreSourcePermissions,
  type DashboardLayoutOption,
  type DashboardRenderedWidget,
  type DashboardRowModel,
  type DashboardSeriesPointModel,
  type DashboardStatisticsData,
} from "./dashboardLiveService";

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

function StatusLabel({ status }: { status: string | null }) {
  switch (status) {
    case "late":
      return (
        <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
          Đi trễ
        </span>
      );
    case "excused":
      return (
        <span className="inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
          Vắng có phép
        </span>
      );
    case "unexcused":
      return (
        <span className="inline-flex rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">
          Vắng không phép
        </span>
      );
    case "on-time":
      return (
        <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
          Đúng giờ
        </span>
      );
    default:
      return <span className="text-muted">—</span>;
  }
}

function DashboardLayoutSelector({
  options,
  value,
  onChange,
}: {
  options: readonly DashboardLayoutOption[];
  value: string;
  onChange: (nextId: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const listId = `${id}-options`;
  const selected = options.find((item) => item.id === value);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-label="Chọn Dashboard"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listId : undefined}
          className="flex h-10 min-w-56 items-center justify-between gap-2 rounded-field border border-border bg-surface px-3 text-left text-sm font-medium shadow-xs hover:bg-secondary/50"
        >
          <span className="truncate">
            {selected?.name ?? "Chọn Dashboard"}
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
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="eym-popup z-[70] flex max-h-60 w-[max(14rem,var(--radix-popover-trigger-width))] flex-col overflow-y-auto rounded-field border border-border bg-surface p-1 shadow-lg"
        >
          <ul id={listId} role="listbox" className="space-y-0.5">
            {options.map((option) => {
              const isSelected = option.id === value;
              return (
                <li
                  key={option.id}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  onClick={() => {
                    onChange(option.id);
                    setOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onChange(option.id);
                      setOpen(false);
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-field px-2.5 py-2 text-sm hover:bg-accent",
                    isSelected && "bg-accent font-medium text-primary",
                  )}
                >
                  <span className="truncate">{option.name}</span>
                  {isSelected && (
                    <Check aria-hidden className="size-4 shrink-0" />
                  )}
                </li>
              );
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function resolveWidgetSpan(widget: DashboardRenderedWidget): BentoCardSpan {
  if (widget.size === "full") return "full";
  switch (widget.kind) {
    case "calendar":
    case "timeline":
      return "sm";
    case "line":
      return "lg";
    case "statistics":
    case "bars":
    case "late-and-absent":
      return "md";
  }
}

function StatisticsWidgetBody({ data }: { data: DashboardStatisticsData }) {
  const ratePct =
    data.attendanceRate !== null && Number.isFinite(data.attendanceRate)
      ? data.attendanceRate * 100
      : null;
  const totalTracked = Math.max(1, data.onTime + data.late + data.absent);
  const onTimePct = (data.onTime / totalTracked) * 100;
  const latePct = (data.late / totalTracked) * 100;
  const absentPct = (data.absent / totalTracked) * 100;

  return (
    <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/70 bg-widget-blue-surface/55 px-3.5 py-3">
            <div className="text-xs font-medium text-muted">Giáo lý viên</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {data.totalCatechists}
            </div>
          </div>
          <div className="rounded-xl border border-border/70 bg-widget-violet-surface/55 px-3.5 py-3">
            <div className="text-xs font-medium text-muted">Buổi học</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {data.totalLessons}
            </div>
          </div>
          <div className="col-span-2 rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3.5 py-3 sm:col-span-1">
            <div className="text-xs font-medium text-emerald-700">Có mặt</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-800">
              {data.present}
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-700/80 tabular-nums">
              {data.onTime} đúng · {data.late} trễ
            </div>
          </div>
        </div>

        <div className="space-y-1.5 rounded-xl border border-border/60 bg-background/70 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-muted">Phân bổ điểm danh</span>
            <span className="tabular-nums text-muted">
              Vắng: <strong className="text-foreground">{data.absent}</strong>
            </span>
          </div>
          <div
            aria-hidden="true"
            className="flex h-2 w-full overflow-hidden rounded-full bg-secondary"
          >
            <span
              className="bg-emerald-500 transition-all duration-500"
              style={{ width: `${onTimePct}%` }}
            />
            <span
              className="bg-amber-500 transition-all duration-500"
              style={{ width: `${latePct}%` }}
            />
            <span
              className="bg-rose-500 transition-all duration-500"
              style={{ width: `${absentPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-emerald-500" />
              Đúng giờ ({data.onTime})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-amber-500" />
              Đi trễ ({data.late})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-rose-500" />
              Vắng ({data.absent})
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-accent/35 px-5 py-4">
        <RadialProgress
          value={ratePct}
          tone="primary"
          label="Tỷ lệ điểm danh"
          sublabel={formatRate(data.attendanceRate)}
        />
      </div>
    </div>
  );
}

function BarsWidgetBody({
  data,
}: {
  data: readonly DashboardSeriesPointModel[];
}) {
  if (data.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted">
        Chưa có dữ liệu so sánh theo nhóm.
      </p>
    );
  }
  const chartData = data.map((point) => ({
    name: point.label ?? "—",
    "Đúng giờ": point.onTime,
    "Đi trễ": point.late,
    "Vắng mặt": point.absent,
  }));
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} barGap={4}>
          <CartesianGrid
            vertical={false}
            strokeDasharray="3 3"
            stroke="#e5e7eb"
          />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--color-muted)" }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--color-muted)" }}
          />
          <Tooltip />
          <Bar dataKey="Đúng giờ" fill="#059669" radius={[6, 6, 0, 0]} />
          <Bar dataKey="Đi trễ" fill="#d97706" radius={[6, 6, 0, 0]} />
          <Bar dataKey="Vắng mặt" fill="#dc2626" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function LineWidgetBody({
  data,
}: {
  data: readonly DashboardSeriesPointModel[];
}) {
  const gradientId = useId();
  if (data.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted">
        Chưa có dữ liệu biểu đồ tỷ lệ điểm danh.
      </p>
    );
  }
  const chartData = data.map((point) => ({
    name: point.bucketStart ? formatDisplayDate(point.bucketStart) : "—",
    rate:
      point.attendanceRate !== null
        ? Number((point.attendanceRate * 100).toFixed(1))
        : null,
  }));
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#790b13" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#790b13" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            strokeDasharray="3 3"
            stroke="#e5e7eb"
          />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--color-muted)" }}
          />
          <YAxis
            domain={[0, 100]}
            unit="%"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--color-muted)" }}
          />
          <Tooltip />
          <Area
            type="monotone"
            dataKey="rate"
            name="Tỷ lệ điểm danh (%)"
            stroke="#790b13"
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            dot={{ r: 3.5, fill: "#fff", stroke: "#790b13", strokeWidth: 2 }}
            activeDot={{ r: 5 }}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function TimelineWidgetBody({ data }: { data: readonly DashboardRowModel[] }) {
  if (data.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted">
        Không có buổi học nào trong khoảng thời gian hiển thị.
      </p>
    );
  }
  return (
    <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-sm">
      {data.map((row, index) => (
        <li
          key={`${row.scheduleId ?? "s"}-${row.lessonDate ?? "d"}-${index}`}
          className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-border bg-secondary/30 px-3 py-2"
        >
          <div>
            <div className="font-medium">{row.scheduleName ?? "Buổi học"}</div>
            <div className="text-xs text-muted tabular-nums">
              {row.lessonDate ? formatDisplayDate(row.lessonDate) : "—"} ·{" "}
              {formatTimeShort(row.startTime)} – {formatTimeShort(row.endTime)}
            </div>
          </div>
          {row.expected !== null && (
            <div className="text-xs text-muted tabular-nums">
              Có mặt: <strong>{row.present ?? 0}</strong> / {row.expected}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function parseInitialCalendarMonth(data: readonly DashboardRowModel[]): Date {
  const todayVn = new Date(Date.now() + 7 * 3_600_000)
    .toISOString()
    .slice(0, 10);
  const dates = data
    .map((row) => row.lessonDate)
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .sort();
  const anchor =
    dates.find((d) => d >= todayVn) ?? dates[dates.length - 1] ?? todayVn;
  const [year, month] = anchor.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

function CalendarWidgetBody({ data }: { data: readonly DashboardRowModel[] }) {
  const items = useMemo<CalendarLessonItem[]>(
    () =>
      data
        .filter((row): row is DashboardRowModel & { lessonDate: string } =>
          Boolean(row.lessonDate),
        )
        .map((row, idx) => ({
          id: `${row.scheduleId ?? "s"}-${row.lessonDate}-${idx}`,
          date: row.lessonDate,
          title: `${row.scheduleName ?? "Buổi học"} (${formatTimeShort(row.startTime)}–${formatTimeShort(row.endTime)})`,
        })),
    [data],
  );
  const initialMonth = useMemo(() => parseInitialCalendarMonth(data), [data]);
  const monthKey = `${initialMonth.getFullYear()}-${initialMonth.getMonth()}`;

  return (
    <LessonCalendar
      key={monthKey}
      items={items}
      initialMonth={initialMonth}
      emptyMessage={
        items.length === 0
          ? "Không có buổi học nào trên lịch."
          : "Tháng này chưa có buổi học."
      }
    />
  );
}

function LateAndAbsentWidgetBody({
  data,
}: {
  data: readonly DashboardRowModel[];
}) {
  if (data.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted">
        Không có lượt đi trễ hoặc vắng mặt.
      </p>
    );
  }
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-xs text-muted">
          <tr>
            <th className="px-2 py-1.5 font-medium">Giáo lý viên</th>
            <th className="px-2 py-1.5 font-medium">Ngày học</th>
            <th className="px-2 py-1.5 font-medium">Trạng thái</th>
            <th className="px-2 py-1.5 font-medium text-right">Trễ (phút)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {data.map((row, index) => (
            <tr
              key={`${row.catechistId ?? "c"}-${row.scheduleId ?? "s"}-${row.lessonDate ?? "d"}-${index}`}
            >
              <td className="px-2 py-1.5 font-medium">
                {row.catechistName ?? "—"}
              </td>
              <td className="px-2 py-1.5 tabular-nums">
                {row.lessonDate ? formatDisplayDate(row.lessonDate) : "—"}
              </td>
              <td className="px-2 py-1.5">
                <StatusLabel status={row.status} />
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">
                {row.minutesLate !== null ? row.minutesLate : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderWidgetBody(widget: DashboardRenderedWidget) {
  switch (widget.kind) {
    case "statistics":
      return <StatisticsWidgetBody data={widget.data} />;
    case "bars":
      return <BarsWidgetBody data={widget.data} />;
    case "line":
      return <LineWidgetBody data={widget.data} />;
    case "timeline":
      return <TimelineWidgetBody data={widget.data} />;
    case "calendar":
      return <CalendarWidgetBody data={widget.data} />;
    case "late-and-absent":
      return <LateAndAbsentWidgetBody data={widget.data} />;
  }
}

export function ConfiguredDashboard({
  fallback,
}: {
  fallback: ReactNode;
}) {
  const session = useAccessSession();
  const access = useAccessState();
  const queryClient = useQueryClient();

  const canViewDashboard = access.permissions.has("DASHBOARD:VIEW");
  const canReadCoreSources = hasDashboardCoreSourcePermissions(
    access.permissions,
  );
  const canViewReport = access.permissions.has("REPORT:VIEW");

  const accessScope = useMemo(
    () => buildYearReadQueryScope(access, DASHBOARD_SCOPE_PERMISSIONS),
    [access],
  );
  const scopeFingerprint = `${accessScope.generation}|${accessScope.accessRevision}|${accessScope.permissions}|${accessScope.yearScopeMode}`;

  const service = useMemo(() => createDashboardLiveService(session), [session]);

  const eligibleQuery = useQuery({
    queryKey: [
      "dashboard",
      "eligible",
      access.generation,
      access.accessRevision,
      canViewDashboard,
    ],
    enabled: canViewDashboard,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => service.getEligible(signal),
  });

  const eligibleItems = useMemo(
    () => (canViewDashboard && eligibleQuery.isSuccess ? eligibleQuery.data.items : []),
    [canViewDashboard, eligibleQuery.isSuccess, eligibleQuery.data?.items],
  );

  const [selection, setSelection] = useState<{ id: string; scope: string } | null>(null);
  const selectedLayoutId = selection?.scope === scopeFingerprint ? selection.id : null;

  const activeLayoutId = useMemo(() => {
    if (eligibleItems.length === 0) return null;
    if (
      selectedLayoutId &&
      eligibleItems.some((item) => item.id === selectedLayoutId)
    ) {
      return selectedLayoutId;
    }
    const serverActive = eligibleQuery.data?.activeLayoutId;
    if (serverActive && eligibleItems.some((item) => item.id === serverActive)) {
      return serverActive;
    }
    return eligibleItems[0].id;
  }, [eligibleItems, selectedLayoutId, eligibleQuery.data?.activeLayoutId]);

  // Immediately cancel and purge all cached widget data whenever access scope changes (TC-11).
  const previousScopeRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      previousScopeRef.current !== null &&
      previousScopeRef.current !== scopeFingerprint
    ) {
      void queryClient.cancelQueries({ queryKey: ["dashboard", "widgets"] });
      queryClient.removeQueries({ queryKey: ["dashboard", "widgets"] });
    }
    previousScopeRef.current = scopeFingerprint;
  }, [scopeFingerprint, queryClient]);

  const selectMutation = useMutation({
    mutationFn: ({ id }: { id: string; scope: string }) => service.selectLayout(id),
    onError: (_error, attempted) => {
      setSelection((current) => current === attempted ? null : current);
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "eligible"] });
    },
  });

  const widgetsQuery = useQuery({
    queryKey: [
      "dashboard",
      "widgets",
      accessScope.generation,
      accessScope.accessRevision,
      accessScope.permissions,
      accessScope.yearScopeMode,
      activeLayoutId,
    ],
    enabled: Boolean(activeLayoutId) && canViewDashboard && canReadCoreSources,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => service.readWidgets(activeLayoutId!, undefined, signal),
  });

  if (!canViewDashboard) {
    return <>{fallback}</>;
  }

  if (eligibleQuery.isPending) {
    return (
      <div className="flex flex-col gap-4 md:h-full md:min-h-0 md:overflow-y-auto md:pr-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold sm:text-2xl">Tổng quan</h1>
          <div className="eym-skeleton h-10 w-56 rounded-field" />
        </div>
        <DashboardShortcuts />
        <BentoDashboardSkeleton />
      </div>
    );
  }

  if (eligibleQuery.isError) {
    return (
      <AsyncState
        state="error"
        message="Không thể tải danh sách bố cục Dashboard."
        retry={() => void eligibleQuery.refetch()}
      />
    );
  }

  if (eligibleItems.length === 0 || !activeLayoutId) {
    return <>{fallback}</>;
  }

  const isForbidden =
    !canReadCoreSources ||
    (widgetsQuery.isError &&
      widgetsQuery.error instanceof DashboardError &&
      widgetsQuery.error.kind === "forbidden");

  const visibleWidgets =
    canReadCoreSources && widgetsQuery.isSuccess ? widgetsQuery.data : [];

  return (
    <div className="flex flex-col gap-4 md:h-full md:min-h-0 md:overflow-y-auto md:pr-1">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold sm:text-2xl">Tổng quan</h1>
        <DashboardLayoutSelector
          options={eligibleItems}
          value={activeLayoutId}
          onChange={(nextId) => {
            const attempted = { id: nextId, scope: scopeFingerprint };
            setSelection(attempted);
            selectMutation.mutate(attempted);
          }}
        />
      </div>

      <DashboardShortcuts />

      {selectMutation.isError && selectMutation.variables?.scope === scopeFingerprint && (
        <p role="alert" className="text-sm text-danger">Không thể lưu lựa chọn Dashboard.</p>
      )}

      {isForbidden ? (
        <section className="eym-bento-card p-6 text-center">
          <p
            role="alert"
            className="mx-auto max-w-lg rounded-field bg-danger-surface px-4 py-3 text-sm text-danger"
          >
            Bạn không có quyền truy cập dữ liệu điểm danh trên Dashboard này.
          </p>
        </section>
      ) : widgetsQuery.isPending ? (
        <BentoDashboardSkeleton />
      ) : widgetsQuery.isError ? (
        <section className="eym-bento-card p-6">
          <AsyncState
            state="error"
            message={
              widgetsQuery.error instanceof DashboardError
                ? widgetsQuery.error.message
                : "Không thể tải dữ liệu tiện ích Dashboard."
            }
            retry={() => void widgetsQuery.refetch()}
          />
        </section>
      ) : visibleWidgets.length === 0 ? (
        <section className="eym-bento-card p-6">
          <AsyncState
            state="empty"
            message="Không có tiện ích điểm danh nào khả dụng với quyền hiện tại."
          />
        </section>
      ) : (
        <BentoGrid>
          {visibleWidgets.map((widget, index) => (
            <BentoCard
              key={`${activeLayoutId}-${widget.position}-${widget.kind}`}
              title={DASHBOARD_WIDGET_KIND_LABELS[widget.kind]}
              span={resolveWidgetSpan(widget)}
              staggerIndex={index}
              action={
                canViewReport && widget.reportPath ? (
                  <Link
                    to={widget.reportPath}
                    className="inline-flex items-center gap-1 rounded-full bg-accent/70 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-accent"
                  >
                    <span>Chi tiết</span>
                    <ExternalLink aria-hidden className="size-3" />
                  </Link>
                ) : undefined
              }
            >
              {renderWidgetBody(widget)}
            </BentoCard>
          ))}
        </BentoGrid>
      )}
    </div>
  );
}
