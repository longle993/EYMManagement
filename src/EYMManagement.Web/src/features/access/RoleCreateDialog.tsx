import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccessSession } from "./AccessProvider";
import {
  createRoleFormSchema,
  type CreateRoleFormValues,
} from "./accessSchema";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";
import type { AccessRoleSummary } from "./accessTypes";

export function RoleCreateDialog({
  open,
  onClose,
  onCreated,
  restoreFocus,
  service = defaultAccessService,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (role: AccessRoleSummary) => void;
  restoreFocus: () => void;
  service?: AccessService;
}) {
  const session = useAccessSession();
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateRoleFormValues>({
    resolver: zodResolver(createRoleFormSchema),
    defaultValues: { name: "" },
  });

  function resetAndClose() {
    reset({ name: "" });
    setSubmitError(null);
    onClose();
  }

  async function onSubmit(values: CreateRoleFormValues) {
    if (pending) return;
    setPending(true);
    setSubmitError(null);
    try {
      const created = await session.withToken((token, signal) =>
        service.createRole(token, { name: values.name }, { signal }),
      );
      reset({ name: "" });
      onCreated(created);
    } catch (error) {
      if (error instanceof AccessServiceError) {
        setSubmitError(
          error.kind === "duplicate"
            ? "Tên vai trò đã tồn tại. Vui lòng chọn tên khác."
            : error.message,
        );
      } else {
        setSubmitError("Không thể tạo vai trò. Vui lòng thử lại.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      id="create-role-form"
      open={open}
      title="Thêm vai trò"
      description="Vai trò mới khởi tạo chưa có quyền hạn nào."
      close={resetAndClose}
      restoreFocus={restoreFocus}
      pending={pending}
      onSubmit={(event) => {
        void handleSubmit(onSubmit)(event);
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
          <Button type="submit" disabled={pending}>
            {pending ? "Đang tạo..." : "Tạo vai trò"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <FormField
          id="create-role-name"
          label="Tên vai trò"
          error={errors.name?.message}
        >
          <Input
            id="create-role-name"
            autoComplete="off"
            aria-invalid={Boolean(errors.name) || undefined}
            disabled={pending}
            {...register("name")}
          />
        </FormField>

        {submitError && (
          <p
            role="alert"
            className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {submitError}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
