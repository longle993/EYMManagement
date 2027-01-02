import { CalendarMonthNavigation } from "@/components/ui/calendar-month-navigation";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";
import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  startOfMonth,
} from "date-fns";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { accentBarColors, divisionTone } from "@/lib/tones";
import {
  lessonCalendar,
  recentActivity,
  type RecentActivityItem,
} from "@/data/mocks/dashboardFixtures";

const metricTones = {
  blue: {
    icon: "bg-widget-blue-surface text-widget-blue",
    badge: "bg-widget-blue-surface text-widget-blue",
    bar: "bg-widget-blue",
  },
  teal: {
    icon: "bg-widget-teal-surface text-widget-teal",
    badge: "bg-widget-teal-surface text-widget-teal",
    bar: "bg-widget-teal",
  },
  violet: {
    icon: "bg-widget-violet-surface text-widget-violet",
    badge: "bg-widget-violet-surface text-widget-violet",
    bar: "bg-widget-violet",
  },
  orange: {
    icon: "bg-widget-orange-surface text-widget-orange",
    badge: "bg-widget-orange-surface text-widget-orange",
    bar: "bg-widget-orange",
  },
} as const;

export function Metric({
  count,
  icon: Icon,
  tone,
  badge,
  progress = 78,
}: {
  count: number;
  icon: LucideIcon;
  tone: keyof typeof metricTones;
  badge?: string;
  progress?: number;
}) {
  const palette = metricTones[tone];
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full",
          palette.icon,
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {count}
          </span>
          {badge && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
                palette.badge,
              )}
            >
              {badge}
            </span>
          )}
        </div>
        <div
          aria-hidden="true"
          className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-secondary"
        >
          <span
            className={cn("block h-full rounded-full", palette.bar)}
            style={{ width: `${Math.max(12, Math.min(100, progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function DivisionChart({
  data,
}: {
  data: { name: string; count: number }[];
}) {
  return (
    <>
      <div aria-hidden="true" className="overflow-hidden">
        <BarChart
          width={460}
          height={155}
          data={data}
          margin={{ top: 8, right: 10, bottom: 0, left: -12 }}
          accessibilityLayer={false}
          style={{ width: "100%", height: "auto" }}
        >
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--color-muted)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fontSize: 12, fill: "var(--color-muted)" }}
          />
          <Bar
            dataKey="count"
            fill="var(--color-widget-blue)"
            radius={[5, 5, 0, 0]}
            isAnimationActive={false}
          >
            {data.map((entry) => (
              <Cell
                key={entry.name}
                fill={accentBarColors[divisionTone(entry.name)]}
              />
            ))}
          </Bar>
        </BarChart>
      </div>
      <table
        aria-label="Số thiếu nhi theo ngành"
        className="mt-2 w-full table-fixed border-t border-border text-left text-xs"
      >
        <thead>
          <tr>
            {data.map((division) => (
              <th key={division.name} scope="col" className="py-2 font-medium">
                {division.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {data.map((division) => (
              <td key={division.name} className="tabular-nums text-muted">
                {division.count}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </>
  );
}

const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export interface CalendarLessonItem {
  id?: string;
  date: string;
  title: string;
}

export function LessonCalendar({
  items,
  initialMonth,
  emptyMessage = "Tháng này chưa có bài học.",
}: {
  items?: readonly CalendarLessonItem[];
  initialMonth?: Date;
  emptyMessage?: string;
} = {}) {
  const [month, setMonth] = useState(
    () =>
      initialMonth
        ? new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1)
        : new Date(2026, 11, 1),
  );
  const days = eachDayOfInterval({
    start: startOfMonth(month),
    end: endOfMonth(month),
  });
  const leading = (getDay(days[0]) + 6) % 7;
  const calendarMonth = format(month, "yyyy-MM");
  const source: readonly CalendarLessonItem[] = items ?? lessonCalendar;
  const lessons = source.filter((item) => item.date.startsWith(calendarMonth));
  return (
    <>
      <CalendarMonthNavigation month={month} onChange={setMonth} />
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {weekdays.map((day) => (
          <span key={day} className="py-1 font-semibold text-muted">
            {day}
          </span>
        ))}
        {Array.from({ length: leading }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {days.map((date) => {
          const key = format(date, "yyyy-MM-dd");
          const lesson = lessons.find((item) => item.date === key);
          return (
            <span
              key={key}
              aria-label={formatDisplayDate(key)}
              className={cn(
                "mx-auto grid size-8 place-items-center rounded-full tabular-nums transition-colors",
                lesson
                  ? "bg-widget-blue-surface font-semibold text-widget-blue ring-1 ring-widget-blue/35"
                  : "text-foreground/80",
              )}
            >
              {date.getDate()}
            </span>
          );
        })}
      </div>
      {lessons.length ? (
        <ul className="mt-3 divide-y divide-border text-sm">
          {lessons.map((lesson, index) => (
            <li
              key={lesson.id ?? `${lesson.date}-${index}`}
              className="flex gap-2 py-1.5"
            >
              <time
                dateTime={lesson.date}
                className="font-medium text-widget-blue"
              >
                {formatDisplayDate(lesson.date)}
              </time>
              {lesson.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">{emptyMessage}</p>
      )}
    </>
  );
}

const activityDotTones = [
  "before:bg-widget-blue",
  "before:bg-widget-teal",
  "before:bg-widget-violet",
  "before:bg-widget-orange",
] as const;

export function ActivityList({
  items = recentActivity,
}: {
  items?: readonly RecentActivityItem[];
} = {}) {
  return (
    <ul className="ml-2 border-l-2 border-border/70 pl-4 text-sm">
      {items.map((activity, index) => (
        <li
          key={activity.date}
          className={cn(
            "relative flex flex-col gap-0.5 py-2 before:absolute before:top-3 before:-left-[22px] before:size-2.5 before:rounded-full before:ring-3 before:ring-surface",
            activityDotTones[index % activityDotTones.length],
          )}
        >
          <time
            dateTime={activity.date}
            className="text-[11px] font-semibold whitespace-nowrap text-primary"
          >
            {formatDisplayDate(activity.date)}
          </time>
          <span className="text-xs font-medium text-foreground">
            {activity.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
