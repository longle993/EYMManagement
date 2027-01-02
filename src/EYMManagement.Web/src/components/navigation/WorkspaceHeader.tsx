import {
  Bell,
  CalendarDays,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import logo from "@/assets/eym-logo.png";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { lessonCalendar } from "@/data/mocks/dashboardFixtures";
import {
  useAccessSession,
  useAccessState,
  type AccessRequirement,
} from "@/features/access";
import { CatechistSelfQr } from "@/features/catechist-qr";
import { cn } from "@/lib/cn";
import { formatDisplayDate } from "@/lib/date-only";

export interface NavigationItem {
  label: string;
  icon: LucideIcon;
  to: string;
  requirement?: AccessRequirement;
}
export interface NavigationGroup {
  label: string;
  icon: LucideIcon;
  items: NavigationItem[];
}

const menuLink =
  "flex min-h-9 items-center gap-1.5 rounded-field px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-primary";

const tier2MenuLink =
  "flex min-h-9 items-center gap-1.5 rounded-field px-2.5 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-white/15 hover:text-primary-foreground";

function normalizeVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function userInitials(username: string | null): string {
  if (!username) return "TK";
  const parts = username.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return username.slice(0, 2).toUpperCase();
}

export function WorkspaceHeader({
  overview,
  groups,
}: {
  overview: NavigationItem;
  groups: NavigationGroup[];
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const session = useAccessSession();
  const access = useAccessState();
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [route, setRoute] = useState(pathname);
  const [menuQuery, setMenuQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const header = useRef<HTMLElement>(null);
  const groupTrigger = useRef<HTMLButtonElement | null>(null);
  const hoverGroup = useRef<string | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const id = useId();

  if (route !== pathname) {
    setRoute(pathname);
    setOpen(null);
    setMobile(false);
    setMenuQuery("");
    setSearchFocused(false);
  }

  const searchableItems = useMemo(
    () => [
      { ...overview, group: "Trang chính" },
      ...groups.flatMap((group) =>
        group.items.map((item) => ({ ...item, group: group.label })),
      ),
    ],
    [overview, groups],
  );

  const matchedItems = useMemo(() => {
    const term = normalizeVietnamese(menuQuery.trim());
    if (!term) return [];
    return searchableItems
      .filter(
        (item) =>
          normalizeVietnamese(item.label).includes(term) ||
          normalizeVietnamese(item.group).includes(term),
      )
      .slice(0, 6);
  }, [menuQuery, searchableItems]);

  const upcomingSchedules = useMemo(() => lessonCalendar.slice(0, 3), []);

  function close() {
    clearTimeout(leaveTimer.current);
    hoverGroup.current = null;
    setMobile(false);
    setOpen(null);
    setSearchFocused(false);
  }

  function toggle(target: string) {
    clearTimeout(leaveTimer.current);
    hoverGroup.current = null;
    setOpen((current) => (current === target ? null : target));
  }

  function handleSignOut() {
    close();
    void session.signOut();
    void navigate("/login", { replace: true });
  }

  function handleSelectSearchItem(to: string) {
    setMenuQuery("");
    setSearchFocused(false);
    close();
    void navigate(to);
  }

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (
        !(event.target instanceof Node) ||
        header.current?.contains(event.target)
      )
        return;
      clearTimeout(leaveTimer.current);
      hoverGroup.current = null;
      setOpen(null);
      setMobile(false);
      setSearchFocused(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      clearTimeout(leaveTimer.current);
    };
  }, []);

  const showSearchResults = searchFocused && menuQuery.trim().length > 0;

  return (
    <header
      ref={header}
      className="sticky top-0 z-40 border-b border-border bg-surface shadow-[0_2px_10px_rgb(31_41_55/4%)]"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          const previous = groupTrigger.current;
          if (
            open &&
            previous?.getAttribute("aria-expanded") === "true" &&
            previous.parentElement?.contains(document.activeElement)
          )
            previous.focus();
          close();
        }
      }}
    >
      {/* Tier 1: Brand | Menu Search | Upcoming Schedule + Notifications + User */}
      <div className="relative mx-auto flex h-13 max-w-[1600px] items-center justify-between gap-3 px-4 lg:px-6">
        <Link
          to="/"
          onClick={close}
          aria-label="Trang chủ EYM"
          className="flex min-h-10 min-w-10 shrink-0 items-center gap-2.5 rounded-field font-semibold"
        >
          <img
            src={logo}
            alt="EYM"
            className="h-10 w-auto shrink-0 object-contain"
          />
          <span className="hidden text-sm font-bold whitespace-nowrap text-foreground sm:inline">
            Quản lý Thiếu nhi
          </span>
        </Link>

        {/* Menu Search Bar */}
        <div className="relative hidden max-w-xs flex-1 md:block lg:max-w-sm">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="Tìm chức năng menu"
            value={menuQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(event) => {
              setMenuQuery(event.target.value);
              setSearchFocused(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && matchedItems.length > 0) {
                event.preventDefault();
                handleSelectSearchItem(matchedItems[0].to);
              }
            }}
            placeholder="Tìm chức năng menu..."
            className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs text-foreground transition-colors placeholder:text-muted/80 focus:border-primary focus:bg-surface focus:outline-none"
          />
          {showSearchResults && (
            <div
              role="listbox"
              aria-label="Kết quả tìm chức năng"
              className="eym-popup panel absolute inset-x-0 top-[calc(100%+6px)] z-50 grid gap-0.5 p-1.5 shadow-lg"
            >
              {matchedItems.length > 0 ? (
                matchedItems.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    role="option"
                    aria-selected={item.to === pathname}
                    onClick={() => handleSelectSearchItem(item.to)}
                    className="flex min-h-9 items-center justify-between gap-2 rounded-field px-2.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-primary"
                  >
                    <span className="flex items-center gap-2">
                      <item.icon aria-hidden className="size-3.5 shrink-0" />
                      {item.label}
                    </span>
                    <span className="text-[11px] text-muted">{item.group}</span>
                  </button>
                ))
              ) : (
                <p className="px-2.5 py-2 text-xs text-muted">
                  Không tìm thấy chức năng phù hợp.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Utility cluster: Mobile Menu + Upcoming Schedule + Notifications + User */}
        <div className="flex items-center gap-1">
          <Tooltip label="Mở điều hướng" className="lg:hidden">
            <button
              type="button"
              aria-label="Mở điều hướng"
              aria-controls="workspace-navigation"
              aria-expanded={mobile}
              className="grid size-10 place-items-center rounded-field text-foreground hover:bg-accent hover:text-primary"
              onClick={() => {
                setMobile(!mobile);
                setOpen(null);
              }}
            >
              <Menu aria-hidden className="size-5" />
            </button>
          </Tooltip>

          <Tooltip label="Lịch sắp tới">
            <button
              type="button"
              aria-label="Lịch sắp tới"
              aria-expanded={open === "schedule"}
              onClick={() => toggle("schedule")}
              className={cn(
                "relative grid size-10 place-items-center rounded-field text-muted transition-colors hover:bg-accent hover:text-primary",
                open === "schedule" && "bg-accent text-primary",
              )}
            >
              <CalendarDays aria-hidden className="size-4.5" />
              {upcomingSchedules.length > 0 && (
                <span
                  aria-hidden
                  className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-widget-blue px-1 text-[9px] font-bold text-white ring-2 ring-surface"
                >
                  {upcomingSchedules.length}
                </span>
              )}
            </button>
          </Tooltip>

          <Tooltip label="Thông báo">
            <button
              type="button"
              className={cn(
                "relative grid size-10 place-items-center rounded-field text-muted transition-colors hover:bg-accent hover:text-primary",
                open === "notifications" && "bg-accent text-primary",
              )}
              aria-label="Thông báo"
              aria-expanded={open === "notifications"}
              onClick={() => toggle("notifications")}
            >
              <Bell aria-hidden className="size-4.5" />
              <span
                aria-hidden
                className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-surface"
              />
            </button>
          </Tooltip>

          <Tooltip label="Tài khoản">
            <button
              type="button"
              className={cn(
                "ml-0.5 flex min-h-10 items-center gap-2 rounded-full border border-border bg-surface py-1 pr-2.5 pl-1 text-left transition-colors hover:border-primary/30 hover:bg-accent",
                open === "account" && "border-primary/30 bg-accent",
              )}
              aria-label="Tài khoản"
              aria-expanded={open === "account"}
              onClick={() => toggle("account")}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                {access.username ? (
                  userInitials(access.username)
                ) : (
                  <UserRound aria-hidden className="size-3.5" />
                )}
              </span>
              <span className="hidden flex-col leading-tight sm:flex">
                <span className="max-w-28 truncate text-xs font-semibold text-foreground">
                  {access.username ?? "Tài khoản"}
                </span>
                <span className="text-[10px] text-muted">
                  {access.isAdministrator ? "Quản trị viên" : "Tài khoản nội bộ"}
                </span>
              </span>
            </button>
          </Tooltip>

          {(open === "notifications" ||
            open === "schedule" ||
            open === "account") && (
            <div className="eym-popup panel absolute top-[calc(100%+4px)] right-4 z-50 min-w-60 p-3.5 text-sm shadow-lg lg:right-6">
              {open === "schedule" ? (
                <div className="grid gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-muted">
                    Lịch sắp tới
                  </h3>
                  {upcomingSchedules.length > 0 ? (
                    <ul className="grid gap-1.5">
                      {upcomingSchedules.map((lesson) => (
                        <li
                          key={`${lesson.date}-${lesson.title}`}
                          className="rounded-field bg-background px-2.5 py-2 text-xs"
                        >
                          <div className="font-semibold text-primary">
                            {formatDisplayDate(lesson.date)}
                          </div>
                          <div className="mt-0.5 text-foreground">
                            {lesson.title}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted">
                      Chưa có lịch sắp tới.
                    </p>
                  )}
                </div>
              ) : open === "notifications" ? (
                <div className="grid gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-muted">
                    Thông báo
                  </h3>
                  <div className="rounded-field bg-background px-2.5 py-2 text-xs text-foreground">
                    Đã sẵn sàng cho buổi học tuần này.
                  </div>
                </div>
              ) : (
                <div className="grid gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">
                      {access.username ?? "Tài khoản"}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {access.isAdministrator
                        ? "Quản trị viên"
                        : "Tài khoản nội bộ"}
                    </p>
                  </div>
                  {access.status === "verified" && (
                    <CatechistSelfQr key={access.generation} />
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start"
                    onClick={handleSignOut}
                  >
                    <LogOut aria-hidden className="mr-2 size-3.5" />
                    Đăng xuất
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tier 2: Horizontal Grouped Navigation (preserves exact eym-nav-popup reveal) */}
      <div className="border-t border-primary/80 bg-primary text-primary-foreground">
        <nav
          aria-label="Điều hướng chính"
          id="workspace-navigation"
          className={cn(
            "mx-auto max-w-[1600px] border-b border-primary/80 bg-primary p-3 text-primary-foreground lg:flex lg:items-center lg:gap-1 lg:border-0 lg:bg-transparent lg:px-6 lg:py-1",
            !mobile && "hidden",
          )}
        >
          <NavLink
            to={overview.to}
            end
            onClick={close}
            className={({ isActive }) =>
              cn(
                tier2MenuLink,
                isActive && "bg-white/20 font-semibold text-primary-foreground ring-1 ring-white/25",
              )
            }
          >
            <overview.icon aria-hidden className="size-3.5 shrink-0" />
            {overview.label}
          </NavLink>
          {groups.map((group, index) => {
            const expanded = open === group.label;
            const panelId = `${id}-${index}`;
            return (
              <div
                key={group.label}
                className="relative"
                onPointerEnter={(event) => {
                  if (
                    event.pointerType !== "mouse" ||
                    !window.matchMedia(
                      "(min-width: 64rem) and (any-hover: hover)",
                    ).matches
                  )
                    return;
                  if (
                    open &&
                    open !== group.label &&
                    groupTrigger.current?.parentElement?.contains(
                      document.activeElement,
                    )
                  )
                    return;
                  clearTimeout(leaveTimer.current);
                  if (expanded) return;
                  hoverGroup.current = group.label;
                  groupTrigger.current =
                    event.currentTarget.querySelector("button");
                  setOpen(group.label);
                }}
                onPointerLeave={(event) => {
                  if (hoverGroup.current !== group.label) return;
                  const element = event.currentTarget;
                  leaveTimer.current = setTimeout(() => {
                    if (
                      element.contains(document.activeElement) ||
                      hoverGroup.current !== group.label
                    )
                      return;
                    hoverGroup.current = null;
                    setOpen(null);
                  }, 120);
                }}
                onBlur={(event) => {
                  if (
                    expanded &&
                    !event.currentTarget.contains(event.relatedTarget) &&
                    !event.currentTarget.matches(":hover")
                  )
                    close();
                }}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  className={cn(
                    tier2MenuLink,
                    "w-full justify-between gap-1.5",
                    group.items.some((item) => item.to === pathname) &&
                      "bg-white/20 font-semibold text-primary-foreground ring-1 ring-white/25",
                  )}
                  onClick={(event) => {
                    clearTimeout(leaveTimer.current);
                    const openedByHover = hoverGroup.current === group.label;
                    hoverGroup.current = null;
                    groupTrigger.current = event.currentTarget;
                    if (openedByHover) setOpen(group.label);
                    else toggle(group.label);
                  }}
                >
                  <span className="flex items-center gap-1.5">
                    <group.icon
                      aria-hidden
                      className="size-3.5 shrink-0 text-primary-foreground/90"
                    />
                    {group.label}
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "size-3.5 text-primary-foreground/85 transition-transform",
                      expanded && "rotate-180",
                    )}
                  />
                </button>
                <div
                  id={panelId}
                  inert={!expanded}
                  aria-hidden={!expanded || undefined}
                  data-state={expanded ? "open" : "closed"}
                  className="eym-nav-popup mt-1 rounded-card border border-border bg-surface p-1.5 text-foreground shadow-lg lg:absolute lg:top-full lg:mt-0 lg:min-w-48"
                >
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={close}
                      className={({ isActive }) =>
                        cn(
                          menuLink,
                          "whitespace-nowrap",
                          isActive && "bg-accent font-semibold text-primary",
                        )
                      }
                    >
                      <item.icon aria-hidden className="size-3.5 shrink-0" />
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
