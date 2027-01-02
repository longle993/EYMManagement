// @vitest-environment jsdom
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RolesWorkspace } from "@/features/access/RolesWorkspace";
import {
  AccessServiceError,
  type AccessService,
} from "@/features/access/accessService";
import { createWebAccessSession } from "@/features/access/accessSession";
import type { AccessRoleDetail } from "@/features/access/accessTypes";
import { renderWorkspace } from "../fixtures/render";

const supportedSample = [
  { function: "CLASS", action: "VIEW" },
  { function: "CLASS", action: "UPDATE" },
  { function: "CHILD", action: "VIEW" },
];

function createRoleService(
  overrides: Partial<AccessService> = {},
): AccessService {
  return {
    login: vi.fn(),
    getMe: vi.fn().mockResolvedValue({
      username: "fixture-admin",
      isAdministrator: true,
      permissions: [],
    }),
    listUsers: vi.fn(),
    createUser: vi.fn(),
    listRoles: vi.fn().mockResolvedValue({
      items: [
        { id: "role-1", name: "Class Viewer" },
        { id: "role-2", name: "Empty Role" },
      ],
      page: 1,
      pageSize: 25,
      totalCount: 2,
    }),
    createRole: vi.fn().mockResolvedValue({ id: "role-3", name: "New Role" }),
    getRoleDetail: vi.fn().mockImplementation((_token: string, roleId: string) =>
      Promise.resolve<AccessRoleDetail>({
        id: roleId,
        name: roleId === "role-1" ? "Class Viewer" : "Empty Role",
        supportedPermissions: supportedSample,
        grantedPermissions:
          roleId === "role-1" ? [{ function: "CLASS", action: "VIEW" }] : [],
      }),
    ),
    assignRole: vi.fn(),
    grantPermission: vi.fn().mockResolvedValue(undefined),
    revokePermission: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("RolesWorkspace", () => {
  it("displays authoritative supportedPermissions and target role persisted grants, refreshing after committed write (AC-06)", async () => {
    let role1Granted = [{ function: "CLASS", action: "VIEW" }];
    const service = createRoleService({
      getRoleDetail: vi.fn().mockImplementation((_t: string, roleId: string) =>
        Promise.resolve<AccessRoleDetail>({
          id: roleId,
          name: roleId === "role-1" ? "Class Viewer" : "Empty Role",
          supportedPermissions: supportedSample,
          grantedPermissions: roleId === "role-1" ? role1Granted : [],
        }),
      ),
      grantPermission: vi.fn().mockImplementation(async () => {
        role1Granted = [
          { function: "CLASS", action: "VIEW" },
          { function: "CLASS", action: "UPDATE" },
        ];
      }),
    });
    const session = createWebAccessSession({
      service,
      initialVerified: {
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      },
    });

    const { user } = renderWorkspace(<RolesWorkspace service={service} />, {
      session,
      path: "/admin/roles",
    });

    await user.click(await screen.findByRole("button", { name: "Class Viewer" }));

    const classViewCheckbox = await screen.findByRole("checkbox", {
      name: /Lớp học.*Xem|CLASS:VIEW/i,
    });
    const classUpdateCheckbox = screen.getByRole("checkbox", {
      name: /Lớp học.*Cập nhật|Lớp học.*Sửa|CLASS:UPDATE/i,
    });

    expect(classViewCheckbox).toBeChecked();
    expect(classUpdateCheckbox).not.toBeChecked();
    // Unsupported pairs (e.g., CLASS:CANCEL) are never rendered.
    expect(
      screen.queryByRole("checkbox", { name: /CLASS:CANCEL/i }),
    ).not.toBeInTheDocument();

    await user.click(classUpdateCheckbox);

    await waitFor(() => {
      expect(service.grantPermission).toHaveBeenCalledWith(
        expect.any(String),
        "role-1",
        "CLASS",
        "UPDATE",
        expect.anything(),
      );
    });
    await waitFor(() => {
      expect(classUpdateCheckbox).toBeChecked();
    });
  });

  it("groups permissions by functional menu and toggles all permissions in a parent group", async () => {
    let role1Granted = [{ function: "CLASS", action: "VIEW" }];
    const service = createRoleService({
      getRoleDetail: vi.fn().mockImplementation((_t: string, roleId: string) =>
        Promise.resolve<AccessRoleDetail>({
          id: roleId,
          name: roleId === "role-1" ? "Class Viewer" : "Empty Role",
          supportedPermissions: supportedSample,
          grantedPermissions: roleId === "role-1" ? role1Granted : [],
        }),
      ),
      grantPermission: vi
        .fn()
        .mockImplementation(async (_t, _id, fn: string, action: string) => {
          role1Granted = [...role1Granted, { function: fn, action }];
        }),
    });
    const session = createWebAccessSession({
      service,
      initialVerified: {
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      },
    });

    const { user } = renderWorkspace(<RolesWorkspace service={service} />, {
      session,
      path: "/admin/roles",
    });

    await user.click(await screen.findByRole("button", { name: "Class Viewer" }));

    const catalogGroupCheckbox = await screen.findByRole("checkbox", {
      name: "Chọn tất cả nhóm Danh mục",
    });
    expect(catalogGroupCheckbox).not.toBeChecked();

    await user.click(catalogGroupCheckbox);

    await waitFor(() => {
      expect(service.grantPermission).toHaveBeenCalledWith(
        expect.any(String),
        "role-1",
        "CLASS",
        "UPDATE",
        expect.anything(),
      );
    });
    await waitFor(() => {
      expect(catalogGroupCheckbox).toBeChecked();
    });
  });

  it("locks a role read-only for the session on ambiguous write (timeout/old-state/delayed commit) even after switching roles (AC-06)", async () => {
    let detailReadCount = 0;
    const service = createRoleService({
      grantPermission: vi
        .fn()
        .mockRejectedValueOnce(new AccessServiceError("unavailable", 503)),
      getRoleDetail: vi.fn().mockImplementation((_t: string, roleId: string) => {
        if (roleId === "role-1") {
          detailReadCount += 1;
          // First read: initial; Second read (right after timeout): old state; Third read: delayed server commit!
          const granted =
            detailReadCount >= 3
              ? [
                  { function: "CLASS", action: "VIEW" },
                  { function: "CLASS", action: "UPDATE" },
                ]
              : [{ function: "CLASS", action: "VIEW" }];
          return Promise.resolve<AccessRoleDetail>({
            id: "role-1",
            name: "Class Viewer",
            supportedPermissions: supportedSample,
            grantedPermissions: granted,
          });
        }
        return Promise.resolve<AccessRoleDetail>({
          id: "role-2",
          name: "Empty Role",
          supportedPermissions: supportedSample,
          grantedPermissions: [],
        });
      }),
    });

    const session = createWebAccessSession({
      service,
      initialVerified: {
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      },
    });

    const { user } = renderWorkspace(<RolesWorkspace service={service} />, {
      session,
      path: "/admin/roles",
    });

    await user.click(await screen.findByRole("button", { name: "Class Viewer" }));
    const classUpdate = await screen.findByRole("checkbox", {
      name: /Lớp học.*Cập nhật|Lớp học.*Sửa|CLASS:UPDATE/i,
    });

    await user.click(classUpdate);

    // Ambiguous write -> role becomes read-only with unresolved notice.
    expect(
      await screen.findByText(/chưa được xác nhận|chỉ đọc/i),
    ).toBeVisible();
    expect(classUpdate).toBeDisabled();

    // Switch to Empty Role (still editable) and back to Class Viewer -> Class Viewer remains locked read-only!
    await user.click(screen.getByRole("button", { name: "Empty Role" }));
    const emptyRoleCheckbox = await screen.findByRole("checkbox", {
      name: /Lớp học.*Xem|CLASS:VIEW/i,
    });
    expect(emptyRoleCheckbox).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Class Viewer" }));
    expect(
      await screen.findByText(/chưa được xác nhận|chỉ đọc/i),
    ).toBeVisible();
    const lockedCheckboxes = screen.getAllByRole("checkbox");
    for (const checkbox of lockedCheckboxes) {
      expect(checkbox).toBeDisabled();
    }
    expect(session.isRoleLocked("role-1")).toBe(true);
  });

  it("creates a new role and shows duplicate feedback on 409 (AC-06)", async () => {
    const createRole = vi
      .fn()
      .mockRejectedValueOnce(new AccessServiceError("duplicate", 409))
      .mockResolvedValueOnce({ id: "role-3", name: "Attendance Lead" });
    const service = createRoleService({ createRole });
    const session = createWebAccessSession({
      service,
      initialVerified: {
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      },
    });

    const { user } = renderWorkspace(<RolesWorkspace service={service} />, {
      session,
      path: "/admin/roles",
    });

    await screen.findByRole("button", { name: "Class Viewer" });
    await user.click(screen.getByRole("button", { name: /Thêm vai trò/i }));
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText("Tên vai trò"), "CLASS VIEWER");
    await user.click(within(dialog).getByRole("button", { name: /Tạo vai trò|Lưu/i }));
    expect(await within(dialog).findByText(/đã tồn tại|trùng/i)).toBeVisible();

    await user.clear(within(dialog).getByLabelText("Tên vai trò"));
    await user.type(
      within(dialog).getByLabelText("Tên vai trò"),
      "Attendance Lead",
    );
    await user.click(within(dialog).getByRole("button", { name: /Tạo vai trò|Lưu/i }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
