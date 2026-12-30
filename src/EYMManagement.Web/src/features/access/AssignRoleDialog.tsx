import { useState } from "react";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { usePagedOptions } from "@/hooks/usePagedOptions";
import { useAccessSession, useAccessState } from "./AccessProvider";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type { AccessRoleSummary, AccessUserSummary } from "./accessTypes";

const ROLE_PICKER_PAGE_SIZE = 25;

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
  const [selectedRole, setSelectedRole] = useState<AccessRoleSummary | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedSearch = searchQuery.trim();
  const roles = usePagedOptions<
    AccessRoleSummary,
    { value: string; label: string }
  >({
    queryKey: [
      "access",
      "roles",
      "picker",
      state.generation,
      state.accessRevision,
      trimmedSearch,
    ],
    enabled: Boolean(user),
    pageSize: ROLE_PICKER_PAGE_SIZE,
    fetchPage: (page, pageSize, signal) =>
      session.withToken((token, sessionSignal) =>
        service.listRoles(
          token,
          { page, pageSize, ...(trimmedSearch ? { q: trimmedSearch } : {}) },
          { signal: signal ?? sessionSignal },
        ),
      ),
    toOption: (role) => ({ value: role.id, label: role.name }),
  });

  function resetAndClose() {
    setSelectedRole(null);
    setSearchQuery("");
    setError(null);
    onClose();
  }

  async function handleConfirm() {
    if (!user || !selectedRole || pending) {
      if (!selectedRole) setError("Vui lòng chọn vai trò cần gán.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await session.withToken((token, signal) =>
        service.assignRole(token, user.id, selectedRole.id, { signal }),
      );
      const roleName = selectedRole.name;
      setSelectedRole(null);
      setSearchQuery("");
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
          <Button type="submit" disabled={pending || !selectedRole}>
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
            aria-label={selectedRole?.name}
            options={roles.options}
            selectedOption={
              selectedRole
                ? { value: selectedRole.id, label: selectedRole.name }
                : undefined
            }
            value={selectedRole?.id ?? null}
            onValueChange={(value) => {
              const found = roles.items.find((role) => role.id === value);
              if (found) {
                setSelectedRole(found);
              }
              setError(null);
            }}
            placeholder={
              roles.isPending && !searchQuery
                ? "Đang tải vai trò..."
                : "Chọn vai trò"
            }
            disabled={pending || (roles.isPending && !searchQuery && roles.options.length === 0)}
            searchable
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            onLoadMore={
              roles.hasNextPage ? () => void roles.fetchNextPage() : undefined
            }
            loadingMore={roles.isFetchingNextPage}
          />
        </FormField>

        {selectedRole && (
          <p className="rounded-field border border-border bg-accent/40 px-3 py-2 text-sm">
            Xác nhận gán vai trò <strong>{selectedRole.name}</strong> cho tài
            khoản <strong>{user.username}</strong>.
          </p>
        )}

        {(error || roles.isError) && (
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
