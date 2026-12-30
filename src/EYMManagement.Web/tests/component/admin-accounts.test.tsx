// @vitest-environment jsdom
import { act, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { AccountsWorkspace } from "@/features/access/AccountsWorkspace";
import {
  AccessServiceError,
  type AccessService,
} from "@/features/access/accessService";
import { createWebAccessSession } from "@/features/access/accessSession";
import { createInMemorySessionCoordinator } from "@/features/access/browserSessionCoordinator";
import type { CatechistLookupApi } from "@/features/catechists";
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

const CATECHIST_A = "550e8400-e29b-41d4-a716-446655440001";
const CATECHIST_B = "550e8400-e29b-41d4-a716-446655440002";
const CATECHIST_C = "550e8400-e29b-41d4-a716-446655440003";

const DIRECTORY_FIXTURE = [
  { id: CATECHIST_A, fullName: "Giuse Nguyễn Văn An", dateOfBirth: "1998-04-10" },
  { id: CATECHIST_B, fullName: "Maria Trần Bình", dateOfBirth: "1999-01-01" },
  { id: CATECHIST_C, fullName: "Maria Trần Bình", dateOfBirth: "2000-02-02" },
] as const;

function makeAccount(
  id: string,
  username: string,
  catechistId?: string | null,
  roles: { id: string; name: string }[] = [],
) {
  if (catechistId === undefined) {
    return { id, username, roles };
  }
  return {
    id,
    username,
    roles,
    catechistId,
    catechistLinkStatus:
      catechistId === null ? ("unlinked" as const) : ("linked" as const),
  };
}

function makeUserPage(items: ReturnType<typeof makeAccount>[]) {
  return { items, page: 1, pageSize: 25, totalCount: items.length };
}

function createAdminSession(
  service: AccessService,
  permissions: { function: string; action: string }[] = [],
  options: { coordinator?: ReturnType<typeof createInMemorySessionCoordinator> } = {},
) {
  return createWebAccessSession({
    service,
    coordinator: options.coordinator,
    initialVerified: {
      username: "fixture-admin",
      isAdministrator: true,
      permissions,
    },
  });
}

function createDirectoryLookup(): CatechistLookupApi {
  return {
    getById: vi.fn().mockImplementation(
      async (id: string) =>
        DIRECTORY_FIXTURE.find((record) => record.id === id) ?? null,
    ),
    search: vi.fn().mockImplementation(async ({ page }) => ({
      items: page === 1 ? [DIRECTORY_FIXTURE[1]] : [DIRECTORY_FIXTURE[2]],
      page,
      pageSize: 10,
      totalCount: 12,
    })),
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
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

  it("renders linked, null unlinked, and legacy unverified states and links from paged catechist directory when CATECHIST:VIEW is granted (TC-01, TC-02, TC-03, AC-01)", async () => {
    let linkedUnlinkedUser = false;
    const listUsers = vi.fn().mockImplementation(async () =>
      makeUserPage([
        makeAccount("u-linked", "linked.user", CATECHIST_A, [
          { id: "r-class", name: "Class Viewer" },
        ]),
        makeAccount(
          "u-unlinked",
          "unlinked.user",
          linkedUnlinkedUser ? CATECHIST_C : null,
          [{ id: "r-class", name: "Class Viewer" }],
        ),
        makeAccount("u-legacy", "legacy.user"),
      ]),
    );
    const assignCatechist = vi.fn().mockImplementation(async () => {
      linkedUnlinkedUser = true;
    });
    const catechistLookup = createDirectoryLookup();
    const service = createAdminService({
      listUsers,
      assignCatechist,
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
    });
    const session = createAdminSession(service, [
      { function: "CATECHIST", action: "VIEW" },
    ]);

    const { user } = renderWorkspace(
      <AccountsWorkspace service={service} catechistLookup={catechistLookup} />,
      { session, path: "/admin/accounts" },
    );

    expect(await screen.findByText("Giuse Nguyễn Văn An")).toBeVisible();
    expect(catechistLookup.getById).toHaveBeenCalledWith(
      CATECHIST_A,
      expect.anything(),
    );

    const legacyRow = screen.getByRole("row", { name: /legacy\.user/ });
    expect(within(legacyRow).getByText("Chưa xác minh")).toBeVisible();
    expect(
      within(legacyRow).getByRole("button", { name: /Liên kết GLV/i }),
    ).toBeDisabled();

    const unlinkedRow = screen.getByRole("row", { name: /unlinked\.user/ });
    expect(within(unlinkedRow).getByText("Chưa liên kết")).toBeVisible();
    await user.click(
      within(unlinkedRow).getByRole("button", { name: /Liên kết GLV/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(CATECHIST_B)).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: /Trang sau/i }));

    await waitFor(() => {
      expect(catechistLookup.search).toHaveBeenCalledWith(
        { q: undefined, page: 2, pageSize: 10 },
        expect.anything(),
      );
    });

    await user.click(
      await within(dialog).findByRole("button", {
        name: new RegExp(CATECHIST_C, "i"),
      }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    );

    await waitFor(() => {
      expect(assignCatechist).toHaveBeenCalledWith(
        expect.any(String),
        "u-unlinked",
        CATECHIST_C,
        expect.anything(),
      );
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    const updatedRow = screen.getByRole("row", { name: /unlinked\.user/ });
    expect(await within(updatedRow).findByText(CATECHIST_C)).toBeVisible();
    expect(await within(updatedRow).findByText("Maria Trần Bình")).toBeVisible();
    expect(within(updatedRow).getByText("Class Viewer")).toBeVisible();
  });

  it("performs zero directory reads without CATECHIST:VIEW, links via known-ID mode, confirms or cancels exact-pair unlink, and restores focus (TC-02, TC-03, AC-02, AC-03)", async () => {
    let linkedAdminCatechist: string | null = CATECHIST_A;
    let unlinkedAdminCatechist: string | null = null;

    const listUsers = vi.fn().mockImplementation(async () =>
      makeUserPage([
        makeAccount("u-linked", "linked.admin", linkedAdminCatechist),
        makeAccount("u-unlinked", "unlinked.admin", unlinkedAdminCatechist),
      ]),
    );
    const assignCatechist = vi.fn().mockImplementation(async () => {
      unlinkedAdminCatechist = CATECHIST_B;
    });
    const unlinkCatechist = vi.fn().mockImplementation(async () => {
      linkedAdminCatechist = null;
    });
    const catechistLookup: CatechistLookupApi = {
      getById: vi.fn(),
      search: vi.fn(),
    };

    const service = createAdminService({
      listUsers,
      assignCatechist,
      unlinkCatechist,
    });
    const session = createAdminSession(service);

    const { user } = renderWorkspace(
      <AccountsWorkspace service={service} catechistLookup={catechistLookup} />,
      { session, path: "/admin/accounts" },
    );

    expect(await screen.findByText(CATECHIST_A)).toBeVisible();
    expect(catechistLookup.getById).not.toHaveBeenCalled();
    expect(catechistLookup.search).not.toHaveBeenCalled();

    const unlinkedTrigger = within(
      screen.getByRole("row", { name: /unlinked\.admin/ }),
    ).getByRole("button", { name: /Liên kết GLV/i });
    await user.click(unlinkedTrigger);

    const firstLinkDialog = await screen.findByRole("dialog");
    expect(
      within(firstLinkDialog).queryByRole("searchbox", {
        name: /Tìm giáo lý viên/i,
      }),
    ).not.toBeInTheDocument();
    await user.click(
      within(firstLinkDialog).getByRole("button", { name: /^Hủy$/ }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(unlinkedTrigger).toHaveFocus();
    });

    await user.click(unlinkedTrigger);
    const linkDialog = await screen.findByRole("dialog");
    const uuidInput = within(linkDialog).getByLabelText(/Mã giáo lý viên/i);
    await user.type(uuidInput, "not-a-uuid");
    await user.click(
      within(linkDialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    );
    expect(assignCatechist).not.toHaveBeenCalled();

    await user.clear(uuidInput);
    await user.type(uuidInput, CATECHIST_B.toUpperCase());
    await user.click(
      within(linkDialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    );

    await waitFor(() => {
      expect(assignCatechist).toHaveBeenCalledWith(
        expect.any(String),
        "u-unlinked",
        CATECHIST_B,
        expect.anything(),
      );
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    const unlinkTrigger = within(
      screen.getByRole("row", { name: /^linked\.admin\b/ }),
    ).getByRole("button", { name: /Hủy liên kết/i });
    await user.click(unlinkTrigger);

    const cancelDialog = await screen.findByRole("alertdialog");
    expect(cancelDialog).toHaveTextContent("linked.admin");
    expect(cancelDialog).toHaveTextContent(CATECHIST_A);
    await user.click(within(cancelDialog).getByRole("button", { name: /^Hủy$/ }));
    expect(unlinkCatechist).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(unlinkTrigger).toHaveFocus();
    });

    await user.click(unlinkTrigger);
    const confirmDialog = await screen.findByRole("alertdialog");
    await user.click(
      within(confirmDialog).getByRole("button", { name: /Hủy liên kết/i }),
    );

    await waitFor(() => {
      expect(unlinkCatechist).toHaveBeenCalledWith(
        expect.any(String),
        "u-linked",
        CATECHIST_A,
        expect.anything(),
      );
    });
    await waitFor(() => {
      expect(
        within(screen.getByRole("row", { name: /^linked\.admin\b/ })).getByText(
          "Chưa liên kết",
        ),
      ).toBeVisible();
    });
    expect(catechistLookup.getById).not.toHaveBeenCalled();
    expect(catechistLookup.search).not.toHaveBeenCalled();
  });

  it("refreshes accounts on 409 link conflict without leaking another account (TC-03, TC-04, AC-04)", async () => {
    const listUsers = vi
      .fn()
      .mockResolvedValueOnce(
        makeUserPage([
          makeAccount("u-linked", "linked.admin", CATECHIST_A),
          makeAccount("u-unlinked", "unlinked.admin", null),
        ]),
      )
      .mockResolvedValue(
        makeUserPage([
          makeAccount("u-linked", "linked.admin", CATECHIST_A),
          makeAccount("u-unlinked", "unlinked.admin", CATECHIST_B),
        ]),
      );
    const assignCatechist = vi
      .fn()
      .mockRejectedValue(
        new AccessServiceError("account_catechist_link_conflict", 409),
      );

    const service = createAdminService({
      listUsers,
      assignCatechist,
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
    });
    const session = createAdminSession(service);

    const { user } = renderWorkspace(<AccountsWorkspace service={service} />, {
      session,
      path: "/admin/accounts",
    });

    await screen.findByText(CATECHIST_A);

    await user.click(
      within(screen.getByRole("row", { name: /unlinked\.admin/ })).getByRole(
        "button",
        { name: /Liên kết GLV/i },
      ),
    );
    const linkDialog = await screen.findByRole("dialog");
    await user.type(
      within(linkDialog).getByLabelText(/Mã giáo lý viên/i),
      CATECHIST_A,
    );
    await user.click(
      within(linkDialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    );

    const linkAlert = await within(linkDialog).findByRole("alert");
    expect(linkAlert).toBeVisible();
    expect(linkAlert.textContent).not.toContain("linked.admin");
    expect(assignCatechist).toHaveBeenCalledTimes(1);
    await user.click(within(linkDialog).getByRole("button", { name: /^Hủy$/ }));

    expect(
      await within(
        screen.getByRole("row", { name: /unlinked\.admin/ }),
      ).findByText(CATECHIST_B),
    ).toBeVisible();
  });

  it.each([
    { status: 404, error: new AccessServiceError("not_found", 404) },
    {
      status: 409,
      error: new AccessServiceError("account_catechist_link_conflict", 409),
    },
  ])(
    "blocks resubmitting stale unlink on $status and uses authoritative freshly returned exact pair (TC-03, TC-04, AC-03, AC-04)",
    async ({ error }) => {
      const listUsers = vi
        .fn()
        .mockResolvedValueOnce(
          makeUserPage([makeAccount("u-linked", "linked.admin", CATECHIST_A)]),
        )
        .mockResolvedValueOnce(
          makeUserPage([makeAccount("u-linked", "linked.admin", CATECHIST_C)]),
        )
        .mockResolvedValue(
          makeUserPage([makeAccount("u-linked", "linked.admin", null)]),
        );
      const unlinkCatechist = vi
        .fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce(undefined);

      const service = createAdminService({
        listUsers,
        assignCatechist: vi.fn().mockResolvedValue(undefined),
        unlinkCatechist,
      });
      const session = createAdminSession(service);

      const { user } = renderWorkspace(<AccountsWorkspace service={service} />, {
        session,
        path: "/admin/accounts",
      });

      await screen.findByText(CATECHIST_A);

      await user.click(
        within(screen.getByRole("row", { name: /^linked\.admin\b/ })).getByRole(
          "button",
          { name: /Hủy liên kết/i },
        ),
      );
      const staleDialog = await screen.findByRole("alertdialog");
      expect(staleDialog).toHaveTextContent(CATECHIST_A);

      const staleConfirm = within(staleDialog).getByRole("button", {
        name: /Hủy liên kết/i,
      });
      await user.click(staleConfirm);

      expect(await within(staleDialog).findByRole("alert")).toBeVisible();
      expect(staleConfirm).toBeDisabled();
      expect(unlinkCatechist).toHaveBeenCalledTimes(1);
      expect(unlinkCatechist).toHaveBeenNthCalledWith(
        1,
        expect.any(String),
        "u-linked",
        CATECHIST_A,
        expect.anything(),
      );

      await user.click(
        within(staleDialog).getByRole("button", { name: /^Hủy$/ }),
      );
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      });

      const refreshedRow = screen.getByRole("row", { name: /^linked\.admin\b/ });
      expect(await within(refreshedRow).findByText(CATECHIST_C)).toBeVisible();
      expect(
        within(refreshedRow).queryByText(CATECHIST_A),
      ).not.toBeInTheDocument();

      await user.click(
        within(refreshedRow).getByRole("button", { name: /Hủy liên kết/i }),
      );
      const freshDialog = await screen.findByRole("alertdialog");
      expect(freshDialog).toHaveTextContent(CATECHIST_C);
      expect(freshDialog).not.toHaveTextContent(CATECHIST_A);

      await user.click(
        within(freshDialog).getByRole("button", { name: /Hủy liên kết/i }),
      );

      await waitFor(() => {
        expect(unlinkCatechist).toHaveBeenCalledTimes(2);
      });
      expect(unlinkCatechist).toHaveBeenNthCalledWith(
        2,
        expect.any(String),
        "u-linked",
        CATECHIST_C,
        expect.anything(),
      );
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      });
      expect(
        await within(
          screen.getByRole("row", { name: /^linked\.admin\b/ }),
        ).findByText("Chưa liên kết"),
      ).toBeVisible();
    },
  );

  it("clears previously resolved catechist names and stops directory lookups after CATECHIST:VIEW is revoked (TC-02, AC-02)", async () => {
    const catechistLookup = createDirectoryLookup();
    const service = createAdminService({
      getMe: vi.fn().mockResolvedValue({
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      }),
      listUsers: vi.fn().mockResolvedValue(
        makeUserPage([
          makeAccount("u-linked", "linked.user", CATECHIST_A),
          makeAccount("u-unlinked", "unlinked.user", null),
        ]),
      ),
      assignCatechist: vi.fn().mockResolvedValue(undefined),
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
    });
    const session = createAdminSession(service, [
      { function: "CATECHIST", action: "VIEW" },
    ]);

    const { user } = renderWorkspace(
      <AccountsWorkspace service={service} catechistLookup={catechistLookup} />,
      { session, path: "/admin/accounts" },
    );

    expect(await screen.findByText("Giuse Nguyễn Văn An")).toBeVisible();

    const unlinkedRow = screen.getByRole("row", { name: /unlinked\.user/ });
    await user.click(within(unlinkedRow).getByRole("button", { name: /Liên kết GLV/i }));
    const openDialog = await screen.findByRole("dialog");
    await user.click(await within(openDialog).findByRole("button", { name: /Maria Trần Bình/ }));
    expect(within(openDialog).getByLabelText(/Mã giáo lý viên/i)).toHaveValue(CATECHIST_B);

    vi.mocked(catechistLookup.getById).mockClear();
    vi.mocked(catechistLookup.search).mockClear();

    await act(async () => {
      await session.refreshAccess();
    });

    await waitFor(() => {
      expect(
        screen.queryByText("Giuse Nguyễn Văn An"),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByText(CATECHIST_A)).toBeVisible();

    if (!screen.queryByRole("dialog")) {
      await user.click(within(unlinkedRow).getByRole("button", { name: /Liên kết GLV/i }));
    }
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).queryByRole("searchbox", { name: /Tìm giáo lý viên/i }),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Mã giáo lý viên/i)).toHaveValue("");
    expect(catechistLookup.getById).not.toHaveBeenCalled();
    expect(catechistLookup.search).not.toHaveBeenCalled();
  });

  it("keeps retry blocked across dialog close and reopen when a link timeout cannot be reconciled (TC-03, AC-04)", async () => {
    const listUsers = vi
      .fn()
      .mockResolvedValueOnce(
        makeUserPage([makeAccount("u-unlinked", "unlinked.admin", null)]),
      )
      .mockRejectedValue(new AccessServiceError("unavailable"));
    const assignCatechist = vi
      .fn()
      .mockRejectedValue(new AccessServiceError("unavailable"));

    const service = createAdminService({
      listUsers,
      assignCatechist,
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
    });
    const session = createAdminSession(service);

    const { user } = renderWorkspace(<AccountsWorkspace service={service} />, {
      session,
      path: "/admin/accounts",
    });

    await screen.findByText("unlinked.admin");

    const rowTrigger = within(
      screen.getByRole("row", { name: /unlinked\.admin/ }),
    ).getByRole("button", { name: /Liên kết GLV/i });
    await user.click(rowTrigger);

    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/Mã giáo lý viên/i),
      CATECHIST_B,
    );
    await user.click(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    );

    expect(await within(dialog).findByRole("alert")).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    ).toBeDisabled();
    expect(assignCatechist).toHaveBeenCalledTimes(1);
    expect(assignCatechist).toHaveBeenCalledWith(
      expect.any(String),
      "u-unlinked",
      CATECHIST_B,
      expect.anything(),
    );

    await user.click(within(dialog).getByRole("button", { name: /^Hủy$/ }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    const reopenTrigger = within(
      screen.getByRole("row", { name: /unlinked\.admin/ }),
    ).getByRole("button", { name: /Liên kết GLV/i });
    if (reopenTrigger.hasAttribute("disabled")) {
      expect(reopenTrigger).toBeDisabled();
    } else {
      await user.click(reopenTrigger);
      const reopened = await screen.findByRole("dialog");
      const input = within(reopened).getByLabelText(/Mã giáo lý viên/i);
      if (!input.hasAttribute("disabled")) {
        await user.clear(input);
        await user.type(input, CATECHIST_B);
      }
      expect(
        within(reopened).getByRole("button", { name: /Xác nhận liên kết/i }),
      ).toBeDisabled();
    }

    expect(assignCatechist).toHaveBeenCalledTimes(1);
  });

  it.each(["absent", "unverified"] as const)(
    "blocks retry after link timeout when reconciliation returns an %s account row (TC-01, TC-03, AC-04)",
    async (rowOutcome) => {
      const reconciledPage =
        rowOutcome === "absent"
          ? makeUserPage([])
          : makeUserPage([makeAccount("u-unlinked", "unlinked.admin")]);
      const listUsers = vi
        .fn()
        .mockResolvedValueOnce(
          makeUserPage([makeAccount("u-unlinked", "unlinked.admin", null)]),
        )
        .mockResolvedValue(reconciledPage);
      const assignCatechist = vi
        .fn()
        .mockRejectedValue(new AccessServiceError("unavailable"));

      const service = createAdminService({
        listUsers,
        assignCatechist,
        unlinkCatechist: vi.fn().mockResolvedValue(undefined),
      });
      const session = createAdminSession(service);

      const { user } = renderWorkspace(<AccountsWorkspace service={service} />, {
        session,
        path: "/admin/accounts",
      });

      await screen.findByText("unlinked.admin");

      await user.click(
        within(screen.getByRole("row", { name: /unlinked\.admin/ })).getByRole(
          "button",
          { name: /Liên kết GLV/i },
        ),
      );
      const dialog = await screen.findByRole("dialog");
      await user.type(
        within(dialog).getByLabelText(/Mã giáo lý viên/i),
        CATECHIST_B,
      );
      await user.click(
        within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
      );

      expect(await within(dialog).findByRole("alert")).toBeVisible();
      expect(
        within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
      ).toBeDisabled();
      expect(assignCatechist).toHaveBeenCalledTimes(1);
      expect(assignCatechist).toHaveBeenCalledWith(
        expect.any(String),
        "u-unlinked",
        CATECHIST_B,
        expect.anything(),
      );
    },
  );

  it.each([
    { action: "link", reloadOutcome: "missing" },
    { action: "link", reloadOutcome: "unverified" },
    { action: "unlink", reloadOutcome: "missing" },
    { action: "unlink", reloadOutcome: "unverified" },
  ] as const)(
    "retains pending verification and blocks both actions when $action 204 reload returns $reloadOutcome row (TC-01, TC-03, AC-01, AC-03, AC-04)",
    async ({ action, reloadOutcome }) => {
      const successToastSpy = vi.spyOn(toast, "success");
      const initialPage = makeUserPage([
        makeAccount(
          "u-target",
          "target.admin",
          action === "link" ? null : CATECHIST_A,
        ),
      ]);
      const post204Page =
        reloadOutcome === "missing"
          ? makeUserPage([])
          : makeUserPage([makeAccount("u-target", "target.admin")]);

      const listUsers = vi
        .fn()
        .mockResolvedValueOnce(initialPage)
        .mockResolvedValueOnce(post204Page)
        .mockResolvedValueOnce(post204Page)
        .mockResolvedValue(
          makeUserPage([makeAccount("u-target", "target.admin")]),
        );
      const assignCatechist = vi.fn().mockResolvedValue(undefined);
      const unlinkCatechist = vi.fn().mockResolvedValue(undefined);

      const service = createAdminService({
        listUsers,
        assignCatechist,
        unlinkCatechist,
      });
      const session = createAdminSession(service);

      try {
        const { user } = renderWorkspace(
          <AccountsWorkspace service={service} />,
          { session, path: "/admin/accounts" },
        );

        await screen.findByText("target.admin");

        if (action === "link") {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Liên kết GLV/i },
            ),
          );
          const dialog = await screen.findByRole("dialog");
          await user.type(
            within(dialog).getByLabelText(/Mã giáo lý viên/i),
            CATECHIST_B,
          );
          await user.click(
            within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
          );
          await waitFor(() => {
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
          });
          expect(assignCatechist).toHaveBeenCalledTimes(1);
          expect(assignCatechist).toHaveBeenCalledWith(
            expect.any(String),
            "u-target",
            CATECHIST_B,
            expect.anything(),
          );
        } else {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Hủy liên kết/i },
            ),
          );
          const dialog = await screen.findByRole("alertdialog");
          await user.click(
            within(dialog).getByRole("button", { name: /Hủy liên kết/i }),
          );
          await waitFor(() => {
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
          });
          expect(unlinkCatechist).toHaveBeenCalledTimes(1);
          expect(unlinkCatechist).toHaveBeenCalledWith(
            expect.any(String),
            "u-target",
            CATECHIST_A,
            expect.anything(),
          );
        }

        const statusBanner = await screen.findByRole("status");
        expect(statusBanner).toBeVisible();
        expect(successToastSpy).not.toHaveBeenCalled();

        if (reloadOutcome === "missing") {
          // Clicking reload while still missing retains pending banner;
          // a subsequent unverified row also retains pending and keeps actions disabled.
          await user.click(
            within(statusBanner).getByRole("button", { name: /Tải lại/i }),
          );
          expect(await screen.findByRole("status")).toBeVisible();

          await user.click(
            within(screen.getByRole("status")).getByRole("button", {
              name: /Tải lại/i,
            }),
          );
          await screen.findByText("target.admin");
          expect(screen.getByRole("status")).toBeVisible();
        }

        const row = screen.getByRole("row", { name: /target\.admin/ });
        expect(within(row).getByText("Chưa xác minh")).toBeVisible();
        expect(
          within(row).getByRole("button", { name: /Liên kết GLV/i }),
        ).toBeDisabled();
        expect(
          within(row).queryByRole("button", { name: /Hủy liên kết/i }),
        ).not.toBeInTheDocument();
        expect(action === "link" ? assignCatechist : unlinkCatechist).toHaveBeenCalledTimes(1);
      } finally {
        successToastSpy.mockRestore();
      }
    },
  );

  it("prevents old-generation deferred reload and completion after new session from clearing new guard or disclosing old account names (TC-03, TC-04, AC-02, AC-04)", async () => {
    const toastSuccessSpy = vi.spyOn(toast, "success");
    const toastInfoSpy = vi.spyOn(toast, "info");
    const toastWarningSpy = vi.spyOn(toast, "warning");

    const gen1Reload = createDeferred<ReturnType<typeof makeUserPage>>();
    let sessionPhase: "gen1" | "gen2" = "gen1";
    let gen1ListCalls = 0;
    let gen2ListCalls = 0;

    const listUsers = vi.fn().mockImplementation(() => {
      if (sessionPhase === "gen1") {
        gen1ListCalls += 1;
        if (gen1ListCalls === 1) {
          return Promise.resolve(
            makeUserPage([makeAccount("u-shared", "old.secret.account", null)]),
          );
        }
        return gen1Reload.promise;
      }
      gen2ListCalls += 1;
      if (gen2ListCalls === 1) {
        return Promise.resolve(
          makeUserPage([makeAccount("u-shared", "new.session.account", null)]),
        );
      }
      return Promise.reject(new AccessServiceError("unavailable"));
    });

    const assignCatechist = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new AccessServiceError("unavailable"));

    const service = createAdminService({
      login: vi.fn().mockResolvedValue({
        tokenType: "Bearer",
        accessToken: "gen2-token",
        expiresIn: 900,
      }),
      getMe: vi.fn().mockResolvedValue({
        username: "new.admin",
        isAdministrator: true,
        permissions: [],
      }),
      listUsers,
      assignCatechist,
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
    });

    const session = createAdminSession(service, [], {
      coordinator: createInMemorySessionCoordinator(),
    });

    try {
      const { user } = renderWorkspace(<AccountsWorkspace service={service} />, {
        session,
        path: "/admin/accounts",
      });

      await screen.findByText("old.secret.account");

      // Gen 1: link succeeds (204) and enters deferred post-204 reload.
      await user.click(
        within(
          screen.getByRole("row", { name: /old\.secret\.account/ }),
        ).getByRole("button", { name: /Liên kết GLV/i }),
      );
      const gen1Dialog = await screen.findByRole("dialog");
      await user.type(
        within(gen1Dialog).getByLabelText(/Mã giáo lý viên/i),
        CATECHIST_A,
      );
      await user.click(
        within(gen1Dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
      );
      await waitFor(() => {
        expect(gen1ListCalls).toBe(2);
      });

      // Switch to a new session generation while gen 1 reload is still pending.
      sessionPhase = "gen2";
      await act(async () => {
        await session.signOut();
        const result = await session.signIn({
          username: "new.admin",
          password: "ValidPassword12345",
        });
        expect(result.ok).toBe(true);
      });

      expect(await screen.findByText("new.session.account")).toBeVisible();
      expect(document.body.textContent).not.toContain("old.secret.account");

      // Gen 2: timeout + failed reconciliation establishes a new guard on u-shared.
      await user.click(
        within(
          screen.getByRole("row", { name: /new\.session\.account/ }),
        ).getByRole("button", { name: /Liên kết GLV/i }),
      );
      const gen2Dialog = await screen.findByRole("dialog");
      await user.type(
        within(gen2Dialog).getByLabelText(/Mã giáo lý viên/i),
        CATECHIST_B,
      );
      await user.click(
        within(gen2Dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
      );

      expect(await within(gen2Dialog).findByRole("alert")).toBeVisible();
      expect(
        within(gen2Dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
      ).toBeDisabled();
      expect(assignCatechist).toHaveBeenCalledTimes(2);

      // Now resolve the stale gen-1 reload with a verified row for the same userId.
      await act(async () => {
        gen1Reload.resolve(
          makeUserPage([
            makeAccount("u-shared", "old.secret.account", CATECHIST_A),
          ]),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      // New guard must remain intact and old account name must never be disclosed.
      expect(
        within(gen2Dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
      ).toBeDisabled();
      expect(document.body.textContent).not.toContain("old.secret.account");

      const allToastArgs = [
        ...toastSuccessSpy.mock.calls,
        ...toastInfoSpy.mock.calls,
        ...toastWarningSpy.mock.calls,
      ]
        .flat()
        .map((arg) => String(arg))
        .join(" ");
      expect(allToastArgs).not.toContain("old.secret.account");

      // Close and reopen gen-2 dialog to verify store-level guard was not cleared.
      await user.click(
        within(gen2Dialog).getByRole("button", { name: /^Hủy$/ }),
      );
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      await user.click(
        within(
          screen.getByRole("row", { name: /new\.session\.account/ }),
        ).getByRole("button", { name: /Liên kết GLV/i }),
      );
      const reopenedGen2Dialog = await screen.findByRole("dialog");
      await user.type(
        within(reopenedGen2Dialog).getByLabelText(/Mã giáo lý viên/i),
        CATECHIST_B,
      );
      expect(
        within(reopenedGen2Dialog).getByRole("button", {
          name: /Xác nhận liên kết/i,
        }),
      ).toBeDisabled();
      expect(assignCatechist).toHaveBeenCalledTimes(2);
    } finally {
      toastSuccessSpy.mockRestore();
      toastInfoSpy.mockRestore();
      toastWarningSpy.mockRestore();
    }
  });

  it.each([
    { action: "link", mode: "204" },
    { action: "unlink", mode: "204" },
    { action: "link", mode: "conflict" },
    { action: "unlink", mode: "conflict" },
  ] as const)(
    "keeps guard and does not alter new dialog, errors, or toasts when pre-revocation $action $mode settles after Administrator access is regained in the same session (TC-03, TC-04, AC-02, AC-04)",
    async ({ action, mode }) => {
      const toastSuccessSpy = vi.spyOn(toast, "success");
      const toastInfoSpy = vi.spyOn(toast, "info");
      const toastWarningSpy = vi.spyOn(toast, "warning");

      const pendingMutation = createDeferred<void>();
      const initialTargetLink = action === "link" ? null : CATECHIST_A;
      const initialOtherLink = action === "link" ? null : CATECHIST_B;

      const listUsers = vi.fn().mockResolvedValue(
        makeUserPage([
          makeAccount("u-target", "target.admin", initialTargetLink),
          makeAccount("u-other", "other.admin", initialOtherLink),
        ]),
      );

      const getMe = vi
        .fn()
        .mockResolvedValueOnce({
          username: "fixture-admin",
          isAdministrator: false,
          permissions: [],
        })
        .mockResolvedValueOnce({
          username: "fixture-admin",
          isAdministrator: true,
          permissions: [],
        });

      const assignCatechist = vi
        .fn()
        .mockImplementation(() => pendingMutation.promise);
      const unlinkCatechist = vi
        .fn()
        .mockImplementation(() => pendingMutation.promise);

      const service = createAdminService({
        getMe,
        listUsers,
        assignCatechist,
        unlinkCatechist,
      });
      const session = createAdminSession(service);

      try {
        const { user } = renderWorkspace(
          <AccountsWorkspace service={service} />,
          { session, path: "/admin/accounts" },
        );

        await screen.findByText("target.admin");
        const initialGeneration = session.state().generation;
        const dialogRole = action === "link" ? "dialog" : "alertdialog";

        if (action === "link") {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Liên kết GLV/i },
            ),
          );
          const dialog = await screen.findByRole("dialog");
          await user.type(
            within(dialog).getByLabelText(/Mã giáo lý viên/i),
            CATECHIST_C,
          );
          await user.click(
            within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
          );
          await waitFor(() => {
            expect(assignCatechist).toHaveBeenCalledTimes(1);
          });
        } else {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Hủy liên kết/i },
            ),
          );
          const dialog = await screen.findByRole("alertdialog");
          await user.click(
            within(dialog).getByRole("button", { name: /Hủy liên kết/i }),
          );
          await waitFor(() => {
            expect(unlinkCatechist).toHaveBeenCalledTimes(1);
          });
        }

        // Revoke Administrator, then regain Administrator within the same session generation.
        await act(async () => {
          await session.refreshAccess();
        });
        expect(session.state().isAdministrator).toBe(false);
        expect(session.state().generation).toBe(initialGeneration);

        await act(async () => {
          await session.refreshAccess();
        });
        expect(session.state().isAdministrator).toBe(true);
        expect(session.state().generation).toBe(initialGeneration);

        expect(await screen.findByText("other.admin")).toBeVisible();

        // Open a fresh dialog on other.admin after regaining access.
        await user.click(
          within(screen.getByRole("row", { name: /other\.admin/ })).getByRole(
            "button",
            { name: action === "link" ? /Liên kết GLV/i : /Hủy liên kết/i },
          ),
        );
        const regainedDialog = await screen.findByRole(dialogRole);
        expect(regainedDialog).toHaveTextContent("other.admin");

        // Now settle the pre-revocation mutation after access was regained.
        await act(async () => {
          if (mode === "204") {
            pendingMutation.resolve(undefined);
          } else {
            pendingMutation.reject(
              new AccessServiceError("account_catechist_link_conflict", 409),
            );
          }
          await Promise.resolve();
          await Promise.resolve();
        });

        // New dialog must stay open with no stale errors or disabled confirm, and no toasts fired.
        const stillOpenDialog = screen.getByRole(dialogRole);
        expect(stillOpenDialog).toHaveTextContent("other.admin");
        expect(
          within(stillOpenDialog).queryByRole("alert"),
        ).not.toBeInTheDocument();
        expect(
          within(stillOpenDialog).getByRole("button", {
            name: action === "link" ? /Xác nhận liên kết/i : /Hủy liên kết/i,
          }),
        ).toBeEnabled();

        expect(toastSuccessSpy).not.toHaveBeenCalled();
        expect(toastInfoSpy).not.toHaveBeenCalled();
        expect(toastWarningSpy).not.toHaveBeenCalled();

        // Close the regained dialog and verify the guard on u-target was retained.
        await user.click(
          within(stillOpenDialog).getByRole("button", { name: /^Hủy$/ }),
        );
        await waitFor(() => {
          expect(screen.queryByRole(dialogRole)).not.toBeInTheDocument();
        });

        expect(screen.getByRole("status")).toBeVisible();
        const targetRow = screen.getByRole("row", { name: /target\.admin/ });
        expect(
          within(targetRow).getByRole("button", {
            name: action === "link" ? /Liên kết GLV/i : /Hủy liên kết/i,
          }),
        ).toBeDisabled();
      } finally {
        toastSuccessSpy.mockRestore();
        toastInfoSpy.mockRestore();
        toastWarningSpy.mockRestore();
      }
    },
  );

  it.each([
    { action: "link", mode: "204" },
    { action: "unlink", mode: "204" },
    { action: "link", mode: "conflict" },
    { action: "unlink", mode: "conflict" },
  ] as const)(
    "keeps guard and returns before updating dialog, errors, or toasts when $action $mode reload settles after accessRevision changes (TC-03, TC-04, AC-02, AC-04)",
    async ({ action, mode }) => {
      const toastSuccessSpy = vi.spyOn(toast, "success");
      const toastInfoSpy = vi.spyOn(toast, "info");
      const toastWarningSpy = vi.spyOn(toast, "warning");

      const staleReload = createDeferred<ReturnType<typeof makeUserPage>>();
      let listCalls = 0;
      const initialTargetLink = action === "link" ? null : CATECHIST_A;

      const listUsers = vi.fn().mockImplementation(() => {
        listCalls += 1;
        if (listCalls === 1) {
          return Promise.resolve(
            makeUserPage([
              makeAccount("u-target", "target.admin", initialTargetLink),
            ]),
          );
        }
        if (listCalls === 2) {
          return staleReload.promise;
        }
        return Promise.resolve(
          makeUserPage([makeAccount("u-target", "refreshed.target.admin")]),
        );
      });

      const getMe = vi.fn().mockResolvedValue({
        username: "fixture-admin",
        isAdministrator: true,
        permissions: [],
      });

      const assignCatechist =
        mode === "204"
          ? vi.fn().mockResolvedValue(undefined)
          : vi
              .fn()
              .mockRejectedValue(
                new AccessServiceError("account_catechist_link_conflict", 409),
              );
      const unlinkCatechist =
        mode === "204"
          ? vi.fn().mockResolvedValue(undefined)
          : vi
              .fn()
              .mockRejectedValue(
                new AccessServiceError("account_catechist_link_conflict", 409),
              );

      const service = createAdminService({
        getMe,
        listUsers,
        assignCatechist,
        unlinkCatechist,
      });
      const session = createAdminSession(service, [
        { function: "CATECHIST", action: "VIEW" },
      ]);

      try {
        const { user } = renderWorkspace(
          <AccountsWorkspace service={service} />,
          { session, path: "/admin/accounts" },
        );

        await screen.findByText("target.admin");
        const dialogRole = action === "link" ? "dialog" : "alertdialog";

        if (action === "link") {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Liên kết GLV/i },
            ),
          );
          const dialog = await screen.findByRole("dialog");
          await user.type(
            within(dialog).getByLabelText(/Mã giáo lý viên/i),
            CATECHIST_C,
          );
          await user.click(
            within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
          );
        } else {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Hủy liên kết/i },
            ),
          );
          const dialog = await screen.findByRole("alertdialog");
          await user.click(
            within(dialog).getByRole("button", { name: /Hủy liên kết/i }),
          );
        }

        await waitFor(() => {
          expect(listCalls).toBe(2);
        });

        // Bump accessRevision while the reload is still awaiting, and wait for the new revision's fetch to finish.
        await act(async () => {
          await session.refreshAccess();
        });
        expect(await screen.findByText("refreshed.target.admin")).toBeVisible();

        // Settle the stale pre-revision reload after the new revision's fetch has already settled.
        await act(async () => {
          staleReload.resolve(
            makeUserPage([
              makeAccount(
                "u-target",
                "target.admin",
                action === "link" ? CATECHIST_C : null,
              ),
            ]),
          );
          await Promise.resolve();
          await Promise.resolve();
        });

        // Pre-revocation reload must not close the dialog or emit toasts,
        // and must retain the pending-verification guard on u-target.
        const stillOpenDialog = screen.getByRole(dialogRole);
        expect(toastSuccessSpy).not.toHaveBeenCalled();
        expect(toastInfoSpy).not.toHaveBeenCalled();
        expect(toastWarningSpy).not.toHaveBeenCalled();

        await user.click(
          within(stillOpenDialog).getByRole("button", { name: /^Hủy$/ }),
        );
        await waitFor(() => {
          expect(screen.queryByRole(dialogRole)).not.toBeInTheDocument();
        });

        expect(await screen.findByRole("status")).toBeVisible();
        const targetRow = screen.getByRole("row", {
          name: /refreshed\.target\.admin/,
        });
        expect(
          within(targetRow).getByRole("button", { name: /Liên kết GLV/i }),
        ).toBeDisabled();
      } finally {
        toastSuccessSpy.mockRestore();
        toastInfoSpy.mockRestore();
        toastWarningSpy.mockRestore();
      }
    },
  );

  it("reconciles and unlocks the guard on an ordinary fresh refetch even when TanStack Query structurally shares identical items (TC-03, AC-04)", async () => {
    const listUsers = vi
      .fn()
      .mockResolvedValueOnce(
        makeUserPage([makeAccount("u-unlinked", "unlinked.admin", null)]),
      )
      .mockRejectedValueOnce(new AccessServiceError("unavailable"))
      .mockResolvedValueOnce(
        makeUserPage([makeAccount("u-unlinked", "unlinked.admin", null)]),
      );
    const assignCatechist = vi
      .fn()
      .mockRejectedValueOnce(new AccessServiceError("unavailable"));

    const service = createAdminService({
      listUsers,
      assignCatechist,
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
    });
    const session = createAdminSession(service);

    const { user, queryClient } = renderWorkspace(
      <AccountsWorkspace service={service} />,
      { session, path: "/admin/accounts" },
    );

    await screen.findByText("unlinked.admin");

    await user.click(
      within(screen.getByRole("row", { name: /unlinked\.admin/ })).getByRole(
        "button",
        { name: /Liên kết GLV/i },
      ),
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/Mã giáo lý viên/i),
      CATECHIST_B,
    );
    await user.click(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    );

    expect(await within(dialog).findByRole("alert")).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole("button", { name: /Đối chiếu lại/i }),
    ).toBeVisible();

    // Trigger an ordinary fresh refetch returning identical items (structurally shared by TanStack Query).
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["access", "users"] });
    });

    await waitFor(() => {
      expect(listUsers).toHaveBeenCalledTimes(3);
    });
    await waitFor(() => {
      expect(
        within(dialog).queryByRole("button", { name: /Đối chiếu lại/i }),
      ).not.toBeInTheDocument();
    });
    expect(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    ).toBeEnabled();
  });

  it("reconciles a link timeout immediately via refreshUsersWithResult when the server returns identical items (TC-03, AC-04)", async () => {
    const listUsers = vi
      .fn()
      .mockResolvedValueOnce(
        makeUserPage([makeAccount("u-unlinked", "unlinked.admin", null)]),
      )
      .mockResolvedValueOnce(
        makeUserPage([makeAccount("u-unlinked", "unlinked.admin", null)]),
      );
    const assignCatechist = vi
      .fn()
      .mockRejectedValueOnce(new AccessServiceError("unavailable"));

    const service = createAdminService({
      listUsers,
      assignCatechist,
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
    });
    const session = createAdminSession(service);

    const { user } = renderWorkspace(<AccountsWorkspace service={service} />, {
      session,
      path: "/admin/accounts",
    });

    await screen.findByText("unlinked.admin");

    await user.click(
      within(screen.getByRole("row", { name: /unlinked\.admin/ })).getByRole(
        "button",
        { name: /Liên kết GLV/i },
      ),
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/Mã giáo lý viên/i),
      CATECHIST_B,
    );
    await user.click(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    );

    expect(await within(dialog).findByRole("alert")).toBeVisible();
    await waitFor(() => {
      expect(listUsers).toHaveBeenCalledTimes(2);
    });
    expect(
      within(dialog).queryByRole("button", { name: /Đối chiếu lại/i }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
    ).toBeEnabled();
  });

  it.each(["link", "unlink"] as const)(
    "removes dialog, rows, and actions when Administrator is revoked while %s is pending and ignores late completion (TC-03, TC-04, AC-02, AC-04)",
    async (action) => {
      const toastSuccessSpy = vi.spyOn(toast, "success");
      const toastInfoSpy = vi.spyOn(toast, "info");
      const toastWarningSpy = vi.spyOn(toast, "warning");

      const pendingMutation = createDeferred<void>();
      const listUsers = vi
        .fn()
        .mockResolvedValue(
          makeUserPage([
            makeAccount(
              "u-target",
              "target.admin",
              action === "link" ? null : CATECHIST_A,
            ),
          ]),
        );
      const assignCatechist = vi
        .fn()
        .mockImplementation(() => pendingMutation.promise);
      const unlinkCatechist = vi
        .fn()
        .mockImplementation(() => pendingMutation.promise);
      const getMe = vi.fn().mockResolvedValue({
        username: "fixture-admin",
        isAdministrator: false,
        permissions: [],
      });

      const service = createAdminService({
        getMe,
        listUsers,
        assignCatechist,
        unlinkCatechist,
      });
      const session = createAdminSession(service);

      try {
        const { user } = renderWorkspace(
          <AccountsWorkspace service={service} />,
          { session, path: "/admin/accounts" },
        );

        await screen.findByText("target.admin");
        const initialGeneration = session.state().generation;
        const dialogRole = action === "link" ? "dialog" : "alertdialog";

        if (action === "link") {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Liên kết GLV/i },
            ),
          );
          const dialog = await screen.findByRole("dialog");
          await user.type(
            within(dialog).getByLabelText(/Mã giáo lý viên/i),
            CATECHIST_B,
          );
          await user.click(
            within(dialog).getByRole("button", { name: /Xác nhận liên kết/i }),
          );
          await waitFor(() => {
            expect(assignCatechist).toHaveBeenCalledTimes(1);
          });
        } else {
          await user.click(
            within(screen.getByRole("row", { name: /target\.admin/ })).getByRole(
              "button",
              { name: /Hủy liên kết/i },
            ),
          );
          const dialog = await screen.findByRole("alertdialog");
          await user.click(
            within(dialog).getByRole("button", { name: /Hủy liên kết/i }),
          );
          await waitFor(() => {
            expect(unlinkCatechist).toHaveBeenCalledTimes(1);
          });
        }

        const listCallsBeforeRevoke = listUsers.mock.calls.length;

        // Revoke Administrator within the same session while mutation is in flight.
        await act(async () => {
          await session.refreshAccess();
        });
        expect(session.state().isAdministrator).toBe(false);
        expect(session.state().generation).toBe(initialGeneration);

        await waitFor(() => {
          expect(screen.queryByRole(dialogRole)).not.toBeInTheDocument();
        });
        expect(screen.queryByText("target.admin")).not.toBeInTheDocument();
        expect(
          screen.queryByRole("button", {
            name: /Thêm tài khoản|Liên kết GLV|Hủy liên kết/i,
          }),
        ).not.toBeInTheDocument();

        // Late 204 completion must not restore dialog/rows/actions, refetch, or toast success.
        await act(async () => {
          pendingMutation.resolve(undefined);
          await Promise.resolve();
          await Promise.resolve();
        });

        expect(screen.queryByRole(dialogRole)).not.toBeInTheDocument();
        expect(screen.queryByText("target.admin")).not.toBeInTheDocument();
        expect(
          screen.queryByRole("button", {
            name: /Thêm tài khoản|Liên kết GLV|Hủy liên kết/i,
          }),
        ).not.toBeInTheDocument();
        expect(listUsers).toHaveBeenCalledTimes(listCallsBeforeRevoke);
        expect(toastSuccessSpy).not.toHaveBeenCalled();
        expect(toastInfoSpy).not.toHaveBeenCalled();
        expect(toastWarningSpy).not.toHaveBeenCalled();
      } finally {
        toastSuccessSpy.mockRestore();
        toastInfoSpy.mockRestore();
        toastWarningSpy.mockRestore();
      }
    },
  );
});
