import { CalendarMonthNavigation } from "@/components/ui/calendar-month-navigation";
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
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  lessonCalendar,
  recentActivity,
  type RecentActivityItem,
} from "@/data/mocks/dashboardFixtures";

export function Metric({
  count,
  icon: Icon,
}: {
  count: number;
  icon: LucideIcon;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-field bg-accent text-primary">
        <Icon aria-hidden className="size-5" />
      </span>
      <span className="text-2xl font-bold tabular-nums">{count}</span>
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
            fill="var(--color-primary)"
            radius={[5, 5, 0, 0]}
            isAnimationActive={false}
          />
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
}: {
  items?: readonly CalendarLessonItem[];
} = {}) {
  const [month, setMonth] = useState(() => new Date(2026, 11, 1));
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
              className={`grid min-h-8 place-items-center rounded-field tabular-nums ${lesson ? "bg-accent font-semibold text-primary" : ""}`}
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
              <time dateTime={lesson.date} className="font-medium text-primary">
                {formatDisplayDate(lesson.date)}
              </time>
              {lesson.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">Tháng này chưa có bài học.</p>
      )}
    </>
  );
}

export function ActivityList({
  items = recentActivity,
}: {
  items?: readonly RecentActivityItem[];
} = {}) {
  return (
    <ul className="divide-y divide-border text-sm">
      {items.map((activity) => (
        <li key={activity.date} className="flex items-start gap-3 py-2">
          <time
            dateTime={activity.date}
            className="whitespace-nowrap font-medium text-primary"
          >
            {formatDisplayDate(activity.date)}
          </time>
          <span>{activity.label}</span>
        </li>
      ))}
    </ul>
  );
}
