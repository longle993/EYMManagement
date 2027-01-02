import { Plus, X, Zap, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export interface QuickShortcutItem {
  label: string;
  to: string;
  icon: LucideIcon;
  tone: string;
}

export function QuickShortcutsBar({
  items,
  storageKey,
  defaultHiddenPaths = [],
  title = "Lối tắt",
}: {
  items: readonly QuickShortcutItem[];
  storageKey: string;
  defaultHiddenPaths?: readonly string[];
  title?: string;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const defaultHiddenSet = useMemo(
    () => new Set(defaultHiddenPaths),
    [defaultHiddenPaths],
  );
  const [hiddenPaths, setHiddenPaths] = useState<ReadonlySet<string>>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (
          Array.isArray(parsed) &&
          parsed.every((item): item is string => typeof item === "string")
        ) {
          return new Set(parsed);
        }
      }
    } catch {
      // Ignore storage read errors.
    }
    return new Set(defaultHiddenPaths);
  });

  if (items.length === 0) return null;

  function persist(next: ReadonlySet<string>) {
    setHiddenPaths(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      // Ignore storage write errors.
    }
  }

  function removeShortcut(to: string) {
    persist(new Set([...hiddenPaths, to]));
  }

  function addShortcut(to: string) {
    persist(new Set([...hiddenPaths].filter((item) => item !== to)));
  }

  function resetShortcuts() {
    persist(new Set(defaultHiddenSet));
  }

  const visibleItems = items.filter((item) => !hiddenPaths.has(item.to));

  return (
    <>
      <section
        aria-label="Lối tắt nhanh"
        className="eym-bento-card flex shrink-0 flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
      >
        <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Zap aria-hidden className="size-3.5 text-primary" />
          {title}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-current/15 py-1 pr-3 pl-1.5 text-xs font-semibold transition-all hover:border-current/35 hover:brightness-95 ${item.tone}`}
            >
              <span className="grid size-5 place-items-center rounded-full bg-white/75">
                <item.icon aria-hidden className="size-3" />
              </span>
              {item.label}
            </Link>
          ))}
          {visibleItems.length === 0 && (
            <span className="text-xs text-muted">Chưa chọn lối tắt nào</span>
          )}
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-border bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:bg-accent hover:text-primary"
          >
            <Plus aria-hidden className="size-3.5" />
            Quản lý lối tắt
          </button>
        </div>
      </section>

      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent width="sm">
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <Dialog.Title className="text-base font-semibold text-foreground">
                Quản lý lối tắt
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-muted">
                Thêm hoặc gỡ các lối tắt hiển thị nhanh trên trang Tổng quan.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Đóng"
                className="grid size-8 shrink-0 place-items-center rounded-field text-muted transition-colors hover:bg-accent hover:text-foreground"
              >
                <X aria-hidden className="size-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="space-y-2 overflow-y-auto px-5 py-3">
            {items.map((item) => {
              const active = !hiddenPaths.has(item.to);
              return (
                <div
                  key={item.to}
                  className={`flex items-center justify-between gap-3 rounded-xl border border-current/15 px-3 py-2 ${item.tone}`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/80">
                      <item.icon aria-hidden className="size-3.5" />
                    </span>
                    <span className="truncate text-sm font-semibold">
                      {item.label}
                    </span>
                  </div>
                  {active ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-surface text-foreground hover:bg-surface/90"
                      onClick={() => removeShortcut(item.to)}
                    >
                      <X aria-hidden className="size-3.5 text-danger" />
                      Gỡ
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-surface text-foreground hover:bg-surface/90"
                      onClick={() => addShortcut(item.to)}
                    >
                      <Plus
                        aria-hidden
                        className="size-3.5 text-widget-blue"
                      />
                      Thêm
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3">
            <Button variant="ghost" size="sm" onClick={resetShortcuts}>
              Khôi phục mặc định
            </Button>
            <Dialog.Close asChild>
              <Button size="sm">Đóng</Button>
            </Dialog.Close>
          </div>
        </DialogContent>
      </Dialog.Root>
    </>
  );
}
