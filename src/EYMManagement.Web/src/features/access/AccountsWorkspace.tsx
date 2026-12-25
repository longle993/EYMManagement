import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AccountCreateDialog } from "./AccountCreateDialog";
import { useAccessSession, useAccessState } from "./AccessProvider";
import { AssignRoleDialog } from "./AssignRoleDialog";
import { defaultAccessService, type AccessService } from "./accessService";
import type { AccessUserSummary } from "./accessTypes";

const PAGE_SIZE = 25;

export function AccountsWorkspace({
  service = defaultAccessService,
}: {
  service?: AccessService;
}) {
  const session = useAccessSession();
  const state = useAccessState();
  const queryClient = useQueryClient();

  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState<AccessUserSummary | null>(
    null,
  );

  const usersQuery = useQuery({
    queryKey: ["access", "users", state.generation, searchText.trim(), page],
    queryFn: () =>
      session.withToken((token, signal) =>
        service.listUsers(
          token,
          { q: searchText.trim() || undefined, page, pageSize: PAGE_SIZE },
          { signal },
        ),
      ),
  });

  const items = usersQuery.data?.items ?? [];
  const totalCount = usersQuery.data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  async function refreshUsers() {
    await queryClient.invalidateQueries({ queryKey: ["access", "users"] });
  }

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb items={[{ label: "Quản trị" }, { label: "Tài khoản" }]} />

      <section className="panel flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">Tài khoản</h1>
            <p className="text-xs text-muted sm:text-sm">
              Quản lý tài khoản nội bộ và phân quyền vai trò từ hệ thống.
            </p>
          </div>

          <Button
            id="create-account-trigger"
            type="button"
            onClick={() => setCreateOpen(true)}
          >
            <Plus aria-hidden className="mr-1.5 size-4" />
            Thêm tài khoản
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <Input
              type="search"
              role="searchbox"
              aria-label="Tìm kiếm tài khoản"
              placeholder="Tìm kiếm tài khoản..."
              className="pl-9"
              value={searchText}
              onChange={(event) => {
                setSearchText(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex items-center gap-2 text-sm text-muted">
            <span>
              Trang {page}/{totalPages} ({totalCount} tài khoản)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || usersQuery.isFetching}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Trang trước
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || usersQuery.isFetching}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              Trang sau
            </Button>
          </div>
        </div>

        {usersQuery.isPending ? (
          <AsyncState state="loading" />
        ) : usersQuery.isError ? (
          <AsyncState
            state="error"
            retry={() => {
              void usersQuery.refetch();
            }}
          />
        ) : items.length === 0 ? (
          <AsyncState state="empty" />
        ) : (
          <div className="min-h-0 flex-1 overflow-auto rounded-field border border-border">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-border bg-surface">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Tên đăng nhập
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Vai trò hiện tại
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right font-semibold"
                  >
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((account) => (
                  <tr
                    key={account.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-4 py-3 font-medium">
                      {account.username}
                    </td>
                    <td className="px-4 py-3">
                      {account.roles.length === 0 ? (
                        <span className="text-muted">Chưa gán vai trò</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {account.roles.map((role) => (
                            <span
                              key={role.id}
                              className="inline-flex items-center rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-primary"
                            >
                              {role.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setAssignTarget(account)}
                      >
                        <UserPlus aria-hidden className="mr-1.5 size-4" />
                        Gán vai trò
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AccountCreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        restoreFocus={() =>
          document.getElementById("create-account-trigger")?.focus()
        }
        service={service}
        onCreated={() => {
          setCreateOpen(false);
          toast.success("Tạo tài khoản thành công.");
          void refreshUsers();
        }}
      />

      <AssignRoleDialog
        user={assignTarget}
        onClose={() => setAssignTarget(null)}
        restoreFocus={() =>
          document.getElementById("create-account-trigger")?.focus()
        }
        service={service}
        onAssigned={(username, roleName) => {
          setAssignTarget(null);
          toast.success(`Đã gán vai trò ${roleName} cho ${username}.`);
          void refreshUsers();
          void session.refreshAccess();
        }}
      />
    </div>
  );
}
