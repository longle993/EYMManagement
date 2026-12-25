import { describe, expect, it, vi } from "vitest";
import {
  ACCESS_TRANSPORT_CONFIG,
  AccessServiceError,
  createAccessService,
} from "@/features/access/accessService";
import { HttpError } from "@/services/http";

describe("accessService", () => {
  it("configures Fetch redirect rejection on Access transport options (AC-02)", () => {
    expect(ACCESS_TRANSPORT_CONFIG.adapter).toBe("fetch");
    expect(ACCESS_TRANSPORT_CONFIG.fetchOptions?.redirect).toBe("error");
    expect(ACCESS_TRANSPORT_CONFIG.maxRedirects).toBe(0);
  });

  it("validates login and /me DTOs with Zod and rejects malformed payloads (AC-01, AC-09)", async () => {
    const transport = {
      login: vi.fn().mockResolvedValue({
        tokenType: "Bearer",
        accessToken: "jwt.payload.sig",
        expiresIn: 900,
      }),
      getMe: vi.fn().mockResolvedValue({
        username: "admin.user",
        isAdministrator: true,
        permissions: [{ function: "CLASS", action: "VIEW" }],
      }),
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
    };

    const service = createAccessService(transport);
    const loginResult = await service.login({
      username: "admin.user",
      password: "ValidPassword12345",
    });
    expect(loginResult).toEqual({
      tokenType: "Bearer",
      accessToken: "jwt.payload.sig",
      expiresIn: 900,
    });

    const me = await service.getMe("jwt.payload.sig");
    expect(me).toEqual({
      username: "admin.user",
      isAdministrator: true,
      permissions: [{ function: "CLASS", action: "VIEW" }],
    });

    transport.getMe.mockResolvedValueOnce({
      username: 123,
      isAdministrator: "yes",
    });
    await expect(service.getMe("jwt.payload.sig")).rejects.toMatchObject({
      name: "AccessServiceError",
      kind: "unavailable",
    });
  });

  it("maps allowlisted API errors to safe Vietnamese categories without leaking raw backend text (AC-02, AC-03, AC-05)", async () => {
    const secretLeak = "SqlException: password=SuperSecret123! internal stack";
    const cases: Array<{
      method: "login" | "createUser" | "getMe";
      thrown: unknown;
      expectedKind: string;
    }> = [
      {
        method: "login",
        thrown: new HttpError("unauthorized", 401),
        expectedKind: "invalid_credentials",
      },
      {
        method: "login",
        thrown: new HttpError("server", 503),
        expectedKind: "unavailable",
      },
      {
        method: "login",
        thrown: new HttpError("network"),
        expectedKind: "unavailable",
      },
      {
        method: "getMe",
        thrown: new HttpError("unauthorized", 401),
        expectedKind: "unauthenticated",
      },
      {
        method: "getMe",
        thrown: new HttpError("forbidden", 403),
        expectedKind: "forbidden",
      },
      {
        method: "createUser",
        thrown: new HttpError("request", 409),
        expectedKind: "duplicate",
      },
      {
        method: "createUser",
        thrown: new Error(secretLeak),
        expectedKind: "unavailable",
      },
    ];

    for (const testCase of cases) {
      const transport = {
        login: vi.fn().mockRejectedValue(testCase.thrown),
        getMe: vi.fn().mockRejectedValue(testCase.thrown),
        listUsers: vi.fn(),
        createUser: vi.fn().mockRejectedValue(testCase.thrown),
        listRoles: vi.fn(),
        createRole: vi.fn(),
        getRoleDetail: vi.fn(),
        assignRole: vi.fn(),
        grantPermission: vi.fn(),
        revokePermission: vi.fn(),
      };
      const service = createAccessService(transport);

      let caught: unknown;
      try {
        if (testCase.method === "login") {
          await service.login({
            username: "tester",
            password: "SuperSecretPassword2026!",
          });
        } else if (testCase.method === "getMe") {
          await service.getMe("bearer-token");
        } else {
          await service.createUser("bearer-token", {
            username: "tester",
            password: "SuperSecretPassword2026!",
          });
        }
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(AccessServiceError);
      const accessError = caught as AccessServiceError;
      expect(accessError.kind).toBe(testCase.expectedKind);
      expect(accessError.message).not.toContain(secretLeak);
      expect(accessError.message).not.toContain("SuperSecret");
      expect(accessError.message).not.toContain("bearer-token");
    }
  });
});
