// @vitest-environment jsdom
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LoginPage } from "@/features/access/LoginPage";
import {
  AccessServiceError,
  type AccessService,
} from "@/features/access/accessService";
import { createWebAccessSession } from "@/features/access/accessSession";
import { deferred, renderWorkspace } from "../fixtures/render";

function createService(overrides: Partial<AccessService> = {}): AccessService {
  return {
    login: vi.fn().mockResolvedValue({
      tokenType: "Bearer",
      accessToken: "jwt-token",
      expiresIn: 900,
    }),
    getMe: vi.fn().mockResolvedValue({
      username: "admin.user",
      isAdministrator: true,
      permissions: [],
    }),
    listUsers: vi.fn(),
    createUser: vi.fn(),
    listRoles: vi.fn(),
    createRole: vi.fn(),
    getRoleDetail: vi.fn(),
    assignRole: vi.fn(),
    grantPermission: vi.fn(),
    revokePermission: vi.fn(),
    ...overrides,
  };
}

describe("LoginPage", () => {
  it("validates required username and password fields before submitting (AC-02)", async () => {
    const service = createService();
    const session = createWebAccessSession({ service });
    const { user } = renderWorkspace(<LoginPage />, { session, path: "/login" });

    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    expect(service.login).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Tên đăng nhập")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Mật khẩu")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("shows generic Vietnamese rejection for invalid credentials and clears password after submit (AC-02, AC-03)", async () => {
    const service = createService({
      login: vi
        .fn()
        .mockRejectedValue(new AccessServiceError("invalid_credentials", 401)),
    });
    const session = createWebAccessSession({ service });
    const { user } = renderWorkspace(<LoginPage />, { session, path: "/login" });

    const usernameInput = screen.getByLabelText("Tên đăng nhập");
    const passwordInput = screen.getByLabelText("Mật khẩu");

    await user.type(usernameInput, "unknown.user");
    await user.type(passwordInput, "WrongSecretPassword2026!");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).not.toContain("WrongSecretPassword2026!");
    expect(alert.textContent).not.toContain("unknown.user");
    expect(alert.textContent).toMatch(/không đúng|không hợp lệ/i);
    expect(passwordInput).toHaveValue("");
  });

  it("shows retryable service message on temporary failure without opening protected content (AC-02, AC-09)", async () => {
    const service = createService({
      login: vi
        .fn()
        .mockRejectedValueOnce(new AccessServiceError("unavailable", 503))
        .mockResolvedValueOnce({
          tokenType: "Bearer",
          accessToken: "jwt-retry-ok",
          expiresIn: 900,
        }),
    });
    const session = createWebAccessSession({ service });
    const { user } = renderWorkspace(<LoginPage />, { session, path: "/login" });

    await user.type(screen.getByLabelText("Tên đăng nhập"), "admin.user");
    await user.type(screen.getByLabelText("Mật khẩu"), "ValidPassword2026!");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/tạm thời|thử lại|kết nối/i);
    expect(session.state().status).toBe("signed_out");

    await user.type(screen.getByLabelText("Mật khẩu"), "ValidPassword2026!");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(session.state().status).toBe("verified");
    });
  });

  it("suppresses duplicate submissions while login is in flight and clears password on unmount (AC-02)", async () => {
    const pending = deferred<{
      tokenType: "Bearer";
      accessToken: string;
      expiresIn: number;
    }>();
    const login = vi.fn().mockImplementation(() => pending.promise);
    const service = createService({ login });
    const session = createWebAccessSession({ service });
    const { user, unmount } = renderWorkspace(<LoginPage />, {
      session,
      path: "/login",
    });

    await user.type(screen.getByLabelText("Tên đăng nhập"), "admin.user");
    const passwordInput = screen.getByLabelText("Mật khẩu") as HTMLInputElement;
    await user.type(passwordInput, "InFlightSecretPassword2026!");

    const submit = screen.getByRole("button", { name: "Đăng nhập" });
    await user.click(submit);
    await user.click(submit);

    expect(login).toHaveBeenCalledTimes(1);
    expect(submit).toBeDisabled();

    unmount();
    expect(passwordInput.value).toBe("");
    pending.resolve({
      tokenType: "Bearer",
      accessToken: "late-token",
      expiresIn: 900,
    });
  });
});
