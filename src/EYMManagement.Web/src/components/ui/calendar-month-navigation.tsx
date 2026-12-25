import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { calendarDate } from "@/lib/date-only";
import { SelectField } from "./select-field";

const months = Array.from({ length: 12 }, (_, value) => ({
  value,
  label: `Tháng ${value + 1}`,
}));

export function CalendarMonthNavigation({
  month,
  onChange,
}: {
  month: Date;
  onChange: (date: Date) => void;
}) {
  const id = useId();
  const year = month.getFullYear();
  const index = month.getMonth();
  const [draft, setDraft] = useState<string | null>(null);
  const displayedYear = String(year).padStart(4, "0");
  function commit(text: string) {
    if (/^\d{4}$/.test(text)) onChange(calendarDate(Number(text), index));
    setDraft(null);
  }
  return (
    <div
      className="flex items-center gap-1"
      role="group"
      aria-label="Chuyển tháng và năm"
    >
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-field hover:bg-accent"
        aria-label="Tháng trước"
        disabled={year === 0 && index === 0}
        onClick={() => onChange(calendarDate(year, index - 1))}
      >
        <ChevronLeft aria-hidden className="size-4" />
      </button>
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="sr-only">
          Tháng
        </label>
        <SelectField
          id={id}
          options={months}
          value={index}
          onValueChange={(next) => onChange(calendarDate(year, next))}
        />
      </div>
      <label className="min-w-0">
        <span className="sr-only">Năm</span>
        <input
          className="field w-19 text-center tabular-nums"
          inputMode="numeric"
          maxLength={4}
          value={draft ?? displayedYear}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={(event) => {
            if (draft !== null) commit(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(event.currentTarget.value);
            }
          }}
        />
      </label>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-field hover:bg-accent"
        aria-label="Tháng sau"
        disabled={year === 9999 && index === 11}
        onClick={() => onChange(calendarDate(year, index + 1))}
      >
        <ChevronRight aria-hidden className="size-4" />
      </button>
    </div>
  );
}
