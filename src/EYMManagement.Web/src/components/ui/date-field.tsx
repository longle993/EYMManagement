import { CalendarDays } from "lucide-react";
import { Popover } from "radix-ui";
import {
  useLayoutEffect,
  useRef,
  useState,
  type AriaAttributes,
  type KeyboardEvent,
  type Ref,
} from "react";
import {
  calendarDate,
  calendarIso,
  formatDisplayDate,
  parseDisplayDate,
} from "@/lib/date-only";
import { cn } from "@/lib/cn";
import { CalendarMonthNavigation } from "./calendar-month-navigation";

const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

interface DateFieldProps extends Pick<
  AriaAttributes,
  "aria-invalid" | "aria-describedby"
> {
  id: string;
  value: string;
  onChange: (text: string) => void;
  onCommit?: (text: string) => void;
  onBlur?: () => void;
  ref?: Ref<HTMLInputElement>;
  required?: boolean;
  disabled?: boolean;
}

export function DateField({
  id,
  value,
  onChange,
  onCommit,
  onBlur,
  ref,
  required,
  disabled,
  ...aria
}: DateFieldProps) {
  const selected = parseDisplayDate(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => new Date());
  const dayRef = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const tabbing = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const year = active.getFullYear();
  const month = active.getMonth();
  const first = calendarDate(year, month);
  const offset = (first.getDay() + 6) % 7;
  const count = calendarDate(year, month + 1, 0).getDate();

  useLayoutEffect(() => {
    if (open && focusDay.current) {
      focusDay.current = false;
      dayRef.current?.focus();
    }
  }, [active, open]);

  function changeOpen(next: boolean) {
    if (next) {
      const [y, m, d] = selected?.split("-").map(Number) ?? [];
      setActive(y === undefined ? new Date() : calendarDate(y, m - 1, d));
    }
    setOpen(next);
  }

  function choose(date: Date) {
    const text = formatDisplayDate(calendarIso(date));
    onChange(text);
    onCommit?.(text);
    setOpen(false);
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>) {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[
      event.key
    ];
    if (delta === undefined) return;
    event.preventDefault();
    const next = calendarDate(year, month, active.getDate() + delta);
    if (next.getFullYear() < 0 || next.getFullYear() > 9999) return;
    focusDay.current = true;
    setActive(next);
  }

  return (
    <Popover.Root open={open && !disabled} onOpenChange={changeOpen}>
      <div
        className="flex min-w-0 items-center gap-1"
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget) || open) return;
          onCommit?.(value);
        }}
      >
        <input
          {...aria}
          ref={ref}
          id={id}
          type="text"
          value={value}
          required={required}
          disabled={disabled}
          placeholder="dd/MM/yyyy"
          autoComplete="off"
          className="field w-full min-w-0 aria-invalid:border-danger"
          onChange={(event) => onChange(event.currentTarget.value)}
          onBlur={onBlur}
          onKeyDown={(event) => {
            if (event.key === "Enter" && onCommit) {
              event.preventDefault();
              onCommit(value);
            }
          }}
        />
        <Popover.Trigger
          ref={trigger}
          type="button"
          aria-label="Mở lịch"
          disabled={disabled}
          className="field grid size-11 shrink-0 place-items-center hover:bg-accent"
        >
          <CalendarDays aria-hidden className="size-4" />
        </Popover.Trigger>
      </div>
      <Popover.Portal>
        <Popover.Content
          inert={!open || disabled}
          aria-label="Chọn ngày"
          align="start"
          sideOffset={5}
          collisionPadding={8}
          className="eym-popup panel z-[65] w-80 max-w-[var(--radix-popover-content-available-width)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-2"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            dayRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (tabbing.current) event.preventDefault();
            tabbing.current = false;
          }}
          onKeyDown={(event) => {
            if (event.key === "Tab" && !event.defaultPrevented) {
              const controls = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>(
                  "button:not(:disabled),input:not(:disabled)",
                ),
              ).filter((item) => item.tabIndex >= 0);
              if (
                document.activeElement ===
                (event.shiftKey ? controls[0] : controls.at(-1))
              ) {
                tabbing.current = true;
                trigger.current?.focus();
                setOpen(false);
              }
            }
          }}
        >
          <CalendarMonthNavigation month={active} onChange={setActive} />
          <div
            className="mt-1 grid grid-cols-7 text-center"
            role="group"
            aria-label="Ngày trong tháng"
          >
            {weekdays.map((label) => (
              <span key={label} className="py-1 text-xs text-muted">
                {label}
              </span>
            ))}
            {Array.from({ length: offset }, (_, index) => (
              <span key={`empty-${index}`} />
            ))}
            {Array.from({ length: count }, (_, index) => {
              const day = index + 1;
              const date = calendarDate(year, month, day);
              const iso = calendarIso(date);
              const focused = day === active.getDate();
              return (
                <button
                  key={iso}
                  ref={focused ? dayRef : undefined}
                  type="button"
                  tabIndex={focused ? 0 : -1}
                  aria-label={formatDisplayDate(iso)}
                  aria-pressed={selected === iso}
                  onKeyDown={moveDay}
                  onClick={() => choose(date)}
                  className={cn(
                    "min-h-11 rounded-field text-sm tabular-nums hover:bg-accent",
                    selected === iso &&
                      "bg-primary font-semibold text-white hover:bg-primary",
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
