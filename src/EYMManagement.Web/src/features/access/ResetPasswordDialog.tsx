import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccessSession, useAccessState } from "./AccessProvider";
import { resetPasswordFormSchema, sameAccessName } from "./accessSchema";
import { AccessServiceError, type AccessService } from "./accessService";
import type { AccessUserSummary } from "./accessTypes";

export function ResetPasswordDialog({
  user,
  service,
  onClose,
  onReset,
  restoreFocus,
}: {
  user: AccessUserSummary;
  service: AccessService;
  onClose: () => void;
  onReset: () => void;
  restoreFocus: () => void;
}) {
  const session = useAccessSession();
  const access = useAccessState();
  const secure = globalThis.location?.protocol === "https:";
  const self = sameAccessName(access.username, user.username);
  const [confirmation, setConfirmation] = useState<"reset" | "discard" | null>(null);
  const [pending, setPending] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [error, setError] = useState<string>();
  const requestPending = useRef(false);
  const {
    register,
    handleSubmit,
    getValues,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  function clearAndClose() {
    reset();
    onClose();
  }

  function requestClose() {
    if (requestPending.current) return;
    if (isDirty) setConfirmation("discard");
    else clearAndClose();
  }

  async function confirmReset() {
    if (requestPending.current || !secure || unconfirmed || !service.resetPassword) return;
    const generation = access.generation;
    const parsed = resetPasswordFormSchema.safeParse(getValues());
    if (!parsed.success) {
      setConfirmation(null);
      return;
    }
    requestPending.current = true;
    setPending(true);
    setError(undefined);
    try {
      await session.withToken((token, signal) => {
        const live = session.state();
        if (live.generation !== generation || !live.isAdministrator) {
          throw new AccessServiceError("cancelled");
        }
        return service.resetPassword!(token, user.id, parsed.data.password, { signal });
      });
      reset();
      if (session.state().generation !== generation) return;
      if (self) {
        void session.signOut(generation);
      } else {
        onReset();
      }
    } catch (failure) {
      if (session.state().generation !== generation) return;
      const kind = failure instanceof AccessServiceError ? failure.kind : "unavailable";
      if (kind === "unavailable" || kind === "cancelled") {
        reset();
        setUnconfirmed(true);
      }
      setError(
        kind === "unauthenticated"
          ? "Không thể đặt lại mật khẩu. Vui lòng kiểm tra phiên đăng nhập."
          : "Chưa thể xác nhận việc đặt lại mật khẩu. Vui lòng kiểm tra lại tài khoản.",
      );
      setConfirmation(null);
    } finally {
      requestPending.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <FormDialog
        id="reset-password-form"
        title="Đặt lại mật khẩu"
        description={`Đặt mật khẩu mới cho tài khoản ${user.username}. Chuyển mật khẩu riêng cho người dùng bên ngoài ứng dụng.`}
        close={requestClose}
        restoreFocus={restoreFocus}
        pending={pending}
        onSubmit={handleSubmit(() => {
          if (secure && !unconfirmed) setConfirmation("reset");
        })}
        footer={
          <>
            <Button type="button" variant="outline" onClick={requestClose} disabled={pending}>Hủy</Button>
            <Button id="reset-password-submit" type="submit" disabled={!secure || pending || unconfirmed}>
              Tiếp tục
            </Button>
          </>
        }
      >
        <FormField id="reset-password-new" label="Mật khẩu mới" error={errors.password?.message}>
          <Input
            id="reset-password-new"
            type="password"
            autoComplete="new-password"
            disabled={pending}
            {...register("password")}
          />
        </FormField>
        <FormField id="reset-password-confirm" label="Xác nhận mật khẩu" error={errors.confirmPassword?.message}>
          <Input
            id="reset-password-confirm"
            type="password"
            autoComplete="new-password"
            disabled={pending}
            {...register("confirmPassword")}
          />
        </FormField>
        {(!secure || error) && (
          <p role="alert" className="rounded-field bg-danger-surface p-3 text-sm text-danger">
            {!secure ? "Cần kết nối HTTPS để đặt lại mật khẩu." : error}
          </p>
        )}
      </FormDialog>
      {confirmation && (
        <ConfirmationDialog
          title={confirmation === "reset" ? "Đặt lại mật khẩu" : "Hủy thay đổi?"}
          text={
            confirmation === "reset"
              ? `Đặt lại mật khẩu của ${user.username} sẽ kết thúc các phiên đăng nhập hiện tại.${self ? " Bạn sẽ cần đăng nhập lại." : ""}`
              : "Các thay đổi trong biểu mẫu sẽ bị xóa."
          }
          safeLabel="Quay lại"
          actionLabel={confirmation === "reset" ? "Đặt lại mật khẩu" : "Hủy thay đổi"}
          destructive
          pending={pending}
          onConfirm={confirmation === "reset" ? () => { void confirmReset(); } : clearAndClose}
          onCancel={() => setConfirmation(null)}
          restoreFocus={() => document.getElementById("reset-password-submit")?.focus()}
        />
      )}
    </>
  );
}
