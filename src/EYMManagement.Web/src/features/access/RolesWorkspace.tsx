import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import {
  TablePagination,
  standardPageSizes,
  type StandardPageSize,
} from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useAccessSession, useAccessState } from "./AccessProvider";
import { RoleCreateDialog } from "./RoleCreateDialog";
import { RolePermissionsPanel } from "./RolePermissionsPanel";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type { AccessRoleSummary } from "./accessTypes";

const DEFAULT_PAGE_SIZE: StandardPageSize = 25;

function parsePage(raw: string | null): number {
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : 1;
}

function parsePageSize(raw: string | null): StandardPageSize {
  const num = Number(raw);
  return (standardPageSizes as readonly number[]).includes(num)
    ? (num as StandardPageSize)
    : DEFAULT_PAGE_SIZE;
}

export function RolesWorkspace({
  service = defaultAccessService,
}: {
  service?: AccessService;
}) {
  const session = useAccessSession();
  const state = useAccessState();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parsePage(searchParams.get("page"));
  const pageSize = parsePageSize(searchParams.get("pageSize"));

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [retireTarget, setRetireTarget] = useState<AccessRoleSummary | null>(
    null,
  );
  const [retirePending, setRetirePending] = useState(false);
  const [retireError, setRetireError] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: [
      "access",
      "roles",
      state.generation,
      page,
      pageSize,
    ],
    queryFn: () =>
      session.withToken((token, signal) =>
        service.listRoles(token, { page, pageSize }, { signal }),
      ),
    retry: false,
  });

  const roles = rolesQuery.data?.items ?? [];
  const totalCount = rolesQuery.data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  useEffect(() => {
    if (rolesQuery.data && page > totalPages && totalCount > 0) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("page", String(totalPages));
          return next;
        },
        { replace: true },
      );
    }
  }, [rolesQuery.data, page, totalPages, totalCount, setSearchParams]);

  const selectedRole =
    roles.find((role) => role.id === selectedRoleId) ?? null;

  function updatePaging(nextPage: number, nextPageSize: StandardPageSize = pageSize) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextPage <= 1) next.delete("page");
      else next.set("page", String(nextPage));
      if (nextPageSize === DEFAULT_PAGE_SIZE) next.delete("pageSize");
      else next.set("pageSize", String(nextPageSize));
      return next;
    });
  }

  async function confirmRetireRole() {
    if (!retireTarget || !service.retireRole || retirePending) return;
    const capturedGeneration = session.state().generation;
    setRetirePending(true);
    setRetireError(null);
    try {
      await session.withToken((token, signal) =>
        service.retireRole!(token, retireTarget.id, { signal }),
      );
      if (session.state().generation !== capturedGeneration) return;
      const retiredName = retireTarget.name;
      setRetireTarget(null);
      setSelectedRoleId(null);
      await queryClient.invalidateQueries({ queryKey: ["access", "roles"] });
      await queryClient.invalidateQueries({ queryKey: ["access", "users"] });
      await session.reverifyAfterAccessWrite?.(capturedGeneration);
      toast.success(`Đã ngừng sử dụng vai trò ${retiredName}.`);
    } catch (error) {
      if (session.state().generation !== capturedGeneration) return;
      const message =
        error instanceof AccessServiceError
          ? error.message
          : "Không thể ngừng sử dụng vai trò. Vui lòng thử lại.";
      setRetireTarget(null);
      setRetireError(null);
      toast.error(message);
    } finally {
      setRetirePending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[{ label: "Quản trị" }, { label: "Vai trò và phân quyền" }]}
      />

      <section className="panel flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">
              Vai trò và phân quyền
            </h1>
            <p className="text-xs text-muted sm:text-sm">
              Chọn vai trò để xem và cập nhật quyền hạn được hệ thống hỗ trợ.
            </p>
          </div>

          <Button
            id="create-role-trigger"
            type="button"
            onClick={() => setCreateOpen(true)}
          >
            <Plus aria-hidden className="mr-1.5 size-4" />
            Thêm vai trò
          </Button>
        </div>

        {rolesQuery.isPending ? (
          <AsyncState state="loading" />
        ) : rolesQuery.isError ? (
          <AsyncState
            state="error"
            retry={() => {
              void rolesQuery.refetch();
            }}
          />
        ) : roles.length === 0 ? (
          <AsyncState state="empty" />
        ) : (
          <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
            <div className="flex min-h-0 flex-col gap-2">
              <aside
                aria-label="Danh sách vai trò"
                className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto rounded-field border border-border p-2"
              >
                {roles.map((role) => {
                  const selected = selectedRoleId === role.id;
                  const locked = state.unresolvedRoleIds.has(role.id);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedRoleId(role.id)}
                      className={cn(
                        "flex min-h-10 items-center justify-between rounded-field px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-accent",
                        selected && "bg-accent text-primary",
                      )}
                    >
                      <span className="truncate">{role.name}</span>
                      {locked && (
                        <Lock
                          aria-hidden
                          className="ml-2 size-3.5 shrink-0 text-amber-700"
                        />
                      )}
                    </button>
                  );
                })}
              </aside>
              {totalCount > pageSize && (
                <TablePagination
                  label="Danh sách vai trò"
                  page={page}
                  pages={totalPages}
                  pageSize={pageSize}
                  totalCount={totalCount}
                  onPageChange={(nextPage) => updatePaging(nextPage)}
                  onPageSizeChange={(nextSize) => updatePaging(1, nextSize)}
                />
              )}
            </div>

            <div className="flex min-h-0 flex-col">
              {selectedRoleId ? (
                <RolePermissionsPanel
                  roleId={selectedRoleId}
                  service={service}
                  onRequestRetire={
                    service.retireRole && selectedRole
                      ? () => {
                          setRetireError(null);
                          setRetireTarget(selectedRole);
                        }
                      : undefined
                  }
                />
              ) : (
                <div className="grid flex-1 place-items-center rounded-field border border-dashed border-border p-6 text-center text-sm text-muted">
                  Chọn một vai trò ở danh sách bên trái để xem và chỉnh sửa phân
                  quyền.
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <RoleCreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        restoreFocus={() =>
          document.getElementById("create-role-trigger")?.focus()
        }
        service={service}
        onCreated={(role) => {
          setCreateOpen(false);
          setSelectedRoleId(role.id);
          toast.success(`Đã tạo vai trò ${role.name}.`);
          void queryClient.invalidateQueries({ queryKey: ["access", "roles"] });
        }}
      />

      {retireTarget && (
        <ConfirmationDialog
          title="Ngừng sử dụng vai trò?"
          text={
            <>
              Bạn có chắc muốn ngừng sử dụng vai trò{" "}
              <strong>{retireTarget.name}</strong>? Vai trò sẽ bị gỡ khỏi danh
              sách đang hoạt động và các tài khoản liên quan sẽ được kiểm tra
              lại quyền truy cập.
            </>
          }
          safeLabel="Hủy"
          actionLabel="Ngừng sử dụng"
          destructive
          pending={retirePending}
          error={retireError ?? undefined}
          onCancel={() => {
            if (!retirePending) {
              setRetireTarget(null);
              setRetireError(null);
            }
          }}
          onConfirm={() => {
            void confirmRetireRole();
          }}
          restoreFocus={() =>
            document.getElementById("retire-role-trigger")?.focus()
          }
        />
      )}
    </div>
  );
}
