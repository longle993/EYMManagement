import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccessSession } from "./AccessProvider";
import {
  createAccountFormSchema,
  type CreateAccountFormValues,
} from "./accessSchema";
import {
  AccessServiceError,
  defaultAccessService,
  type AccessService,
} from "./accessService";

export function AccountCreateDialog({
  open,
  onClose,
  onCreated,
  restoreFocus,
  service = defaultAccessService,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (username: string) => void;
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
    setValue,
    formState: { errors },
  } = useForm<CreateAccountFormValues>({
    resolver: zodResolver(createAccountFormSchema),
    defaultValues: { username: "", password: "" },
  });

  useEffect(() => {
    return () => {
      const el = document.getElementById(
        "create-account-password",
      ) as HTMLInputElement | null;
      if (el) el.value = "";
      setValue("password", "");
    };
  }, [setValue]);

  function clearAndClose() {
    const el = document.getElementById(
      "create-account-password",
    ) as HTMLInputElement | null;
    if (el) el.value = "";
    reset({ username: "", password: "" });
    setSubmitError(null);
    onClose();
  }

  async function onSubmit(values: CreateAccountFormValues) {
    if (pending) return;
    setPending(true);
    setSubmitError(null);
    const payload = {
      username: values.username,
      password: values.password,
    };
    setValue("password", "");
    const el = document.getElementById(
      "create-account-password",
    ) as HTMLInputElement | null;
    if (el) el.value = "";

    try {
      const created = await session.withToken((token, signal) =>
        service.createUser(token, payload, { signal }),
      );
      reset({ username: "", password: "" });
      onCreated(created.username);
    } catch (error) {
      if (error instanceof AccessServiceError) {
        setSubmitError(
          error.kind === "duplicate"
            ? "Tên đăng nhập đã tồn tại. Vui lòng chọn tên khác."
            : error.message,
        );
      } else {
        setSubmitError("Không thể tạo tài khoản. Vui lòng thử lại.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      id="create-account-form"
      open={open}
      title="Thêm tài khoản"
      description="Tài khoản mới khởi tạo chưa có vai trò. Mật khẩu ban đầu sẽ không được hiển thị lại."
      close={clearAndClose}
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
            onClick={clearAndClose}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Đang tạo..." : "Tạo tài khoản"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <FormField
          id="create-account-username"
          label="Tên đăng nhập"
          error={errors.username?.message}
        >
          <Input
            id="create-account-username"
            autoComplete="off"
            aria-invalid={Boolean(errors.username) || undefined}
            disabled={pending}
            {...register("username")}
          />
        </FormField>

        <FormField
          id="create-account-password"
          label="Mật khẩu"
          error={errors.password?.message}
        >
          <Input
            id="create-account-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password) || undefined}
            disabled={pending}
            {...register("password")}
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
