# Blast-radius analysis — Web sign-in and access administration

[Approved business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md) · [Implementation plan](plan.en.md)

## Executive summary

This analysis traces `AC-01` through `AC-09` to verified backend and frontend entry points, callers, data models, transport boundaries, and existing QA test locks on checkout `frontend-foundation` (base commit `8120155` plus completed catalog workspaces in the working tree).

Key blast-radius findings:
1. **Zero existing QA test locks need to be disturbed.** All 5 saved `test-lock.json` records across `docs/features/` currently pass `CheckTestLock`. Placing new API integration tests in `tests/EYMManagement.Api.Tests/WebAccess/` compiles automatically under the SDK-style `.csproj` and reuses `internal` `CatalogApiFactory` without modifying `EYMManagement.Api.Tests.csproj`, `Acceptance/`, `global.json`, `Directory.Build.props`, or `EYMManagement.Api.LessonScheduling.Tests/`.
2. **Backend Access reads are purely additive.** `AccessPolicyReader` already implements the exact active-state join predicates for `IsAdministratorAsync` and `HasGrantAsync`. Adding `GET /api/access/me`, `GET /api/access/users`, `GET /api/access/roles`, and `GET /api/access/roles/{roleId}` requires no database schema migration. Extending the `OnStarting` `Cache-Control: no-store` hook in `Program.cs` to cover `/api/access/` guarantees `no-store` even after `CatalogProblemHandler` clears headers on error or challenge responses.
3. **Browser and dev-proxy redirect rejection requires explicit Fetch configuration.** `src/EYMManagement.Web/src/services/http.ts` currently uses Axios's default browser XHR adapter where `maxRedirects: 0` is ignored by browsers. Configuring `adapter: "fetch"` with `fetchOptions: { redirect: "error" }` for Access requests (and rejecting upstream `3xx` responses without forwarding `Location` in `vite.config.ts` dev proxy) enforces redirect rejection at both boundaries.
4. **Frontend session isolation requires generation-scoped QueryClient and DemoDataProvider.** `App.tsx`, `routes/index.tsx`, `WorkspaceLayout.tsx`, `WorkspaceHeader.tsx`, `DashboardWorkspace.tsx`, and all 7 catalog workspaces must sit behind a single tab-local `WebAccessSession` controller so unauthenticated or forbidden routes never mount data queries and sign-out/expiry tears down cached state cleanly.

## Criterion-to-codebase traceability

| Criterion | Backend entry points & stores | Frontend entry points & consumers | Verification surface |
| --- | --- | --- | --- |
| AC-01 | `AccessEndpoints.Login`, new `GET /api/access/me` in `AccessEndpoints.cs`, `AccessUseCases.cs`, `AccessPolicyReader.cs`, `AccessAuthorization.cs` (`ValidateEndpoints`) | `App.tsx`, `routes/index.tsx` (protected leaf loaders), `features/access/accessSession.ts`, `features/access/LoginPage.tsx`, `layouts/WorkspaceLayout.tsx` | API integration (`WebAccess/AccessMeTests.cs`), Vitest session tests, Playwright login/deep-link/zero-role home tests |
| AC-02 | `AccessEndpoints.Login`, `SessionTokenIssuer.cs`, `CatalogProblemHandler.cs` (`invalid_credentials` -> 401), `Program.cs` (`OnStarting` `no-store`) | `services/http.ts` (Fetch `redirect: "error"`), `vite.config.ts` (proxy 3xx rejection), `features/access/accessService.ts`, `LoginPage.tsx` | API login contract tests, Vitest error mapping & double-submit tests, Playwright redirect/credential-rejection tests |
| AC-03 | `SessionTokenIssuer.cs` (`expiresIn`), `AccessAuthorization.cs` (401 vs 403 distinction) | `features/access/accessSession.ts` (memory-only bearer, conservative deadline, generation counter), `App.tsx` (keyed `QueryClient` + `DemoDataProvider`), `WorkspaceHeader.tsx` (sign-out) | Vitest late-response/expiry/401-vs-403 tests, Playwright reload/new-tab/Back/sign-out tests |
| AC-04 | `AccessEndpoints.cs` (`admin` group with `AdministratorPolicy`), new `GET /api/access/users`, `/roles`, `/roles/{roleId}`, `AccessReadStore` | `routes/index.tsx` (`/admin/accounts`, `/admin/roles`), `WorkspaceHeader.tsx` (`Quản trị` group), `features/access/AccountsWorkspace.tsx`, `RolesWorkspace.tsx` | API Administrator-only policy tests, Playwright admin vs. non-admin (with catalog grants) denial tests |
| AC-05 | `AccessEndpoints.Register`, `AccessEndpoints.Assign`, `AccessAccountStore.cs`, `AccessRoleStore.cs`, new `GET /api/access/users` & `GET /api/access/roles` | `features/access/AccountsWorkspace.tsx`, `AccountCreateDialog.tsx`, `AssignRoleDialog.tsx`, `accessSchema.ts` (`AccessRules`) | API duplicate username / idempotent assign / paged users tests, Vitest + Playwright account creation & role assignment tests |
| AC-06 | `AccessEndpoints.CreateRole`, `Grant`, `Revoke`, new `GET /api/access/roles/{roleId}` (`CatalogPermissionKeys.Pairs`), `AccessRoleStore.cs` | `features/access/RolesWorkspace.tsx`, `RoleCreateDialog.tsx`, `RolePermissionsPanel.tsx` (session-scoped unresolved-write read-only lock) | API role detail & grant/revoke persistence tests, Vitest + Playwright ambiguous-write / delayed-commit lock tests |
| AC-07 | Existing `CatalogPermissionHandler.cs` & `AccessPolicyReader.HasGrantAsync` | `features/access/permissions.ts` (route/action map), `routes/index.tsx`, `WorkspaceHeader.tsx`, `DashboardWorkspace.tsx`, all 7 catalog workspaces (`Children`, `Catechists`, `AcademicYears`, `Classrooms`, `Divisions`, `CatechistAssignments`, `AttendanceSchedules`) | Vitest + Playwright exact key gating (`VIEW`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT`, `EXPORT`, `CANCEL`) & Dashboard projection filtering |
| AC-08 | `AccessPolicyReader.cs` (shared active-state grant union query used by both `HasGrantAsync` and `GET /api/access/me`) | `features/access/accessSession.ts` (coalesced `403` refresh + route admission refresh) | API multi-role additive grant + last-grant revocation test, Playwright same-session refresh test |
| AC-09 | `Program.cs` (`no-store` on all Access responses/errors), `CatalogProblemHandler.cs` | `features/access/AccessBoundary.tsx` (loading/retry/sign-out withholding protected UI), `AccountsWorkspace.tsx`, `RolesWorkspace.tsx` | Vitest + Playwright `/me` failure and admin read failure tests asserting zero demo/fake fallback |

## Confirmed callers and dependencies

- **Backend**:
  - `src/EYMManagement.Api/Program.cs`: registers `OnStarting` `no-store` header hook (lines 97–105), `CatalogProblemHandler`, `UseAuthentication`, `UseAuthorization`, `MapOpenApi` (Development), `MapAccess`, `MapCatalog`, and `AccessAuthorization.ValidateEndpoints`.
  - `src/EYMManagement.Api/Security/AccessAuthorization.cs`: defines `AdministratorPolicy`, `CatalogPolicy`, and `ValidateEndpoints` (which requires all `/api/access/*` endpoints except `/api/access/login` to be non-anonymous). Adding an explicit authenticated bearer policy (e.g. `AuthenticatedPolicy`) for `GET /api/access/me` satisfies `ValidateEndpoints` without granting anonymous access.
  - `src/EYMManagement.Api/Access/AccessEndpoints.cs` & `AccessRequests.cs`: currently maps `POST /login`, `POST /users`, `POST /roles`, `PUT /users/{userId}/roles/{roleId}`, `PUT/DELETE /roles/{roleId}/permissions/{function}/{action}`.
  - `src/EYMManagement.Application/Access/AccessContracts.cs`, `AccessUseCases.cs`, `CatalogPermissionKeys.cs`: defines `PermissionKey`, `AccessRules`, and `CatalogPermissionKeys.Pairs` (the authoritative 33 supported permission pairs across 7 functions).
  - `src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs`, `AccessAccountStore.cs`, `AccessRoleStore.cs`, `AccessModel.cs`: EF Core stores over `CatalogDbContext`.
- **Frontend (verified via Graphify + direct source inspection)**:
  - `App.tsx` is the sole production caller of `DemoDataProvider` and `createWorkspaceRouter`; `tests/fixtures/render.tsx` is the test caller.
  - `WorkspaceLayout.tsx` is the sole caller of `WorkspaceHeader`.
  - `services/http.ts` is the single HTTP mutator imported by all Orval-generated clients under `src/services/generated/`.
  - `scripts/openapi.mjs` exports `/openapi/v1.json` from `EYM_API_BASE_URL`, runs Orval (`orval.config.mjs`), and verifies zero drift via `pnpm api:check`.
  - `DashboardWorkspace.tsx` currently mounts all 5 summary queries unconditionally (`childSummaryKey`, `catechistSummaryKey`, `classroomSummaryKey`, `divisionSummaryKey`, `attendanceScheduleSummaryKey`); these must be gated per-widget by `enabled` / admitted widget component boundaries so unauthorized projections never query or render.
  - `DashboardWidgets.tsx` (`ActivityList`) currently renders untagged static `recentActivity` entries from `src/data/mocks/dashboardFixtures.ts`; to satisfy mixed-activity filtering (`AC-07`), each activity item must declare its source function key (`LESSON_SCHEDULE`, `CLASS`, etc.) and `ActivityList` must filter items by the current user's verified `VIEW` grants (omitting the widget or showing empty state when no activity sources are permitted).

## Existing QA test lock audit

All 5 saved test locks were verified via `Verify-Workflow.ps1 CheckTestLock`:

| Feature | Lock status | Locked paths | Impact of `web-login-and-access` |
| --- | --- | --- | --- |
| `catalog-excel-openapi-followup` | VALID | `global.json`, `tests/EYMManagement.Api.Tests/Acceptance`, `tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj` | Untouched — new tests live in `tests/EYMManagement.Api.Tests/WebAccess/` |
| `catechist-classroom-excel` | VALID | Same as above | Untouched |
| `excel-import-export` | VALID | Same as above | Untouched |
| `jwt-identity` | VALID | Same as above | Untouched |
| `lesson-scheduling` | VALID | `Directory.Build.props`, `global.json`, `tests/EYMManagement.Api.LessonScheduling.Tests`, `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs` | Untouched |

**Production-safe strategy for existing frontend tests (B-03 resolution)**:
- Production code has **zero** auth bypasses or test backdoors. Every full reload (`page.goto` / `page.reload`) starts signed out in memory, matching `spec.business.en.md`.
- **Vitest component tests (`tests/fixtures/render.tsx`)**: `renderWorkspace()` injects an explicitly authorized `WebAccessSession` instance via test composition (passing a pre-verified session controller into `AccessProvider`), keeping existing component tests fast and isolated without altering production defaults.
- **Playwright E2E tests (`tests/fixtures/browser.ts` & affected specs)**:
  - `observeBrowser(page)` continues failing on any unexpected `/api/catalog/*` or non-Access `fetch`/`xhr` request, while allowing the test-stubbed `/api/access/*` endpoints (`POST /api/access/login`, `GET /api/access/me`) required for real sign-in.
  - `openApp(page, path)` registers deterministic `page.route()` handlers for `POST /api/access/login` and `GET /api/access/me` (full-grant test account), navigates to `path`, completes the real Vietnamese `Đăng nhập` form when redirected to `/login`, and waits for admission to `path`.
  - Existing catalog reload tests (`tests/e2e/children.spec.ts`, `tests/e2e/classrooms.spec.ts`, `tests/e2e/catechist-assignments.spec.ts`) use a `reloadApp(page)` helper that calls `page.reload()`, verifies the tab-local redirect to `/login` with the return URL preserved, submits the real sign-in form, and verifies the exact URL query parameters and reset demo state are restored.
  - Unknown-route recovery (`tests/e2e/navigation.spec.ts`): authenticates first via `openApp(page, "/")`, then triggers in-app navigation to `/unknown-foundation-route` so the signed-in `*` catch-all route renders `<RouteFeedback status={404} />` (`Không tìm thấy trang` + `Về tổng quan` -> `/`), while signed-out visits to unknown URLs still fall back to `/` after login per `spec.technical.en.md`.
  - Production showcase isolation (`tests/e2e/showcase-production.spec.ts`): verifies against `vite preview` that opening `/design-system` while signed out redirects to `/login` (never rendering `"Hệ thống thiết kế"` or shipping showcase chunks), and after signing in via mocked `/api/access/login` + `/api/access/me`, `/design-system` is unrecognized in production and never renders the showcase.

## Risks and mitigations

- **Redirect leakage on credential POSTs**: Enforce `adapter: "fetch"` + `fetchOptions: { redirect: "error" }` on Access HTTP calls and block upstream `3xx` in `vite.config.ts` proxy without forwarding `Location`. Test with real 307/308 test receivers.
- **Ambiguous role grant/revoke writes**: Store unresolved role IDs in session-controller state keyed by session generation (independent of selected role/route), lock the affected role to read-only with a Vietnamese notice, and never clear the lock on subsequent reads within the same session.
- **Stale responses after sign-out or 403**: Bind all Access requests, session-scoped `QueryClient`, and `DemoDataProvider` to a monotonically increasing session generation; discard late responses from superseded generations before updating UI state.
- **OpenAPI drift**: Regenerate `openapi/v1.json` and `src/services/generated/` from an isolated Development API instance using `pnpm api:export` and `pnpm api:generate`, then verify with `pnpm api:check`.
