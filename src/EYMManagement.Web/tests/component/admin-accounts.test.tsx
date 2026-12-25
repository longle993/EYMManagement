// @vitest-environment jsdom
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountsWorkspace } from "@/features/access/AccountsWorkspace";
import {
  AccessServiceError,
  type AccessService,
} from "@/features/access/accessService";
import { createWebAccessSession } from "@/features/access/accessSession";
import { renderWorkspace } from "../fixtures/render";

function createAdminService(
  overrides: Partial<AccessService> = {},
): AccessService {
  return {
    login: vi.fn(),
    getMe: vi.fn().mockResolvedValue({
      username: "fixture-admin",
      isAdministrator: true,
      permissions: [],
    }),
    listUsers: vi.fn().mockResolvedValue({
      items: [
        {
          id: "u-1",
          username: "fixture-admin",
          roles: [{ id: "r-admin", name: "Administrator" }],
        },
        {
          id: "u-2",
          username: "new.member",
          roles: [],
        },
      ],
      page: 1,
      pageSize: 25,
      totalCount: 2,
    }),
    createUser: vi.fn().mockResolvedValue({
      id: "u-3",
      username: "created.user",
    }),
    listRoles: vi.fn().mockResolvedValue({
      items: [
        { id: "r-admin", name: "Administrator" },
        { id: "r-class", name: "Class Viewer" },
      ],
      page: 1,
      pageSize: 25,
      totalCount: 2,
    }),
    createRole: vi.fn(),
    getRoleDetail: vi.fn(),
    assignRole: vi.fn().mockResolvedValue(undefined),
    grantPermission: vi.fn(),
    revokePermission: vi.fn(),
    ...overrides,
  };
}

describe("AccountsWorkspace", () => {
  it("loads server-backed accounts, searches without putting q in the URL, and assigns a role with confirmation (AC-04, AC-05)", async () => {
    const service = createAdminService();
    const session = createWebAccessSession({
      service,
      initialVerified: {
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      },
    });

    const { user } = renderWorkspace(<AccountsWorkspace service={service} />, {
      session,
      path: "/admin/accounts",
    });

    expect(await screen.findByText("fixture-admin")).toBeVisible();
    expect(screen.getByText("new.member")).toBeVisible();

    const search = screen.getByRole("searchbox", {
      name: /Tìm kiếm tài khoản/i,
    });
    await user.type(search, "new.member");

    await waitFor(() => {
      expect(service.listUsers).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ q: "new.member" }),
        expect.anything(),
      );
    });
    expect(window.location.search).toBe("");

    // Open confirmed role assignment for new.member
    const row = screen.getByRole("row", { name: /new\.member/ });
    await user.click(within(row).getByRole("button", { name: /Gán vai trò/i }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("new.member");
    await user.click(within(dialog).getByRole("button", { name: /Vai trò/i }));
    await user.click(
      await screen.findByRole("option", { name: "Class Viewer" }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: /Xác nhận|Gán vai trò/i }),
    );

    await waitFor(() => {
      expect(service.assignRole).toHaveBeenCalledWith(
        expect.any(String),
        "u-2",
        "r-class",
        expect.anything(),
      );
    });
  });

  it("enforces AccessRules, handles duplicate username 409, and keeps initial password out of DOM and query cache (AC-05)", async () => {
    const initialPassword = "InitialSecretPassword2026!";
    const createUser = vi
      .fn()
      .mockRejectedValueOnce(new AccessServiceError("duplicate", 409))
      .mockResolvedValueOnce({ id: "u-9", username: "fresh.user" });
    const service = createAdminService({ createUser });
    const session = createWebAccessSession({
      service,
      initialVerified: {
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      },
    });

    const { user, queryClient } = renderWorkspace(
      <AccountsWorkspace service={service} />,
      { session, path: "/admin/accounts" },
    );

    await screen.findByText("fixture-admin");
    await user.click(
      screen.getByRole("button", { name: /Thêm tài khoản/i }),
    );
    const dialog = await screen.findByRole("dialog");

    // Short password fails AccessRules client validation before hitting API.
    await user.type(within(dialog).getByLabelText("Tên đăng nhập"), "ab");
    await user.type(within(dialog).getByLabelText("Mật khẩu"), "short");
    await user.click(
      within(dialog).getByRole("button", { name: /Tạo tài khoản|Lưu/i }),
    );
    expect(createUser).not.toHaveBeenCalled();

    // Valid values trigger duplicate 409 first.
    await user.clear(within(dialog).getByLabelText("Tên đăng nhập"));
    await user.type(
      within(dialog).getByLabelText("Tên đăng nhập"),
      "FIXTURE-ADMIN",
    );
    await user.clear(within(dialog).getByLabelText("Mật khẩu"));
    await user.type(within(dialog).getByLabelText("Mật khẩu"), initialPassword);
    await user.click(
      within(dialog).getByRole("button", { name: /Tạo tài khoản|Lưu/i }),
    );

    expect(
      await within(dialog).findByText(/đã tồn tại|trùng/i),
    ).toBeVisible();

    // Retry with unique username succeeds and password never appears in DOM or cache.
    await user.clear(within(dialog).getByLabelText("Tên đăng nhập"));
    await user.type(
      within(dialog).getByLabelText("Tên đăng nhập"),
      "fresh.user",
    );
    await user.clear(within(dialog).getByLabelText("Mật khẩu"));
    await user.type(within(dialog).getByLabelText("Mật khẩu"), initialPassword);
    await user.click(
      within(dialog).getByRole("button", { name: /Tạo tài khoản|Lưu/i }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    expect(document.body.textContent).not.toContain(initialPassword);
    const cachedJson = JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => ({ key: q.queryKey, data: q.state.data })),
    );
    expect(cachedJson).not.toContain(initialPassword);
  });
});
