import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildYearReadQueryScope,
  canSelectAcademicYearFilter,
  getYearReadAccessMode,
  hasAcademicYearWritePermission,
  isMissingCurrentAcademicYearError,
  isYearScopeMarkerConsistent,
  normalizeEffectivePermissions,
  parseYearScopeMarker,
  requireYearScopeMarker,
  YearScopeError,
  type WebAccessSession,
} from "@/features/access";
import { createAcademicYearsLiveService } from "@/features/academic-years";
import { createClassroomsLiveService } from "@/features/classrooms";
import { createDivisionsLiveService } from "@/features/divisions";
import { HttpError } from "@/services/http";

const VALID_CURRENT_MARKER =
  "current-0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const OTHER_CURRENT_MARKER =
  "current-fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

const YEAR_ID_A = "11111111-1111-4111-8111-111111111111";
const YEAR_ID_B = "22222222-2222-4222-8222-222222222222";
const DIV_ID_A = "33333333-3333-4333-8333-333333333333";
const CLASS_ID_1 = "44444444-4444-4444-8444-444444444444";
const CLASS_ID_2 = "55555555-5555-4555-8555-555555555555";

function createStubSession(): WebAccessSession {
  const controller = new AbortController();
  return {
    state: () => ({
      status: "verified",
      generation: 1,
      accessRevision: 1,
      username: "tester",
      isAdministrator: false,
      permissions: new Set<string>(),
      unresolvedRoleIds: new Set<string>(),
      errorMessage: null,
    }),
    subscribe: () => () => {},
    restore: async () => true,
    syncFromCoordinator: async () => {},
    signIn: async () => ({ ok: true }),
    admit: async () => "allowed",
    retryAccess: async () => {},
    retryLogout: async () => {},
    refreshAccess: async () => true,
    handleApiError: async () => {},
    markRoleWriteUnresolved: () => {},
    isRoleLocked: () => false,
    signOut: async () => {},
    hasPermission: () => false,
    withToken: async (fn) => fn("stub-token", controller.signal),
  };
}

function jsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("year read scope permissions and markers", () => {
  it("resolves read access mode solely from academic-year write grants", () => {
    expect(getYearReadAccessMode(new Set(["ACADEMIC_YEAR:VIEW"]))).toBe(
      "current-only",
    );
    expect(getYearReadAccessMode(new Set(["CLASS:VIEW"]))).toBe("current-only");
    expect(getYearReadAccessMode(new Set(["ACADEMIC_YEAR:CREATE"]))).toBe(
      "all-years",
    );
    expect(getYearReadAccessMode(new Set(["ACADEMIC_YEAR:UPDATE"]))).toBe(
      "all-years",
    );
    expect(getYearReadAccessMode(new Set(["ACADEMIC_YEAR:DELETE"]))).toBe(
      "all-years",
    );
    expect(hasAcademicYearWritePermission(new Set(["ACADEMIC_YEAR:VIEW"]))).toBe(
      false,
    );
  });

  it("shows year filter only with both year view and at least one year write grant", () => {
    expect(canSelectAcademicYearFilter(new Set(["ACADEMIC_YEAR:VIEW"]))).toBe(
      false,
    );
    expect(canSelectAcademicYearFilter(new Set(["ACADEMIC_YEAR:UPDATE"]))).toBe(
      false,
    );
    expect(
      canSelectAcademicYearFilter(
        new Set(["ACADEMIC_YEAR:VIEW", "ACADEMIC_YEAR:CREATE"]),
      ),
    ).toBe(true);
  });

  it("normalizes effective permissions deterministically for query partitioning", () => {
    const a = normalizeEffectivePermissions(
      new Set(["CLASS:VIEW", "ACADEMIC_YEAR:VIEW", "DIVISION:VIEW"]),
      ["ACADEMIC_YEAR:VIEW", "CLASS:VIEW"],
    );
    const b = normalizeEffectivePermissions(
      new Set(["ACADEMIC_YEAR:VIEW", "CLASS:VIEW"]),
      ["CLASS:VIEW", "ACADEMIC_YEAR:VIEW"],
    );
    expect(a).toBe("ACADEMIC_YEAR:VIEW,CLASS:VIEW");
    expect(a).toBe(b);

    const scope = buildYearReadQueryScope(
      {
        generation: 2,
        accessRevision: 4,
        permissions: new Set(["CLASS:VIEW", "ACADEMIC_YEAR:UPDATE"]),
      },
      ["CLASS:VIEW", "ACADEMIC_YEAR:UPDATE"],
    );
    expect(scope).toEqual({
      generation: 2,
      accessRevision: 4,
      permissions: "ACADEMIC_YEAR:UPDATE,CLASS:VIEW",
      yearScopeMode: "all-years",
    });
  });

  it("validates and correlates EYM-Year-Scope markers strictly", () => {
    expect(parseYearScopeMarker("all")).toBe("all");
    expect(parseYearScopeMarker(VALID_CURRENT_MARKER)).toBe(
      VALID_CURRENT_MARKER,
    );
    expect(parseYearScopeMarker("")).toBeNull();
    expect(parseYearScopeMarker("current-1234")).toBeNull();
    expect(
      parseYearScopeMarker(VALID_CURRENT_MARKER.toUpperCase()),
    ).toBeNull();

    expect(() => requireYearScopeMarker(undefined)).toThrow(YearScopeError);
    expect(() => requireYearScopeMarker("invalid")).toThrow(YearScopeError);

    expect(
      isYearScopeMarkerConsistent([VALID_CURRENT_MARKER, VALID_CURRENT_MARKER]),
    ).toBe(true);
    expect(
      isYearScopeMarkerConsistent([VALID_CURRENT_MARKER, OTHER_CURRENT_MARKER]),
    ).toBe(false);
    expect(isYearScopeMarkerConsistent(["all", VALID_CURRENT_MARKER])).toBe(
      false,
    );
    expect(isYearScopeMarkerConsistent([null, "all"])).toBe(false);
  });

  it("identifies missing current academic year errors distinctly from ordinary 404s", () => {
    expect(
      isMissingCurrentAcademicYearError(
        new HttpError("not-found", 404, "current_academic_year_not_selected"),
      ),
    ).toBe(true);
    expect(
      isMissingCurrentAcademicYearError(
        new HttpError("not-found", 404, "resource_not_found"),
      ),
    ).toBe(false);
    expect(
      isMissingCurrentAcademicYearError(
        new YearScopeError("missing-current-year"),
      ),
    ).toBe(true);
  });
});

describe("live catalog services year-scope correlation", () => {
  it("captures EYM-Year-Scope on academic years and omits isCurrent on ordinary updates", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      jsonResponse(
        [
          {
            id: YEAR_ID_A,
            name: "2026-2027",
            startDate: "2026-09-01",
            endDate: "2027-06-30",
            isCurrent: true,
          },
        ],
        { headers: { "EYM-Year-Scope": VALID_CURRENT_MARKER } },
      ),
    );
    fetchSpy.mockResolvedValueOnce(
      jsonResponse({
        id: YEAR_ID_A,
        name: "2026-2027 Updated",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        isCurrent: true,
      }),
    );

    const service = createAcademicYearsLiveService(createStubSession());
    const listed = await service.list();
    expect(listed.scopeMarker).toBe(VALID_CURRENT_MARKER);
    expect(listed.items[0]?.isCurrent).toBe(true);

    await service.update(YEAR_ID_A, {
      name: "2026-2027 Updated",
      startDate: "2026-09-01",
      endDate: "2027-06-30",
    });
    const updateInit = fetchSpy.mock.calls[1]?.[1];
    const parsedBody = JSON.parse(String(updateInit?.body));
    expect(parsedBody).toEqual({
      name: "2026-2027 Updated",
      startDate: "2026-09-01",
      endDate: "2027-06-30",
    });
    expect("isCurrent" in parsedBody).toBe(false);
  });

  it("rejects missing EYM-Year-Scope header on classroom pages and workbook exports", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      jsonResponse({
        items: [],
        page: 2,
        pageSize: 25,
        totalCount: 5,
      }),
    );

    const service = createClassroomsLiveService(createStubSession());
    await expect(
      service.list(
        {
          q: "",
          academicYearId: null,
          divisionId: null,
          sort: "code-asc",
          page: 2,
          pageSize: 25,
        },
        new AbortController().signal,
      ),
    ).rejects.toBeInstanceOf(YearScopeError);

    fetchSpy.mockResolvedValueOnce(
      jsonResponse({
        items: [
          {
            id: "default",
            label: "Default",
            revision: "1",
            isDefault: true,
            defaultMode: "append",
            allowedModes: ["append"],
          },
        ],
      }),
    );
    fetchSpy.mockResolvedValueOnce(
      new Response(new Blob(["xlsx-bytes"]), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      }),
    );

    await expect(service.exportWorkbook(null)).rejects.toBeInstanceOf(
      YearScopeError,
    );
  });

  it("aggregates classroom counts by real academicYearId and divisionId with verified scope marker", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      jsonResponse(
        [
          {
            id: CLASS_ID_1,
            academicYearId: YEAR_ID_A,
            classCode: "AN-01",
            name: "Ấu 1",
            divisionId: DIV_ID_A,
          },
          {
            id: CLASS_ID_2,
            academicYearId: YEAR_ID_B,
            classCode: "AN-02",
            name: "Ấu 2",
            divisionId: DIV_ID_A,
          },
        ],
        { headers: { "EYM-Year-Scope": "all" } },
      ),
    );

    const classroomsService = createClassroomsLiveService(createStubSession());
    const counts = await classroomsService.listAllForCounts!();
    expect(counts.scopeMarker).toBe("all");
    expect(counts.totalCount).toBe(2);
    expect(counts.countsByAcademicYear).toEqual({
      [YEAR_ID_A]: 1,
      [YEAR_ID_B]: 1,
    });
    expect(counts.countsByDivision).toEqual({
      [DIV_ID_A]: 2,
    });
  });

  it("loads global divisions without requiring EYM-Year-Scope while validating classroom counts marker", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValueOnce(
      jsonResponse([{ id: DIV_ID_A, name: "Ấu Nhi" }]),
    );
    fetchSpy.mockResolvedValueOnce(
      jsonResponse(
        [
          {
            id: CLASS_ID_1,
            academicYearId: YEAR_ID_A,
            classCode: "AN-01",
            name: "Ấu 1",
            divisionId: DIV_ID_A,
          },
        ],
        { headers: { "EYM-Year-Scope": VALID_CURRENT_MARKER } },
      ),
    );

    const divisionsService = createDivisionsLiveService(createStubSession());
    const divisions = await divisionsService.list();
    expect(divisions).toEqual([{ id: DIV_ID_A, name: "Ấu Nhi" }]);

    const counts = await divisionsService.listClassroomCounts();
    expect(counts.scopeMarker).toBe(VALID_CURRENT_MARKER);
    expect(counts.countsByDivision).toEqual({ [DIV_ID_A]: 1 });
  });
});
