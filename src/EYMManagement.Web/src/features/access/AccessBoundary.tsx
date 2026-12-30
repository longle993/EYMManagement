import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Button } from "@/components/ui/button";
import { useAccessSession, useAccessState } from "./AccessProvider";
import { meetsAccessRequirement, type AccessRequirement } from "./permissions";

export function AccessBoundary({
  requirement,
  children,
}: {
  requirement: AccessRequirement;
  children: ReactNode;
}) {
  const session = useAccessSession();
  const state = useAccessState();
  const location = useLocation();
  const [admittedKey, setAdmittedKey] = useState<string | null>(null);

  const requirementKey =
    requirement.kind === "catalog"
      ? `${requirement.kind}:${requirement.permission}`
      : requirement.kind;
  const currentKey = `${location.pathname}|${requirementKey}|${state.generation}`;

  // Refresh effective access on entry to a different protected workspace and withhold rendering until admitted.
  useEffect(() => {
    if (state.status !== "verified") {
      return;
    }
    const controller = new AbortController();
    let active = true;
    void session.admit(requirement, controller.signal).finally(() => {
      if (active) {
        setAdmittedKey(currentKey);
      }
    });
    return () => {
      active = false;
      controller.abort();
    };
    // Re-admit when entering a different pathname, requirement, or session generation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey, session, state.status]);

  if (state.status === "signed_out" || state.status === "logout_pending") {
    const returnTo = `${location.pathname}${location.search}`;
    const target =
      state.status === "signed_out" && returnTo && returnTo !== "/"
        ? `/login?returnTo=${encodeURIComponent(returnTo)}`
        : "/login";
    return <Navigate to={target} replace />;
  }

  if (state.status === "coordination_unavailable") {
    return (
      <section className="panel mx-auto max-w-xl p-8 text-center sm:mt-12">
        <h1>Dịch vụ phiên tạm thời không khả dụng</h1>
        <p className="mt-2 text-muted">
          {state.errorMessage ??
            "Trình duyệt không hỗ trợ cơ chế khóa phiên an toàn. Vui lòng thử lại."}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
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
    );
  }

  if (state.status === "access_unavailable") {
    return (
      <section className="panel mx-auto max-w-xl p-8 text-center sm:mt-12">
        <h1>Không thể xác minh quyền truy cập</h1>
        <p className="mt-2 text-muted">
          {state.errorMessage ??
            "Dịch vụ tạm thời không khả dụng. Vui lòng thử lại hoặc đăng xuất."}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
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
    );
  }

  if (
    state.status === "signing_in" ||
    state.status === "verifying" ||
    admittedKey !== currentKey
  ) {
    return (
      <AsyncState
        state="loading"
        presentation={
          state.status === "verifying" && admittedKey === null
            ? "blocking"
            : "region"
        }
      />
    );
  }

  const permitted = meetsAccessRequirement(
    requirement,
    state.isAdministrator,
    state.permissions,
  );

  if (!permitted) {
    return (
      <section className="panel mx-auto max-w-xl p-8 text-center sm:mt-12">
        <h1>Không có quyền truy cập</h1>
        <p className="mt-2 text-muted">
          Bạn không có quyền truy cập chức năng này.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex min-h-11 items-center font-medium text-primary underline"
        >
          Về tổng quan
        </Link>
      </section>
    );
  }

  return <>{children}</>;
}
