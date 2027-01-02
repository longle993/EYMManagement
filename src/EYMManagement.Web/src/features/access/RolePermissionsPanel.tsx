import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AsyncState } from "@/components/feedback/AsyncState";
import {
  GroupedCheckMatrix,
  type CheckMatrixGroup,
  type CheckMatrixRow,
} from "@/components/forms/GroupedCheckMatrix";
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
  FUNCTION_GROUPS,
  FUNCTION_LABELS,
  FUNCTION_ORDER,
  permissionKey,
  toPermissionKey,
} from "./permissions";

function sortActions(actions: readonly string[]): string[] {
  return [...actions].sort((a, b) => {
    const idxA = ACTION_ORDER.indexOf(a);
    const idxB = ACTION_ORDER.indexOf(b);
    if (idxA === -1 && idxB === -1) return a.localeCompare(b);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });
}

function buildRow(fn: string, actions: readonly string[]): CheckMatrixRow {
  const fnLabel = FUNCTION_LABELS[fn] ?? fn;
  return {
    id: fn,
    label: fnLabel,
    items: sortActions(actions).map((action) => {
      const key = permissionKey(fn, action);
      const actionLabel = ACTION_LABELS[action] ?? action;
      return {
        key,
        label: actionLabel,
        ariaLabel: `${fnLabel} - ${actionLabel} (${key})`,
      };
    }),
  };
}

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
  const grantedSet = new Set<string>(detail.grantedPermissions.map(toPermissionKey));
  const supportedByFunction = new Map<string, string[]>();

  for (const pair of detail.supportedPermissions) {
    const list = supportedByFunction.get(pair.function) ?? [];
    if (!list.includes(pair.action)) {
      list.push(pair.action);
    }
    supportedByFunction.set(pair.function, list);
  }

  const groupedFunctions = new Set<string>();
  const matrixGroups: CheckMatrixGroup[] = [];

  for (const group of FUNCTION_GROUPS) {
    const rows: CheckMatrixRow[] = [];
    for (const fn of group.functions) {
      const actions = supportedByFunction.get(fn);
      if (!actions || actions.length === 0) continue;
      groupedFunctions.add(fn);
      rows.push(buildRow(fn, actions));
    }
    if (rows.length > 0) {
      matrixGroups.push({
        id: group.id,
        label: group.label,
        rows,
      });
    }
  }

  const ungroupedFunctions = [...supportedByFunction.keys()]
    .filter((fn) => !groupedFunctions.has(fn))
    .sort((a, b) => {
      const idxA = FUNCTION_ORDER.indexOf(a);
      const idxB = FUNCTION_ORDER.indexOf(b);
      if (idxA === -1 && idxB === -1) return a.localeCompare(b);
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

  if (ungroupedFunctions.length > 0) {
    matrixGroups.push({
      id: "other",
      label: "Khác",
      rows: ungroupedFunctions.map((fn) =>
        buildRow(fn, supportedByFunction.get(fn) ?? []),
      ),
    });
  }

  async function applyPermissions(keys: readonly string[], enable: boolean) {
    if (locked || busyKey !== null) {
      return;
    }
    const pendingKeys = keys.filter((key) =>
      enable ? !grantedSet.has(key) : grantedSet.has(key),
    );
    if (pendingKeys.length === 0) return;

    setBusyKey(pendingKeys.length === 1 ? pendingKeys[0] : "batch");
    try {
      for (const key of pendingKeys) {
        const separator = key.indexOf(":");
        if (separator === -1) continue;
        const fn = key.slice(0, separator);
        const action = key.slice(separator + 1);
        await session.withToken((token, signal) =>
          enable
            ? service.grantPermission(token, roleId, fn, action, { signal })
            : service.revokePermission(token, roleId, fn, action, { signal }),
        );
      }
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

      <GroupedCheckMatrix
        groups={matrixGroups}
        selectedKeys={grantedSet}
        disabled={locked || busyKey !== null}
        onToggleItem={(key, nextChecked) => {
          void applyPermissions([key], nextChecked);
        }}
        onToggleMany={(keys, nextChecked) => {
          void applyPermissions(keys, nextChecked);
        }}
      />
    </div>
  );
}
