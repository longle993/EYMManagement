import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { useAccessSession, useAccessState } from "./AccessProvider";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import {
  ACTION_LABELS,
  ACTION_ORDER,
  FUNCTION_LABELS,
  FUNCTION_ORDER,
  permissionKey,
  toPermissionKey,
} from "./permissions";

export function RolePermissionsPanel({
  roleId,
  service = defaultAccessService,
  onRequestRetire,
}: {
  roleId: string;
  service?: AccessService;
  onRequestRetire?: () => void;
}) {
  const session = useAccessSession();
  const state = useAccessState();
  const queryClient = useQueryClient();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const locked = state.unresolvedRoleIds.has(roleId);

  const detailQuery = useQuery({
    queryKey: ["access", "role-detail", state.generation, roleId],
    queryFn: () =>
      session.withToken((token, signal) =>
        service.getRoleDetail(token, roleId, { signal }),
      ),
  });

  if (detailQuery.isPending) {
    return <AsyncState state="loading" />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <AsyncState
        state="error"
        retry={() => {
          void detailQuery.refetch();
        }}
      />
    );
  }

  const detail = detailQuery.data;
  const isProtectedAdminRole =
    detail.name.trim().toLowerCase() === "administrator";
  const grantedSet = new Set(detail.grantedPermissions.map(toPermissionKey));
  const supportedByFunction = new Map<string, string[]>();

  for (const pair of detail.supportedPermissions) {
    const list = supportedByFunction.get(pair.function) ?? [];
    if (!list.includes(pair.action)) {
      list.push(pair.action);
    }
    supportedByFunction.set(pair.function, list);
  }

  const orderedFunctions = [...supportedByFunction.keys()].sort((a, b) => {
    const idxA = FUNCTION_ORDER.indexOf(a);
    const idxB = FUNCTION_ORDER.indexOf(b);
    if (idxA === -1 && idxB === -1) return a.localeCompare(b);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  async function togglePermission(fn: string, action: string, enable: boolean) {
    if (locked || busyKey !== null) {
      return;
    }
    const key = permissionKey(fn, action);
    setBusyKey(key);
    try {
      await session.withToken((token, signal) =>
        enable
          ? service.grantPermission(token, roleId, fn, action, { signal })
          : service.revokePermission(token, roleId, fn, action, { signal }),
      );
      await queryClient.invalidateQueries({
        queryKey: ["access", "role-detail", state.generation, roleId],
      });
      await session.refreshAccess();
      toast.success(
        enable
          ? "Đã cập nhật cấp quyền thành công."
          : "Đã thu hồi quyền thành công.",
      );
    } catch (error) {
      const isAmbiguous =
        !(error instanceof AccessServiceError) || error.kind === "unavailable";
      if (isAmbiguous) {
        session.markRoleWriteUnresolved(roleId);
        await detailQuery.refetch();
      } else if (error.kind !== "cancelled") {
        toast.error(error.message);
        await detailQuery.refetch();
      }
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{detail.name}</h2>
          <p className="text-xs text-muted">
            Chỉ hiển thị các cặp chức năng/thao tác được hệ thống hỗ trợ.
          </p>
        </div>
        {onRequestRetire && (
          <Button
            id="retire-role-trigger"
            type="button"
            variant="outline"
            size="sm"
            disabled={locked || isProtectedAdminRole}
            onClick={onRequestRetire}
          >
            Ngừng sử dụng
          </Button>
        )}
      </div>

      {locked && (
        <div
          role="alert"
          className="rounded-field border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-200"
        >
          Kết quả cập nhật phân quyền chưa được xác nhận. Vai trò này đã được
          chuyển sang chế độ chỉ đọc trong phiên hiện tại. Các lần đọc lại chỉ
          phản ánh trạng thái quan sát được và không mở khóa chỉnh sửa.
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto rounded-field border border-border">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 border-b border-border bg-surface">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Chức năng
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Quyền thao tác
              </th>
            </tr>
          </thead>
          <tbody>
            {orderedFunctions.map((fn) => {
              const actions = [...(supportedByFunction.get(fn) ?? [])].sort(
                (a, b) => {
                  const idxA = ACTION_ORDER.indexOf(a);
                  const idxB = ACTION_ORDER.indexOf(b);
                  if (idxA === -1 && idxB === -1) return a.localeCompare(b);
                  if (idxA === -1) return 1;
                  if (idxB === -1) return -1;
                  return idxA - idxB;
                },
              );
              const fnLabel = FUNCTION_LABELS[fn] ?? fn;

              return (
                <tr key={fn} className="border-b border-border last:border-0">
                  <th
                    scope="row"
                    className="whitespace-nowrap px-4 py-3 font-medium"
                  >
                    {fnLabel}
                  </th>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-3">
                      {actions.map((action) => {
                        const key = permissionKey(fn, action);
                        const checked = grantedSet.has(key);
                        const actionLabel = ACTION_LABELS[action] ?? action;
                        const ariaLabel = `${fnLabel} - ${actionLabel} (${key})`;

                        return (
                          <label
                            key={key}
                            className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-field border border-border px-2.5 py-1 text-xs font-medium has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
                          >
                            <input
                              type="checkbox"
                              aria-label={ariaLabel}
                              checked={checked}
                              disabled={locked || busyKey !== null}
                              onChange={(event) => {
                                void togglePermission(
                                  fn,
                                  action,
                                  event.target.checked,
                                );
                              }}
                              className="size-4 accent-primary"
                            />
                            <span>{actionLabel}</span>
                          </label>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
