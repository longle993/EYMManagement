import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";
import logo from "@/assets/eym-logo.png";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccessSession, useAccessState } from "./AccessProvider";
import { loginFormSchema, type LoginFormValues } from "./accessSchema";
import { sanitizeReturnTo } from "./permissions";

export function LoginPage() {
  const session = useAccessSession();
  const state = useAccessState();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { username: "", password: "" },
  });

  useEffect(() => {
    const formEl = formRef.current;
    return () => {
      const inputEl =
        formEl?.querySelector<HTMLInputElement>("#login-password");
      if (inputEl) {
        inputEl.value = "";
      }
      setValue("password", "");
    };
  }, [setValue]);

  useEffect(() => {
    if (state.status === "verified") {
      const hasPriorInAppEntry =
        typeof window.history.state?.idx === "number" &&
        window.history.state.idx > 0;
      void navigate(returnTo, { replace: hasPriorInAppEntry });
    }
  }, [navigate, returnTo, state.status]);

  const busy = state.status === "signing_in" || state.status === "verifying";

  async function onSubmit(values: LoginFormValues) {
    if (submittingRef.current || busy) {
      return;
    }
    submittingRef.current = true;
    setFormError(null);
    const credentials = {
      username: values.username.trim(),
      password: values.password,
    };
    setValue("password", "");
    const inputEl =
      formRef.current?.querySelector<HTMLInputElement>("#login-password");
    if (inputEl) {
      inputEl.value = "";
    }

    try {
      const result = await session.signIn(credentials);
      if (result.ok) {
        const hasPriorInAppEntry =
          typeof window.history.state?.idx === "number" &&
          window.history.state.idx > 0;
        void navigate(returnTo, { replace: hasPriorInAppEntry });
      } else if (result.kind !== "cancelled") {
        setFormError(result.message);
      }
    } finally {
      submittingRef.current = false;
    }
  }

  if (state.status === "logout_pending") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8">
        <section className="panel w-full max-w-md p-6 text-center sm:p-8">
          <img
            src={logo}
            alt="EYM"
            width="54"
            height="49"
            className="mx-auto mb-3"
          />
          <h1 className="text-xl font-bold">Đang hoàn tất đăng xuất</h1>
          <p role="alert" className="mt-2 text-sm text-muted">
            {state.errorMessage ??
              "Chưa thể xác nhận kết thúc phiên trên máy chủ. Vui lòng thử lại để hoàn tất đăng xuất."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              onClick={() => {
                void session.retryLogout();
              }}
            >
              Thử lại đăng xuất
            </Button>
          </div>
        </section>
      </main>
    );
  }

  if (state.status === "coordination_unavailable") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8">
        <section className="panel w-full max-w-md p-6 text-center sm:p-8">
          <img
            src={logo}
            alt="EYM"
            width="54"
            height="49"
            className="mx-auto mb-3"
          />
          <h1 className="text-xl font-bold">
            Dịch vụ phiên tạm thời không khả dụng
          </h1>
          <p role="alert" className="mt-2 text-sm text-muted">
            {state.errorMessage ??
              "Trình duyệt không hỗ trợ cơ chế khóa phiên an toàn. Vui lòng thử lại."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              onClick={() => {
                void session.retryAccess();
              }}
            >
              Thử lại
            </Button>
          </div>
        </section>
      </main>
    );
  }

  if (state.status === "access_unavailable") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8">
        <section className="panel w-full max-w-md p-6 text-center sm:p-8">
          <img
            src={logo}
            alt="EYM"
            width="54"
            height="49"
            className="mx-auto mb-3"
          />
          <h1 className="text-xl font-bold">
            Không thể xác minh quyền truy cập
          </h1>
          <p role="alert" className="mt-2 text-sm text-muted">
            {state.errorMessage ??
              "Dịch vụ tạm thời không khả dụng. Vui lòng thử lại hoặc đăng xuất."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              onClick={() => {
                void session.retryAccess();
              }}
            >
              Thử lại
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void session.signOut();
              }}
            >
              Đăng xuất
            </Button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8">
      <section className="panel w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 text-center">
          <img
            src={logo}
            alt="EYM"
            width="54"
            height="49"
            className="mx-auto mb-3"
          />
          <h1 className="text-2xl font-bold">Đăng nhập</h1>
          <p className="mt-1 text-sm text-muted">Quản lý Thiếu nhi Thánh Thể</p>
        </div>

        <form
          ref={formRef}
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event);
          }}
        >
          <FormField
            id="login-username"
            label="Tên đăng nhập"
            error={errors.username?.message}
          >
            <Input
              id="login-username"
              autoComplete="username"
              aria-invalid={Boolean(errors.username) || undefined}
              disabled={busy}
              {...register("username")}
            />
          </FormField>

          <FormField
            id="login-password"
            label="Mật khẩu"
            error={errors.password?.message}
          >
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password) || undefined}
              disabled={busy}
              {...register("password")}
            />
          </FormField>

          {formError && (
            <p
              role="alert"
              className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {formError}
            </p>
          )}

          <Button type="submit" disabled={busy} className="mt-1 w-full">
            {busy ? "Đang đăng nhập..." : "Đăng nhập"}
          </Button>
        </form>
      </section>
    </main>
  );
}
