import { Bell, ChevronDown, Menu, UserRound } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import logo from "@/assets/eym-logo.png";
import { cn } from "@/lib/cn";
import { Tooltip } from "@/components/ui/tooltip";

export interface NavigationItem {
  label: string;
  to: string;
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
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  function close() {
    setMobile(false);
    setOpen(null);
  }
  const toggle = (id: string) =>
    setOpen((current) => (current === id ? null : id));

  return (
    <header
      className="sticky top-0 z-40 border-b border-border bg-surface"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <div className="relative mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 lg:px-6">
        <Link
          to="/"
          onClick={close}
          aria-label="EYM về tổng quan"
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
            "absolute inset-x-0 top-full border-b border-border bg-surface p-4 lg:static lg:flex lg:items-center lg:gap-1 lg:border-0 lg:p-0",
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
          {groups.map((group) => (
            <div key={group.label} className="relative">
              <button
                type="button"
                aria-expanded={open === group.label}
                className={cn(
                  menuLink,
                  "w-full justify-between gap-2",
                  group.items.some((item) => item.to === pathname) &&
                    "bg-accent text-primary",
                )}
                onClick={() => toggle(group.label)}
              >
                {group.label}
                <ChevronDown aria-hidden className="size-4" />
              </button>
              {open === group.label && (
                <div className="px-3 lg:absolute lg:top-full lg:mt-1 lg:min-w-44 lg:rounded-card lg:border lg:border-border lg:bg-surface lg:p-1.5 lg:shadow-lg">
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
              )}
            </div>
          ))}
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
                <>
                  <h3>Người dùng mẫu</h3>
                  <p className="mt-1 text-muted">Giáo lý viên</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
