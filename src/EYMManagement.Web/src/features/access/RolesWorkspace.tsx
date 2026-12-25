import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useAccessSession, useAccessState } from "./AccessProvider";
import { RoleCreateDialog } from "./RoleCreateDialog";
import { RolePermissionsPanel } from "./RolePermissionsPanel";
import { defaultAccessService, type AccessService } from "./accessService";

export function RolesWorkspace({
  service = defaultAccessService,
}: {
  service?: AccessService;
}) {
  const session = useAccessSession();
  const state = useAccessState();
  const queryClient = useQueryClient();

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const rolesQuery = useQuery({
    queryKey: ["access", "roles", state.generation],
    queryFn: () =>
      session.withToken((token, signal) =>
        service.listRoles(token, { page: 1, pageSize: 100 }, { signal }),
      ),
  });

  const roles = rolesQuery.data?.items ?? [];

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
          <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside
              aria-label="Danh sách vai trò"
              className="flex flex-col gap-1 overflow-auto rounded-field border border-border p-2"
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

            <div className="flex min-h-0 flex-col">
              {selectedRoleId ? (
                <RolePermissionsPanel
                  roleId={selectedRoleId}
                  service={service}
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
    </div>
  );
}
