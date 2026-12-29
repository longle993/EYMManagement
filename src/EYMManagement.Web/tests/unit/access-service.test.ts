import { describe, expect, it, vi } from "vitest";
import {
  ACCESS_TRANSPORT_CONFIG,
  AccessServiceError,
  createAccessService,
  type AccessTransport,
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

  const CATECHIST_ID = "550e8400-e29b-41d4-a716-446655440001";

  function createMockTransport(
    overrides: Partial<AccessTransport> = {},
  ): AccessTransport {
    return {
      login: vi.fn(),
      getMe: vi.fn(),
      listUsers: vi.fn(),
      createUser: vi.fn(),
      listRoles: vi.fn(),
      createRole: vi.fn(),
      getRoleDetail: vi.fn(),
      assignRole: vi.fn(),
      assignCatechist: vi.fn().mockResolvedValue(undefined),
      unlinkCatechist: vi.fn().mockResolvedValue(undefined),
      grantPermission: vi.fn(),
      revokePermission: vi.fn(),
      ...overrides,
    };
  }

  it("distinguishes linked UUID, explicit null unlinked, and legacy or malformed catechistId in listUsers (TC-01, AC-01, AC-02)", async () => {
    const service = createAccessService(
      createMockTransport({
        listUsers: vi.fn().mockResolvedValue({
          items: [
            {
              id: "u-linked",
              username: "linked.user",
              roles: [],
              catechistId: ` ${CATECHIST_ID.toUpperCase()} `,
            },
            {
              id: "u-unlinked",
              username: "unlinked.user",
              roles: [],
              catechistId: null,
            },
            { id: "u-legacy", username: "legacy.user", roles: [] },
            {
              id: "u-malformed",
              username: "malformed.user",
              roles: [],
              catechistId: "not-a-uuid",
            },
          ],
          page: 1,
          pageSize: 25,
          totalCount: 4,
        }),
      }),
    );

    const page = await service.listUsers("jwt-token", {
      page: 1,
      pageSize: 25,
    });

    expect(page.items).toEqual([
      {
        id: "u-linked",
        username: "linked.user",
        roles: [],
        catechistId: CATECHIST_ID,
        catechistLinkStatus: "linked",
      },
      {
        id: "u-unlinked",
        username: "unlinked.user",
        roles: [],
        catechistId: null,
        catechistLinkStatus: "unlinked",
      },
      {
        id: "u-legacy",
        username: "legacy.user",
        roles: [],
        catechistId: undefined,
        catechistLinkStatus: "unverified",
      },
      {
        id: "u-malformed",
        username: "malformed.user",
        roles: [],
        catechistId: undefined,
        catechistLinkStatus: "unverified",
      },
    ]);
  });

  it("submits exact userId and catechistId pairs for assignCatechist and unlinkCatechist and rejects missing transport hooks (TC-03, AC-01, AC-03)", async () => {
    const controller = new AbortController();
    const transport = createMockTransport();
    const service = createAccessService(transport);

    await service.assignCatechist?.("jwt-token", "u-1", CATECHIST_ID, {
      signal: controller.signal,
    });
    await service.unlinkCatechist?.("jwt-token", "u-1", CATECHIST_ID, {
      signal: controller.signal,
    });

    expect(transport.assignCatechist).toHaveBeenCalledWith(
      "jwt-token",
      "u-1",
      CATECHIST_ID,
      { signal: controller.signal },
    );
    expect(transport.unlinkCatechist).toHaveBeenCalledWith(
      "jwt-token",
      "u-1",
      CATECHIST_ID,
      { signal: controller.signal },
    );

    const serviceWithoutHooks = createAccessService(
      createMockTransport({
        assignCatechist: undefined,
        unlinkCatechist: undefined,
      }),
    );
    await expect(
      serviceWithoutHooks.assignCatechist?.("jwt-token", "u-1", CATECHIST_ID),
    ).rejects.toMatchObject({ name: "AccessServiceError", kind: "unavailable" });
    await expect(
      serviceWithoutHooks.unlinkCatechist?.("jwt-token", "u-1", CATECHIST_ID),
    ).rejects.toMatchObject({ name: "AccessServiceError", kind: "unavailable" });
  });

  it("maps account_catechist_link_conflict and account_inactive 409 codes distinctly from duplicate usernames (TC-04, AC-02, AC-04)", async () => {
    const cases: Array<{
      method: "assignCatechist" | "unlinkCatechist" | "createUser";
      thrown: HttpError;
      expectedKind: string;
      expectedStatus: number;
    }> = [
      {
        method: "assignCatechist",
        thrown: new HttpError("request", 409, "account_catechist_link_conflict"),
        expectedKind: "account_catechist_link_conflict",
        expectedStatus: 409,
      },
      {
        method: "assignCatechist",
        thrown: new HttpError("request", 409, "account_inactive"),
        expectedKind: "account_inactive",
        expectedStatus: 409,
      },
      {
        method: "unlinkCatechist",
        thrown: new HttpError("request", 409, "account_catechist_link_conflict"),
        expectedKind: "account_catechist_link_conflict",
        expectedStatus: 409,
      },
      {
        method: "unlinkCatechist",
        thrown: new HttpError("not-found", 404, "resource_not_found"),
        expectedKind: "not_found",
        expectedStatus: 404,
      },
      {
        method: "assignCatechist",
        thrown: new HttpError("forbidden", 403, "forbidden"),
        expectedKind: "forbidden",
        expectedStatus: 403,
      },
      {
        method: "createUser",
        thrown: new HttpError("request", 409, "duplicate_username"),
        expectedKind: "duplicate",
        expectedStatus: 409,
      },
    ];

    for (const testCase of cases) {
      const service = createAccessService(
        createMockTransport({
          createUser: vi.fn().mockRejectedValue(testCase.thrown),
          assignCatechist: vi.fn().mockRejectedValue(testCase.thrown),
          unlinkCatechist: vi.fn().mockRejectedValue(testCase.thrown),
        }),
      );

      const promise =
        testCase.method === "assignCatechist"
          ? service.assignCatechist?.("jwt-token", "u-1", CATECHIST_ID)
          : testCase.method === "unlinkCatechist"
            ? service.unlinkCatechist?.("jwt-token", "u-1", CATECHIST_ID)
            : service.createUser("jwt-token", {
                username: "tester",
                password: "SuperSecretPassword2026!",
              });

      await expect(promise).rejects.toMatchObject({
        name: "AccessServiceError",
        kind: testCase.expectedKind,
        status: testCase.expectedStatus,
      });
    }
  });

  it("routes generated PUT and DELETE catechist link requests through the HTTP boundary with safe problem mapping (TC-03, TC-04, AC-01, AC-03, AC-04)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const service = createAccessService();
    const expectedUrl = `/api/access/users/u-1/catechists/${CATECHIST_ID}`;

    try {
      fetchSpy.mockResolvedValueOnce(new Response(null, { status: 204 }));
      await service.assignCatechist?.("jwt-token", "u-1", CATECHIST_ID);
      const [putUrl, putInit] = fetchSpy.mock.calls[0];
      expect(putUrl).toBe(expectedUrl);
      expect(putInit?.method).toBe("PUT");
      expect(putInit?.redirect).toBe("error");
      expect(putInit?.credentials).toBe("same-origin");
      expect(new Headers(putInit?.headers).get("Authorization")).toBe(
        "Bearer jwt-token",
      );

      fetchSpy.mockResolvedValueOnce(new Response(null, { status: 204 }));
      await service.unlinkCatechist?.("jwt-token", "u-1", CATECHIST_ID);
      const [deleteUrl, deleteInit] = fetchSpy.mock.calls[1];
      expect(deleteUrl).toBe(expectedUrl);
      expect(deleteInit?.method).toBe("DELETE");
      expect(deleteInit?.redirect).toBe("error");
      expect(new Headers(deleteInit?.headers).get("Authorization")).toBe(
        "Bearer jwt-token",
      );

      const problemCases = [
        {
          code: "account_catechist_link_conflict",
          detail: "linked to other.admin",
          expectedKind: "account_catechist_link_conflict",
        },
        {
          code: "account_inactive",
          detail: "disabled internally",
          expectedKind: "account_inactive",
        },
        {
          code: "unlisted_internal_code",
          detail: "raw stack leak",
          expectedKind: "duplicate",
        },
      ] as const;

      for (const problem of problemCases) {
        fetchSpy.mockResolvedValueOnce(
          new Response(
            JSON.stringify({ code: problem.code, detail: problem.detail }),
            {
              status: 409,
              headers: { "Content-Type": "application/problem+json" },
            },
          ),
        );

        const error = await service
          .assignCatechist?.("jwt-token", "u-1", CATECHIST_ID)
          .catch((failure: unknown) => failure);

        expect(error).toBeInstanceOf(AccessServiceError);
        const accessError = error as AccessServiceError;
        expect(accessError.kind).toBe(problem.expectedKind);
        expect(accessError.status).toBe(409);
        expect(accessError.message).not.toContain(problem.detail);
        expect(accessError.message).not.toContain("unlisted_internal_code");
      }
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
