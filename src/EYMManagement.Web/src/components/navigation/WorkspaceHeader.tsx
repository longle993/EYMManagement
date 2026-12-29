import { Bell, ChevronDown, LogOut, Menu, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import logo from "@/assets/eym-logo.png";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import {
  useAccessSession,
  useAccessState,
  type AccessRequirement,
} from "@/features/access";
import { CatechistSelfQr } from "@/features/catechist-qr";
import { cn } from "@/lib/cn";

export interface NavigationItem {
  label: string;
  to: string;
  requirement?: AccessRequirement;
}
export interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

const menuLink =
  "flex min-h-11 items-center rounded-field px-3 py-2 text-sm font-medium hover:bg-accent";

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
  }
  function close() {
    clearTimeout(leaveTimer.current);
    hoverGroup.current = null;
    setMobile(false);
    setOpen(null);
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
    }
    document.addEventListener("pointerdown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      clearTimeout(leaveTimer.current);
    };
  }, []);

  return (
    <header
      ref={header}
      className="sticky top-0 z-40 border-b border-border bg-surface"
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
      <div className="relative mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 lg:px-6">
        <Link
          to="/"
          onClick={close}
          aria-label="Trang chủ EYM"
          className="flex min-h-11 min-w-11 items-center gap-3 rounded-field font-semibold"
        >
          <img src={logo} alt="EYM" width="46" height="42" />
          <span className="hidden whitespace-nowrap md:inline">
            Quản lý Thiếu nhi
          </span>
        </Link>
        <Tooltip label="Mở điều hướng" className="ml-auto lg:hidden">
          <button
            type="button"
            aria-label="Mở điều hướng"
            aria-controls="workspace-navigation"
            aria-expanded={mobile}
            className="grid size-11 place-items-center rounded-field hover:bg-accent"
            onClick={() => {
              setMobile(!mobile);
              setOpen(null);
            }}
          >
            <Menu aria-hidden className="size-5" />
          </button>
        </Tooltip>
        <nav
          aria-label="Điều hướng chính"
          id="workspace-navigation"
          className={cn(
            "absolute inset-x-0 top-full border-b border-border bg-surface p-4 lg:static lg:mr-auto lg:flex lg:items-center lg:gap-1 lg:border-0 lg:p-0",
            !mobile && "hidden",
          )}
        >
          <NavLink
            to={overview.to}
            end
            onClick={close}
            className={({ isActive }) =>
              cn(menuLink, isActive && "bg-accent text-primary")
            }
          >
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
                    menuLink,
                    "w-full justify-between gap-2",
                    group.items.some((item) => item.to === pathname) &&
                      "bg-accent text-primary",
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
                  {group.label}
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "size-4 transition-transform",
                      expanded && "rotate-180",
                    )}
                  />
                </button>
                <div
                  id={panelId}
                  inert={!expanded}
                  aria-hidden={!expanded || undefined}
                  data-state={expanded ? "open" : "closed"}
                  className="eym-nav-popup px-3 lg:absolute lg:top-full lg:min-w-44 lg:rounded-card lg:border lg:border-border lg:bg-surface lg:p-1.5 lg:shadow-lg"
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
                          isActive && "bg-accent text-primary",
                        )
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="flex items-center gap-0.5">
          <Tooltip label="Thông báo">
            <button
              type="button"
              className="relative grid size-11 place-items-center rounded-field hover:bg-accent"
              aria-label="Thông báo"
              aria-expanded={open === "notifications"}
              onClick={() => toggle("notifications")}
            >
              <Bell aria-hidden className="size-5" />
              <span
                aria-hidden
                className="absolute right-2.5 top-2.5 size-2 rounded-full bg-primary ring-2 ring-surface"
              />
            </button>
          </Tooltip>
          <Tooltip label="Tài khoản">
            <button
              type="button"
              className="grid size-11 place-items-center rounded-field hover:bg-accent"
              aria-label="Tài khoản"
              aria-expanded={open === "account"}
              onClick={() => toggle("account")}
            >
              <span className="grid size-8 place-items-center rounded-full bg-accent text-primary">
                <UserRound aria-hidden className="size-4" />
              </span>
            </button>
          </Tooltip>
          {(open === "notifications" || open === "account") && (
            <div className="panel absolute right-4 top-[calc(100%+4px)] min-w-52 p-4 text-sm lg:right-6">
              {open === "notifications" ? (
                <>
                  <h3>Thông báo</h3>
                  <p className="mt-1 text-muted">
                    Đã sẵn sàng cho buổi học tuần này.
                  </p>
                </>
              ) : (
                <div className="grid gap-3">
                  <div>
                    <h3 className="font-semibold">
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
                    <LogOut aria-hidden className="mr-2 size-4" />
                    Đăng xuất
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
