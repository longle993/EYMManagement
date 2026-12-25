# Ordered tasks — Web sign-in and access administration

[Approved business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md) · [Implementation plan](plan.en.md) · [Analysis](analysis.md)

## Verifiable units

### Unit 1 — Additive Access read API and `no-store` header policy

- **Dependencies**: None.
- **Criteria**: AC-01, AC-04, AC-05, AC-06, AC-08, AC-09.
- **Authorized paths**:
  - `src/EYMManagement.Api/Program.cs`
  - `src/EYMManagement.Api/Security/AccessAuthorization.cs`
  - `src/EYMManagement.Api/Access/AccessEndpoints.cs`
  - `src/EYMManagement.Api/Access/AccessRequests.cs`
  - `src/EYMManagement.Application/Access/AccessContracts.cs`
  - `src/EYMManagement.Application/Access/AccessUseCases.cs`
  - `src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs`
  - `src/EYMManagement.Infrastructure/Access/AccessReadStore.cs` (new)
  - `src/EYMManagement.Infrastructure/DependencyInjection.cs`
  - `tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs` (new)
  - `tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs` (new)
- **Changes**:
  - Extend `Program.cs` early `OnStarting` hook to set `Cache-Control: no-store` for all `/api/access/*` responses (including 401/403 challenges and problem responses).
  - Add `AuthenticatedPolicy` in `AccessAuthorization.cs` for `GET /api/access/me` (explicit bearer authentication, non-anonymous, validated by `ValidateEndpoints`).
  - Add `GET /api/access/me` returning `{ username, isAdministrator, permissions: [{ function, action }] }` derived strictly from the authenticated bearer principal using a shared active-state join query with `HasGrantAsync`, deduplicated across roles and intersected with `CatalogPermissionKeys.Pairs`.
  - Add Administrator-only reads: `GET /api/access/users` (bounded `q`, `page`, `pageSize` returning `{ items: [{ id, username, roles: [{ id, name }] }], page, pageSize, totalCount }`), `GET /api/access/roles` (bounded `q`, `page`, `pageSize` returning `{ items: [{ id, name }], ... }`), and `GET /api/access/roles/{roleId}` (returning `{ id, name, supportedPermissions, grantedPermissions }` or sanitized `404`).
- **Verification**: `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter "FullyQualifiedName~EYMManagement.Api.Tests.WebAccess."` — verifies persisted data, Administrator vs. non-Administrator boundaries (including non-admin with catalog grants), `isAdministrator` independence from catalog grant revocations (AC-06), `GET /api/access/roles/{roleId}` returning that role's persisted grants rather than the viewing Administrator's effective grants (AC-06), active-state grant union & last-grant revocation (AC-08), `Cache-Control: no-store` on success/401/403/404, and zero credential/PII disclosure.

### Unit 2 — OpenAPI export, generated client, redirect-safe Access transport, and dev proxy

- **Dependencies**: Unit 1.
- **Criteria**: AC-01, AC-02, AC-04, AC-05, AC-06, AC-09.
- **Authorized paths**:
  - `src/EYMManagement.Web/openapi/v1.json`
  - `src/EYMManagement.Web/src/services/generated/access/access.ts`
  - `src/EYMManagement.Web/src/services/generated/models/index.ts`
  - `src/EYMManagement.Web/src/services/generated/models/accessMeResponse.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/accessPermissionDto.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/accessRoleSummaryDto.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/accessRoleDetailDto.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/accessUserSummaryDto.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/pageFilteredOfAccessUserSummaryDto.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/pageFilteredOfAccessRoleSummaryDto.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/getApiAccessUsersParams.ts` (new)
  - `src/EYMManagement.Web/src/services/generated/models/getApiAccessRolesParams.ts` (new)
  - `src/EYMManagement.Web/src/services/http.ts`
  - `src/EYMManagement.Web/vite.config.ts`
  - `src/EYMManagement.Web/src/features/access/accessTypes.ts` (new)
  - `src/EYMManagement.Web/src/features/access/accessService.ts` (new)
  - `src/EYMManagement.Web/src/features/access/accessSchema.ts` (new)
  - `src/EYMManagement.Web/tests/unit/access-service.test.ts` (new)
  - `src/EYMManagement.Web/tests/e2e/access-redirect.spec.ts` (new)
- **Changes**:
  - Export `/openapi/v1.json` from an isolated Development API (`pnpm api:export`) and regenerate typed Orval client (`pnpm api:generate`) using explicit C# DTO names (`AccessMeResponse`, `AccessPermissionDto`, `AccessRoleSummaryDto`, `AccessRoleDetailDto`, `AccessUserSummaryDto`).
  - Configure Fetch adapter with `fetchOptions: { redirect: "error" }` for Access requests in `src/services/http.ts` so the browser rejects 3xx redirects before sending credentials or bodies.
  - Configure `/api` dev proxy in `vite.config.ts` (explicitly configured origin, never browser-controlled, rejecting upstream 3xx without forwarding `Location`, and omitting `Authorization`, query values, and bodies from proxy logs).
  - Build Zod-validated `accessService.ts` mapping DTOs and allowlisted error statuses (`401`, `403`, `404`, `409`, `400`, `503`/network) to safe Vietnamese error categories without leaking raw Axios/backend text.
- **Verification**: `pnpm --dir src/EYMManagement.Web api:check`, `vitest run tests/unit/access-service.test.ts`, and `playwright test tests/e2e/access-redirect.spec.ts` verifying **both** the browser Fetch redirect rejection boundary **and** the Vite dev-proxy upstream `307`/`308` rejection boundary (asserting zero request/body at the redirect receiver and no forwarded `Location` header) for both synthetic login POSTs and account-creation POSTs.

### Unit 3 — Tab-local session controller, `/login`, protected route-leaf admission, and sign-out

- **Dependencies**: Unit 2.
- **Criteria**: AC-01, AC-02, AC-03, AC-09.
- **Authorized paths**:
  - `src/EYMManagement.Web/src/features/access/accessSession.ts` (new)
  - `src/EYMManagement.Web/src/features/access/AccessProvider.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/AccessBoundary.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/LoginPage.tsx` (new)
  - `src/EYMManagement.Web/src/App.tsx`
  - `src/EYMManagement.Web/src/routes/index.tsx`
  - `src/EYMManagement.Web/src/layouts/WorkspaceLayout.tsx`
  - `src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx`
  - `src/EYMManagement.Web/src/pages/LoginPage.tsx` (new)
  - `src/EYMManagement.Web/tests/unit/access-session.test.ts` (new)
  - `src/EYMManagement.Web/tests/component/login-page.test.tsx` (new)
  - `src/EYMManagement.Web/tests/e2e/access-auth.spec.ts` (new)
- **Changes**:
  - Implement memory-only per-tab `WebAccessSession` owning bearer token, conservative local deadline from `expiresIn`, monotonically increasing session generation, coalesced `403` refresh, and generation-guarded late-response suppression.
  - Register `/login` outside `WorkspaceLayout`, add protected route-leaf loaders performing fresh `/api/access/me` admission on workspace entry, validate internal post-login return destinations, and render Vietnamese `403` denial (`Bạn không có quyền truy cập chức năng này.`) or retry/sign-out on `/me` failure.
  - Key `QueryClient` and `DemoDataProvider` by session generation in `App.tsx`; add `Đăng xuất` in `WorkspaceHeader` account panel clearing memory state, aborting requests, and replacing navigation with `/login`.
- **Verification**: `vitest run tests/unit/access-session.test.ts tests/component/login-page.test.tsx` and `playwright test tests/e2e/access-auth.spec.ts` (covering deep link, unrecognized return fallback to `/`, zero-role home with sign-out, generic credential errors, double-submit guard, expiry, reload, independent tab, Back after sign-out, late superseded-generation response suppression, 401 vs 403, `/me` failure retry, and asserting credentials/tokens never appear in URLs, `localStorage`/`sessionStorage`, rendered errors, or caches).

### Unit 4 — Administrator accounts and roles/permissions workspaces

- **Dependencies**: Unit 3.
- **Criteria**: AC-04, AC-05, AC-06, AC-09.
- **Authorized paths**:
  - `src/EYMManagement.Web/src/features/access/AccountsWorkspace.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/AccountCreateDialog.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/AssignRoleDialog.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/RolesWorkspace.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/RoleCreateDialog.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/RolePermissionsPanel.tsx` (new)
  - `src/EYMManagement.Web/src/features/access/index.ts` (new)
  - `src/EYMManagement.Web/src/pages/AdminAccountsPage.tsx` (new)
  - `src/EYMManagement.Web/src/pages/AdminRolesPage.tsx` (new)
  - `src/EYMManagement.Web/tests/component/admin-accounts.test.tsx` (new)
  - `src/EYMManagement.Web/tests/component/admin-roles.test.tsx` (new)
  - `src/EYMManagement.Web/tests/e2e/access-admin.spec.ts` (new)
- **Changes**:
  - Register `/admin/accounts` (`Tài khoản`) and `/admin/roles` (`Vai trò và phân quyền`) under `Quản trị` gated strictly by `isAdministrator`.
  - Build `AccountsWorkspace` (server-backed search/paging, `Thêm tài khoản` enforcing `AccessRules` and clearing password on submit/unmount, confirmed `Gán vai trò` with authoritative role picker, never rendering passwords or keeping search text in URL).
  - Build `RolesWorkspace` (server-backed role list, `Thêm vai trò`, authoritative permission matrix displaying only `supportedPermissions`, committed grant/revoke with fresh read, and session-scoped unresolved-write read-only lock with Vietnamese notice that persists across role/route changes and cannot be cleared by subsequent reads).
- **Verification**: `vitest run tests/component/admin-accounts.test.tsx tests/component/admin-roles.test.tsx` and `playwright test tests/e2e/access-admin.spec.ts` (covering non-admin denial, duplicate username/role rejection, idempotent assignment, password clearing on submit/unmount and absence from URLs/lists/caches, search text absent from client route URLs, role detail showing target role's persisted grants independently of viewing Admin's catalog grants, `isAdministrator` independence from catalog revocations, timeout + old-state read + delayed commit read-only lock persisting across role/route changes within the session, and responsive 375/768/1024/1440 checks).

### Unit 5 — Exact catalog permission gating, Dashboard projection filtering, and demo labels

- **Dependencies**: Unit 3.
- **Criteria**: AC-01, AC-03, AC-07, AC-08, AC-09.
- **Authorized paths**:
  - `src/EYMManagement.Web/src/features/access/permissions.ts` (new)
  - `src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx`
  - `src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx`
  - `src/EYMManagement.Web/src/data/mocks/dashboardFixtures.ts`
  - `src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx`
  - `src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx`
  - `src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx`
  - `src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx`
  - `src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx`
  - `src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx`
  - `src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx`
  - `src/EYMManagement.Web/tests/fixtures/render.tsx`
  - `src/EYMManagement.Web/tests/fixtures/browser.ts`
  - `src/EYMManagement.Web/tests/component/dashboard.test.tsx`
  - `src/EYMManagement.Web/tests/e2e/children.spec.ts`
  - `src/EYMManagement.Web/tests/e2e/classrooms.spec.ts`
  - `src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts`
  - `src/EYMManagement.Web/tests/e2e/navigation.spec.ts`
  - `src/EYMManagement.Web/tests/e2e/showcase-production.spec.ts`
  - `src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts` (new)
- **Changes**:
  - Define typed `PermissionKey` map in `permissions.ts` covering all 7 functions and exact actions (`VIEW`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT`, `EXPORT`, `CANCEL`).
  - Gate navigation groups/items, route admission, toolbar action visibility, AND action callbacks across all 7 catalog workspaces; visibly label demo catalog screens and simulated Excel operations as demo data.
  - Gate every Dashboard widget and its underlying query before mount by its required `VIEW` key(s); tag `recentActivity` items in `dashboardFixtures.ts` with source function keys and filter `ActivityList` in `DashboardWidgets.tsx` by current `VIEW` grants; render neutral home with sign-out for zero-grant accounts.
  - Update test fixtures (`render.tsx`, `browser.ts`) and affected E2E specs (`children.spec.ts`, `classrooms.spec.ts`, `catechist-assignments.spec.ts`, `navigation.spec.ts`, `showcase-production.spec.ts`) per `analysis.md` so existing regressions authenticate through the real `/login` flow with stubbed `/api/access/*` responses without any production auth backdoor.
- **Verification**: `vitest run tests/component/dashboard.test.tsx` and `playwright test tests/e2e/access-permissions.spec.ts` verifying: (a) `CLASS:VIEW`-only user sees classroom list without edit controls and cannot invoke edit callbacks, (b) unauthorized leaf routes start zero resource queries, (c) unauthorized Dashboard widgets start zero summary queries before mount and `Hoạt động gần đây` filters mixed items by source, (d) multi-role revocation updates UI on next successful refresh without re-login, (e) zero-role account gets neutral home with sign-out, and (f) all existing E2E regressions (`navigation.spec.ts`, `showcase-production.spec.ts`, `children.spec.ts`, `classrooms.spec.ts`, `catechist-assignments.spec.ts`) pass with real tab-local auth.

### Unit 6 — Combined locked suite, full `pnpm verify`, and independent Converge preparation

- **Dependencies**: Units 1–5.
- **Criteria**: AC-01 through AC-09.
- **Verification**:
  - Run `CheckTestLock` on `web-login-and-access` and all 5 prior locks (`jwt-identity`, `excel-import-export`, `catechist-classroom-excel`, `catalog-excel-openapi-followup`, `lesson-scheduling`).
  - Execute the configured locked command in `workflow.project.json` AND `pnpm --dir src/EYMManagement.Web verify`.
  - Capture `implementation-evidence.md`, `after-state.manifest.json`, and `handoff-converge.md` for the second fresh project chat (Stage 8 Converge).

## Authorized source and test paths

```json workflow-scope
[
  "workflow.project.json",
  "src/EYMManagement.Api/Program.cs",
  "src/EYMManagement.Api/Security/AccessAuthorization.cs",
  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
  "src/EYMManagement.Api/Access/AccessRequests.cs",
  "src/EYMManagement.Application/Access/AccessContracts.cs",
  "src/EYMManagement.Application/Access/AccessUseCases.cs",
  "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
  "src/EYMManagement.Infrastructure/Access/AccessReadStore.cs",
  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
  "src/EYMManagement.Web/openapi/v1.json",
  "src/EYMManagement.Web/src/services/generated/access/access.ts",
  "src/EYMManagement.Web/src/services/generated/models/index.ts",
  "src/EYMManagement.Web/src/services/generated/models/accessMeResponse.ts",
  "src/EYMManagement.Web/src/services/generated/models/accessPermissionDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/accessRoleSummaryDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/accessRoleDetailDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/accessUserSummaryDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfAccessUserSummaryDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfAccessRoleSummaryDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/getApiAccessUsersParams.ts",
  "src/EYMManagement.Web/src/services/generated/models/getApiAccessRolesParams.ts",
  "src/EYMManagement.Web/src/services/http.ts",
  "src/EYMManagement.Web/vite.config.ts",
  "src/EYMManagement.Web/src/App.tsx",
  "src/EYMManagement.Web/src/routes/index.tsx",
  "src/EYMManagement.Web/src/layouts/WorkspaceLayout.tsx",
  "src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx",
  "src/EYMManagement.Web/src/features/access/accessTypes.ts",
  "src/EYMManagement.Web/src/features/access/accessSchema.ts",
  "src/EYMManagement.Web/src/features/access/accessService.ts",
  "src/EYMManagement.Web/src/features/access/accessSession.ts",
  "src/EYMManagement.Web/src/features/access/permissions.ts",
  "src/EYMManagement.Web/src/features/access/AccessProvider.tsx",
  "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
  "src/EYMManagement.Web/src/features/access/LoginPage.tsx",
  "src/EYMManagement.Web/src/features/access/AccountsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/access/AccountCreateDialog.tsx",
  "src/EYMManagement.Web/src/features/access/AssignRoleDialog.tsx",
  "src/EYMManagement.Web/src/features/access/RolesWorkspace.tsx",
  "src/EYMManagement.Web/src/features/access/RoleCreateDialog.tsx",
  "src/EYMManagement.Web/src/features/access/RolePermissionsPanel.tsx",
  "src/EYMManagement.Web/src/features/access/index.ts",
  "src/EYMManagement.Web/src/pages/LoginPage.tsx",
  "src/EYMManagement.Web/src/pages/AdminAccountsPage.tsx",
  "src/EYMManagement.Web/src/pages/AdminRolesPage.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
  "src/EYMManagement.Web/src/data/mocks/dashboardFixtures.ts",
  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
  "tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs",
  "tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs",
  "src/EYMManagement.Web/tests/fixtures/render.tsx",
  "src/EYMManagement.Web/tests/fixtures/browser.ts",
  "src/EYMManagement.Web/tests/unit/access-service.test.ts",
  "src/EYMManagement.Web/tests/unit/access-session.test.ts",
  "src/EYMManagement.Web/tests/component/login-page.test.tsx",
  "src/EYMManagement.Web/tests/component/admin-accounts.test.tsx",
  "src/EYMManagement.Web/tests/component/admin-roles.test.tsx",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts",
  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
  "src/EYMManagement.Web/tests/e2e/showcase-production.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-redirect.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-auth.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts"
]
```
