import { describe, expect, it, vi } from "vitest";
import {
  AccessServiceError,
  type AccessService,
} from "@/features/access/accessService";
import { createWebAccessSession } from "@/features/access/accessSession";
import type { AccessMe } from "@/features/access/accessTypes";

function createMockService(overrides: Partial<AccessService> = {}): AccessService {
  return {
    login: vi.fn().mockResolvedValue({
      tokenType: "Bearer",
      accessToken: "jwt-secret-token-1",
      expiresIn: 900,
    }),
    getMe: vi.fn().mockResolvedValue({
      username: "admin.user",
      isAdministrator: true,
      permissions: [{ function: "CLASS", action: "VIEW" }],
    } satisfies AccessMe),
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

describe("WebAccessSession", () => {
  it("keeps bearer token private in memory and never exposes it in public state (AC-03)", async () => {
    const service = createMockService();
    const session = createWebAccessSession({ service });

    const result = await session.signIn({
      username: "admin.user",
      password: "ValidPassword2026!",
    });

    expect(result).toEqual({ ok: true });
    const snapshot = session.state();
    expect(snapshot.status).toBe("verified");
    expect(snapshot.username).toBe("admin.user");
    expect(snapshot.isAdministrator).toBe(true);
    expect(snapshot.hasPermission?.("CLASS:VIEW") ?? snapshot.permissions.has("CLASS:VIEW")).toBe(true);
    expect(JSON.stringify({ ...snapshot, permissions: [...snapshot.permissions] })).not.toContain(
      "jwt-secret-token-1",
    );
  });

  it("enforces conservative deadline expiry from server expiresIn (AC-03)", async () => {
    let clock = 1_000_000;
    const service = createMockService({
      login: vi.fn().mockResolvedValue({
        tokenType: "Bearer",
        accessToken: "short-lived-token",
        expiresIn: 60,
      }),
    });
    const session = createWebAccessSession({ service, now: () => clock });
    await session.signIn({
      username: "admin.user",
      password: "ValidPassword2026!",
    });
    expect(session.state().status).toBe("verified");

    // Advance past expiresIn (60s)
    clock += 61_000;
    const admission = await session.admit({ kind: "session" });
    expect(admission).toBe("unauthenticated");
    expect(session.state().status).toBe("signed_out");
  });

  it("suppresses late responses from superseded session generations after sign-out (AC-03)", async () => {
    let resolveMe!: (value: AccessMe) => void;
    const service = createMockService({
      getMe: vi.fn().mockImplementation(
        () =>
          new Promise<AccessMe>((resolve) => {
            resolveMe = resolve;
          }),
      ),
    });
    const session = createWebAccessSession({ service });

    const signInPromise = session.signIn({
      username: "admin.user",
      password: "ValidPassword2026!",
    });

    // Wait a tick for login to finish and /me to be in flight.
    await Promise.resolve();
    await Promise.resolve();

    // User signs out while /me is still pending.
    session.signOut();
    expect(session.state().status).toBe("signed_out");

    // Late /me response arrives from the ended generation.
    resolveMe({
      username: "admin.user",
      isAdministrator: true,
      permissions: [{ function: "CLASS", action: "VIEW" }],
    });
    await signInPromise;

    expect(session.state().status).toBe("signed_out");
    expect(session.state().username).toBeNull();
    expect(session.state().permissions.size).toBe(0);
  });

  it("ends session on authenticated 401 but keeps session and coalesces refresh on 403 (AC-03, AC-08)", async () => {
    let resolveRefresh!: (value: AccessMe) => void;
    const getMe = vi
      .fn()
      .mockResolvedValueOnce({
        username: "member.user",
        isAdministrator: false,
        permissions: [{ function: "CLASS", action: "VIEW" }],
      })
      .mockImplementationOnce(
        () =>
          new Promise<AccessMe>((resolve) => {
            resolveRefresh = resolve;
          }),
      );
    const service = createMockService({ getMe });
    const session = createWebAccessSession({ service });

    await session.signIn({
      username: "member.user",
      password: "ValidPassword2026!",
    });
    expect(session.state().status).toBe("verified");

    // Two concurrent 403 errors should coalesce into a single /me refresh and keep the session signed in.
    const first403 = session.handleApiError(new AccessServiceError("forbidden", 403));
    const second403 = session.handleApiError(new AccessServiceError("forbidden", 403));
    expect(getMe).toHaveBeenCalledTimes(2);

    resolveRefresh({
      username: "member.user",
      isAdministrator: false,
      permissions: [],
    });
    await Promise.all([first403, second403]);

    expect(session.state().status).toBe("verified");
    expect(session.state().permissions.size).toBe(0);

    // An authenticated 401 ends the local session immediately.
    await session.handleApiError(new AccessServiceError("unauthenticated", 401));
    expect(session.state().status).toBe("signed_out");
    expect(session.state().username).toBeNull();
  });

  it("keeps an unresolved role-write lock for the session generation and clears only on new session (AC-06)", async () => {
    const service = createMockService();
    const session = createWebAccessSession({ service });

    await session.signIn({
      username: "admin.user",
      password: "ValidPassword2026!",
    });

    const roleId = "role-1111";
    session.markRoleWriteUnresolved(roleId);
    expect(session.isRoleLocked(roleId)).toBe(true);
    expect(session.state().unresolvedRoleIds.has(roleId)).toBe(true);

    // Subsequent access refresh cannot clear the unresolved role lock within the same session.
    await session.refreshAccess();
    expect(session.isRoleLocked(roleId)).toBe(true);

    // Sign out and sign in again (new session generation) clears the prior session's lock.
    session.signOut();
    await session.signIn({
      username: "admin.user",
      password: "ValidPassword2026!",
    });
    expect(session.isRoleLocked(roleId)).toBe(false);
  });

  it("enters retryable access_unavailable when login succeeds but /me fails, and recovers on retryAccess (AC-01, AC-09)", async () => {
    const getMe = vi
      .fn()
      .mockRejectedValueOnce(new AccessServiceError("unavailable", 503))
      .mockResolvedValueOnce({
        username: "admin.user",
        isAdministrator: true,
        permissions: [{ function: "CHILD", action: "VIEW" }],
      });
    const service = createMockService({ getMe });
    const session = createWebAccessSession({ service });

    const signInResult = await session.signIn({
      username: "admin.user",
      password: "ValidPassword2026!",
    });
    expect(signInResult.ok).toBe(false);
    expect(session.state().status).toBe("access_unavailable");

    await session.retryAccess();
    expect(session.state().status).toBe("verified");
    expect(session.state().permissions.has("CHILD:VIEW")).toBe(true);
  });
});
