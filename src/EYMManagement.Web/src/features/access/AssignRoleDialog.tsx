import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { useAccessSession, useAccessState } from "./AccessProvider";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type { AccessUserSummary } from "./accessTypes";

export function AssignRoleDialog({
  user,
  onClose,
  onAssigned,
  restoreFocus,
  service = defaultAccessService,
}: {
  user: AccessUserSummary | null;
  onClose: () => void;
  onAssigned: (username: string, roleName: string) => void;
  restoreFocus: () => void;
  service?: AccessService;
}) {
  const session = useAccessSession();
  const state = useAccessState();
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ["access", "roles", "picker", state.generation],
    enabled: Boolean(user),
    queryFn: () =>
      session.withToken((token, signal) =>
        service.listRoles(token, { page: 1, pageSize: 100 }, { signal }),
      ),
  });

  const roleOptions = (rolesQuery.data?.items ?? []).map((role) => ({
    value: role.id,
    label: role.name,
  }));
  const selectedRole = (rolesQuery.data?.items ?? []).find(
    (role) => role.id === selectedRoleId,
  );

  function resetAndClose() {
    setSelectedRoleId(null);
    setError(null);
    onClose();
  }

  async function handleConfirm() {
    if (!user || !selectedRoleId || !selectedRole || pending) {
      if (!selectedRoleId) setError("Vui lòng chọn vai trò cần gán.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await session.withToken((token, signal) =>
        service.assignRole(token, user.id, selectedRoleId, { signal }),
      );
      const roleName = selectedRole.name;
      setSelectedRoleId(null);
      onAssigned(user.username, roleName);
    } catch (err) {
      setError(
        err instanceof AccessServiceError
          ? err.message
          : "Không thể gán vai trò. Vui lòng thử lại.",
      );
    } finally {
      setPending(false);
    }
  }

  if (!user) {
    return null;
  }

  return (
    <FormDialog
      id="assign-role-form"
      open={Boolean(user)}
      title="Gán vai trò"
      description={`Chọn vai trò cần gán cho tài khoản ${user.username}.`}
      close={resetAndClose}
      restoreFocus={restoreFocus}
      pending={pending}
      onSubmit={(event) => {
        event.preventDefault();
        void handleConfirm();
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={resetAndClose}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={pending || !selectedRoleId}>
            {pending ? "Đang gán..." : "Xác nhận"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <p className="text-sm">
          Tài khoản: <strong>{user.username}</strong>
        </p>

        <FormField id="assign-role-select" label="Vai trò">
          <SelectField
            id="assign-role-select"
            options={roleOptions}
            value={selectedRoleId}
            onValueChange={(value) => {
              setSelectedRoleId(value);
              setError(null);
            }}
            placeholder={
              rolesQuery.isPending ? "Đang tải vai trò..." : "Chọn vai trò"
            }
            disabled={pending || rolesQuery.isPending}
            searchable
          />
        </FormField>

        {selectedRole && (
          <p className="rounded-field border border-border bg-accent/40 px-3 py-2 text-sm">
            Xác nhận gán vai trò <strong>{selectedRole.name}</strong> cho tài
            khoản <strong>{user.username}</strong>.
          </p>
        )}

        {(error || rolesQuery.isError) && (
          <p
            role="alert"
            className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {error ?? "Không thể tải danh sách vai trò. Vui lòng thử lại."}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
