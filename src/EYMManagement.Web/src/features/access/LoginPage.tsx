import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";
import logo from "@/assets/eym-logo.png";
import { Button } from "@/components/ui/button";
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
      <main className="login-mesh-bg flex min-h-dvh items-center justify-center px-4 py-8">
        <section className="w-full max-w-[400px] rounded-[24px] border border-white/50 bg-white/80 p-6 text-center shadow-2xl shadow-slate-900/20 backdrop-blur-xl sm:p-8">
          <img
            src={logo}
            alt="EYM"
            width="54"
            height="49"
            className="mx-auto mb-3"
          />
          <h1 className="text-xl font-bold text-slate-900">
            Đang hoàn tất đăng xuất
          </h1>
          <p role="alert" className="mt-2 text-sm text-slate-600">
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
      <main className="login-mesh-bg flex min-h-dvh items-center justify-center px-4 py-8">
        <section className="w-full max-w-[400px] rounded-[24px] border border-white/50 bg-white/80 p-6 text-center shadow-2xl shadow-slate-900/20 backdrop-blur-xl sm:p-8">
          <img
            src={logo}
            alt="EYM"
            width="54"
            height="49"
            className="mx-auto mb-3"
          />
          <h1 className="text-xl font-bold text-slate-900">
            Dịch vụ phiên tạm thời không khả dụng
          </h1>
          <p role="alert" className="mt-2 text-sm text-slate-600">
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
      <main className="login-mesh-bg flex min-h-dvh items-center justify-center px-4 py-8">
        <section className="w-full max-w-[400px] rounded-[24px] border border-white/50 bg-white/80 p-6 text-center shadow-2xl shadow-slate-900/20 backdrop-blur-xl sm:p-8">
          <img
            src={logo}
            alt="EYM"
            width="54"
            height="49"
            className="mx-auto mb-3"
          />
          <h1 className="text-xl font-bold text-slate-900">
            Không thể xác minh quyền truy cập
          </h1>
          <p role="alert" className="mt-2 text-sm text-slate-600">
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
    <main className="login-mesh-bg flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px] pt-10">
        <form
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event);
          }}
        >
          <section className="relative rounded-[26px] border border-white/55 bg-white/80 px-6 pt-16 pb-7 shadow-[0_24px_60px_rgba(68,12,20,0.28)] backdrop-blur-xl sm:px-8 sm:pt-18 sm:pb-8">
            <div className="absolute top-0 left-1/2 grid size-24 -translate-x-1/2 -translate-y-1/2 place-items-center overflow-hidden rounded-full bg-white p-1.5 shadow-[0_12px_28px_rgba(121,11,19,0.28)] ring-4 ring-white/60">
              <img
                src={logo}
                alt="EYM"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="mb-6 flex flex-col items-center text-center">
              <h1 className="text-xl font-bold tracking-tight text-[#790b13]">
                Đăng nhập
              </h1>
              <p className="mt-0.5 text-xs font-medium text-slate-600">
                Xứ Đoàn Thiên Thần Raphael · Giáo Xứ Bùi Phát
              </p>
            </div>

            <div className="grid gap-4">
              <div>
                <label htmlFor="login-username" className="sr-only">
                  Tên đăng nhập
                </label>
                <div className="flex overflow-hidden rounded-[6px] shadow-sm ring-1 ring-[#790b13]/20 focus-within:ring-2 focus-within:ring-[#790b13]">
                  <span
                    aria-hidden="true"
                    className="grid h-11 w-11 shrink-0 place-items-center bg-[#790b13] text-white"
                  >
                    <UserRound className="size-4" />
                  </span>
                  <input
                    id="login-username"
                    autoComplete="username"
                    placeholder="Tên đăng nhập"
                    aria-invalid={Boolean(errors.username) || undefined}
                    disabled={busy}
                    className="h-11 w-full bg-[#5c2530] px-3.5 text-sm text-white placeholder:text-white/75 focus:outline-none disabled:opacity-60"
                    {...register("username")}
                  />
                </div>
                {errors.username?.message && (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {errors.username.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="sr-only">
                  Mật khẩu
                </label>
                <div className="flex overflow-hidden rounded-[6px] shadow-sm ring-1 ring-[#790b13]/20 focus-within:ring-2 focus-within:ring-[#790b13]">
                  <span
                    aria-hidden="true"
                    className="grid h-11 w-11 shrink-0 place-items-center bg-[#790b13] text-white"
                  >
                    <Lock className="size-4" />
                  </span>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Mật khẩu"
                    aria-invalid={Boolean(errors.password) || undefined}
                    disabled={busy}
                    className="h-11 w-full bg-[#5c2530] px-3.5 text-sm text-white placeholder:text-white/75 focus:outline-none disabled:opacity-60"
                    {...register("password")}
                  />
                </div>
                {errors.password?.message && (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-field border border-danger/30 bg-danger-surface/95 px-3 py-2 text-xs font-medium text-danger"
                >
                  {formError}
                </p>
              )}
            </div>
          </section>

          <div className="mx-auto w-[80%]">
            <button
              type="submit"
              disabled={busy}
              className="flex h-12 w-full items-center justify-center rounded-b-[20px] border border-t-0 border-white/45 bg-[#790b13]/90 text-xs font-semibold tracking-[0.2em] text-white uppercase shadow-[0_14px_32px_rgba(121,11,19,0.34)] backdrop-blur-md transition-colors duration-150 ease-interaction hover:bg-[#5d0910] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
            >
              {busy ? "Đang đăng nhập..." : "Đăng nhập"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
