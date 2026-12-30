import { Check, ChevronDown, Search } from "lucide-react";
import { Popover } from "radix-ui";
import {
  useEffect,
  useRef,
  useState,
  type AriaAttributes,
  type KeyboardEvent,
  type Ref,
} from "react";
import { cn } from "@/lib/cn";
import { normalizeVietnamese } from "@/lib/vietnamese";

type SelectValue = string | number;

interface SelectFieldProps<Value extends SelectValue> extends Pick<
  AriaAttributes,
  "aria-invalid" | "aria-describedby" | "aria-label"
> {
  id: string;
  ref?: Ref<HTMLButtonElement>;
  options: readonly { value: Value; label: string }[];
  selectedOption?: { value: NoInfer<Value>; label: string };
  value: NoInfer<Value> | null;
  onValueChange: (value: Value) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  size?: "default" | "sm";
}

const normalize = normalizeVietnamese;

export function SelectField<Value extends SelectValue>({
  id,
  ref,
  options,
  selectedOption,
  value,
  onValueChange,
  onBlur,
  placeholder = "Chọn một mục",
  disabled = false,
  searchable = false,
  searchQuery,
  onSearchQueryChange,
  onLoadMore,
  loadingMore = false,
  size = "default",
  "aria-describedby": describedBy,
  ...aria
}: SelectFieldProps<Value>) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeValue, setActiveValue] = useState<Value | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const activeRow = useRef<HTMLLIElement>(null);
  const loadMore = useRef<HTMLButtonElement>(null);
  const focusHandled = useRef(false);
  const listId = `${id}-options`;
  const valueId = `${id}-selection`;
  const selected = options.find((option) => option.value === value) ??
    (selectedOption?.value === value ? selectedOption : undefined);
  const term = onSearchQueryChange ? "" : normalize(search);
  const visible = term
    ? options.filter(({ label }) => normalize(label).includes(term))
    : options;
  const activeIndex = Math.max(
    0,
    visible.findIndex((option) => option.value === (activeValue ?? value)),
  );
  const active = visible[activeIndex];
  const activeId = active ? `${listId}-${activeIndex}` : undefined;

  useEffect(() => {
    if (open) activeRow.current?.scrollIntoView?.({ block: "nearest" });
  }, [activeId, open, term]);

  function changeOpen(next: boolean) {
    setOpen(next && !disabled);
    setSearch("");
    setActiveValue(null);
  }

  function select(next: Value) {
    focusHandled.current = true;
    trigger.current?.focus();
    if (next !== value) onValueChange(next);
    changeOpen(false);
  }

  function onListKeyDown(event: KeyboardEvent) {
    if (event.key === "Tab") {
      if (!event.shiftKey && loadMore.current && event.target !== loadMore.current) {
        event.preventDefault();
        loadMore.current.focus();
        return;
      }
      if (event.shiftKey && event.target === loadMore.current) {
        event.preventDefault();
        (searchable ? searchInput : list).current?.focus();
        return;
      }
      // Resume the form's native tab order from the trigger, outside the portal.
      focusHandled.current = true;
      trigger.current?.focus();
      changeOpen(false);
      return;
    }
    if (event.target === loadMore.current) return;
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        const offset = event.key === "ArrowDown" ? 1 : -1;
        const index = Math.min(
          visible.length - 1,
          Math.max(0, activeIndex + offset),
        );
        setActiveValue(visible[index]?.value ?? null);
        break;
      }
      case "Enter":
        event.preventDefault();
        if (active) select(active.value);
        break;
      case " ":
        if (!searchable) {
          event.preventDefault();
          if (active) select(active.value);
        }
        break;
    }
  }

  return (
    <Popover.Root open={open && !disabled} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>
        <button
          {...aria}
          ref={(node) => {
            trigger.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          id={id}
          type="button"
          disabled={disabled}
          data-size={size}
          aria-haspopup="listbox"
          aria-controls={open && !disabled ? listId : undefined}
          aria-describedby={describedBy ? `${valueId} ${describedBy}` : valueId}
          onBlur={onBlur}
          className={cn(
            size === "sm"
              ? "flex h-8 min-h-8 w-full min-w-0 items-center justify-between gap-0.5 rounded-field border border-border bg-surface px-1.5 text-left text-xs disabled:opacity-55 aria-invalid:border-danger sm:gap-1 sm:px-2"
              : "field flex w-full min-w-0 items-center justify-between gap-2 text-left disabled:opacity-55 aria-invalid:border-danger",
          )}
        >
          <span
            id={valueId}
            className={cn("min-w-0 truncate", !selected && "text-muted")}
          >
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "shrink-0 text-muted transition-transform",
              size === "sm" ? "size-3.5" : "size-4",
              open && "rotate-180",
            )}
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          inert={!open || disabled}
          role="presentation"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className="eym-popup z-[70] flex max-h-[var(--radix-popover-content-available-height)] w-[max(12rem,var(--radix-popover-trigger-width))] max-w-[var(--radix-popover-content-available-width)] flex-col gap-1 rounded-field border border-border bg-surface p-1 shadow-lg"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (searchable ? searchInput : list).current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (focusHandled.current) event.preventDefault();
            focusHandled.current = false;
          }}
          onKeyDown={onListKeyDown}
        >
          {searchable && (
            <div className="relative shrink-0">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted"
              />
              <input
                ref={searchInput}
                role="combobox"
                aria-label="Tìm lựa chọn"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls={listId}
                aria-activedescendant={activeId}
                placeholder="Tìm lựa chọn"
                autoComplete="off"
                className="field w-full pl-8"
                value={searchQuery ?? search}
                onChange={(event) => {
                  const next = event.target.value;
                  if (onSearchQueryChange) onSearchQueryChange(next);
                  else setSearch(next);
                  setActiveValue(null);
                }}
              />
            </div>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label="Các lựa chọn"
            tabIndex={-1}
            aria-activedescendant={searchable ? undefined : activeId}
            className="min-h-0 overflow-y-auto overscroll-contain rounded-field outline-none"
          >
            {visible.map((option, index) => (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                ref={index === activeIndex ? activeRow : undefined}
                role="option"
                aria-selected={option.value === value}
                onClick={() => select(option.value)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-field px-2.5 py-1.5 text-sm break-words hover:bg-accent",
                  option.value === value &&
                    "bg-accent font-medium text-primary",
                  index === activeIndex &&
                    "outline outline-1 -outline-offset-1 outline-primary",
                )}
              >
                <span className="min-w-0">{option.label}</span>
                {option.value === value && (
                  <Check aria-hidden className="size-4 shrink-0" />
                )}
              </li>
            ))}
          </ul>
          {!active && (
            <p role="status" className="px-2.5 py-2 text-sm text-muted">
              Không tìm thấy lựa chọn
            </p>
          )}
          {onLoadMore && (
            <button
              ref={loadMore}
              type="button"
              aria-disabled={loadingMore}
              onClick={() => {
                if (!loadingMore) onLoadMore();
              }}
              className="shrink-0 rounded-field px-2.5 py-2 text-sm font-medium text-primary hover:bg-accent aria-disabled:opacity-55"
            >
              Xem thêm
            </button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
