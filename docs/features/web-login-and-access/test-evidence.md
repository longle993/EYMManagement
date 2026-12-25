# Stage 6 Test Evidence — web-login-and-access

- **Feature**: `web-login-and-access`
- **Stage**: 6 (Test — Red Evidence before Stage 7 Implementation)
- **Mode**: Hard
- **Red output log**: `docs/features/web-login-and-access/test-red-output.log`

## Configured test command

From `workflow.project.json` (`testCommandsByFeature["web-login-and-access"]`):

```text
node -e "const {spawnSync}=require('node:child_process'); const r=(c,a)=>spawnSync(c,a,{stdio:'inherit',shell:process.platform==='win32'}).status; const api=r('dotnet',['test','tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj','--artifacts-path','.artifacts','--filter','FullyQualifiedName~EYMManagement.Api.Tests.WebAccess.']); const web=api===0?r('pnpm',['--dir','src/EYMManagement.Web','test:acceptance']):1; process.exitCode=api===0&&web===0?0:1"
```

## Test file inventory & acceptance criteria mapping (`AC-01`..`AC-09`)

| File | Type | Criteria | Red failure reason (expected before Stage 7) |
| --- | --- | --- | --- |
| `tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs` | Backend API integration (6 tests) | AC-01, AC-04, AC-06, AC-08, AC-09 | Compiles cleanly against `CatalogApiFactory`; all 6 tests fail with HTTP `404 NotFound` (`route_not_found`) because `GET /api/access/me` is not yet mapped. |
| `tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs` | Backend API integration (5 tests) | AC-04, AC-05, AC-06, AC-09 | Compiles cleanly against `CatalogApiFactory`; all 5 tests fail with HTTP `405 MethodNotAllowed` / `404 route_not_found` because `GET /api/access/users`, `GET /api/access/roles`, and `GET /api/access/roles/{roleId}` are not yet mapped. |
| `src/EYMManagement.Web/tests/unit/access-service.test.ts` | Frontend unit (Vitest) | AC-01, AC-02, AC-03, AC-05, AC-09 | Fails module resolution (`@/features/access/accessService` does not exist yet). |
| `src/EYMManagement.Web/tests/unit/access-session.test.ts` | Frontend unit (Vitest) | AC-01, AC-03, AC-06, AC-08, AC-09 | Fails module resolution (`@/features/access/accessSession` does not exist yet). |
| `src/EYMManagement.Web/tests/component/login-page.test.tsx` | Frontend component (Vitest) | AC-02, AC-03, AC-09 | Fails module resolution (`@/features/access/LoginPage` does not exist yet). |
| `src/EYMManagement.Web/tests/component/admin-accounts.test.tsx` | Frontend component (Vitest) | AC-04, AC-05 | Fails module resolution (`@/features/access/AccountsWorkspace` does not exist yet). |
| `src/EYMManagement.Web/tests/component/admin-roles.test.tsx` | Frontend component (Vitest) | AC-04, AC-06 | Fails module resolution (`@/features/access/RolesWorkspace` does not exist yet). |
| `src/EYMManagement.Web/tests/component/dashboard.test.tsx` | Frontend component (Vitest, updated) | AC-01, AC-07 | Updated with zero-query unauthorized-widget and source-filtered `Hoạt động gần đây` tests; fails module resolution via `tests/fixtures/render.tsx` importing `@/features/access/AccessProvider`. |
| `src/EYMManagement.Web/tests/e2e/access-redirect.spec.ts` | Frontend E2E (Playwright, 3 tests) | AC-02, AC-05 | Browser Fetch 307/308 tests fail because `/login` does not exist yet; Vite dev-proxy upstream 307/308 test starts in-process Vite cleanly and fails `expect(upstreamHits).toBe(4)` (`Received: 0`) because `vite.config.ts` does not yet configure `/api` proxy. |
| `src/EYMManagement.Web/tests/e2e/access-auth.spec.ts` | Frontend E2E (Playwright, 4 tests) | AC-01, AC-02, AC-03, AC-09 | All 4 tests fail because `/login`, protected route admission, and tab-local session enforcement are not yet implemented. |
| `src/EYMManagement.Web/tests/e2e/access-admin.spec.ts` | Frontend E2E (Playwright, 2 tests) | AC-04, AC-05, AC-06 | Both tests fail because `Quản trị`, `/admin/accounts`, and `/admin/roles` are not yet implemented. |
| `src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts` | Frontend E2E (Playwright, 2 tests) | AC-07, AC-08 | Both tests fail because permission-gated navigation/actions, demo labels, and `/api/access/me` refresh are not yet implemented. |
| `src/EYMManagement.Web/tests/fixtures/render.tsx` | Vitest test fixture (updated) | AC-01..AC-09 | Injects authorized `WebAccessSession` via `AccessProvider` for existing component regressions without any production auth backdoor. |
| `src/EYMManagement.Web/tests/fixtures/browser.ts` | Playwright test fixture (updated) | AC-01..AC-09 | Adds `stubAccessApi`, `submitLoginForm`, real `/login` flow in `openApp`, `reloadApp`, and `/api/access/*` allowlist in `observeBrowser`. |
| `src/EYMManagement.Web/tests/e2e/children.spec.ts`, `classrooms.spec.ts`, `catechist-assignments.spec.ts`, `navigation.spec.ts`, `showcase-production.spec.ts` | Existing E2E regressions (updated per `analysis.md` B-03) | AC-01, AC-03, AC-07 | Updated to exercise real tab-local reload (`reloadApp`), signed-in unknown-route 404 navigation, and production `/design-system` isolation with zero production auth backdoors. |

## Executed red-evidence summary

- **Backend (`EYMManagement.Api.Tests.WebAccess.*`)**: **11 failed, 0 passed, 11 total** (`API_EXIT=1`) — compiled cleanly with zero errors; all 11 failed with expected HTTP `404` / `405` / `route_not_found`.
- **Frontend Vitest (`access-service`, `access-session`, `login-page`, `admin-accounts`, `admin-roles`, `dashboard`)**: **6 failed suites, 0 passed** (`VITEST_EXIT=1`) — failed on missing Stage 7 `@/features/access/*` modules.
- **Frontend Playwright (`access-auth`, `access-admin`, `access-permissions`, `access-redirect`)**: **11 failed, 0 passed** (`E2E_EXIT=1`, `PROXY_E2E_RED_EXIT=1`) — failed on missing `/login`, admin workspaces, permission gating, and `/api` dev proxy (`upstreamHits: 0 !== 4`).
- **Scope verification**: Zero production source files modified; zero edits to `tests/EYMManagement.Api.Tests/Acceptance/*`, `EYMManagement.Api.Tests.csproj`, `global.json`, or `workflow.project.json`.

## QA Lock Replacement Revision (2026-12-25)

Three strictly mechanical test-file defects discovered during Stage 7 verification (with zero production test weakening):
1. `src/EYMManagement.Web/tests/component/dashboard.test.tsx`: replaced unsupported Testing Library `ByRoleOptions` `exact: true` with exact regex matchers `/^Tổng quan$/` and `/^Đăng xuất$/` (`TS2769`).
2. `src/EYMManagement.Web/tests/e2e/access-admin.spec.ts`: replaced single-segment `*` Playwright route globs (`**/api/access/users*`, `**/api/access/roles*`) with recursive `**` globs so nested stubbed endpoints (`/roles/{roleId}`, `/permissions/...`, `/users/{userId}/roles/{roleId}`) are intercepted instead of falling through to Vite 404.
3. `src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts`: added `expect(page).toHaveURL(/\/$/)` and `exact: true` on `getByRole("region", { name: "Lớp học", exact: true })` so the test waits for Dashboard navigation before mutating `effectivePermissions = []` (preventing premature substring match against `Danh sách lớp học` on `/classrooms`).
