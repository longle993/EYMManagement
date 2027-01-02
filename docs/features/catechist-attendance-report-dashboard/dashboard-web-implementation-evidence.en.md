# Stage 7 Dashboard Web implementation evidence (Units 6 and 7)

Implemented the Dashboard Web portions of Units 6 and 7 strictly within the Checklist round 6 approved `workflow-scope` ([checklist-report-round-6.md](checklist-report-round-6.md), SHA-256 `CBD4343211209697C5FE0C6AEABAC139692FB96F7AB3F8129A910FB12AC20382`). No test files, locks, backend files, or workflow state files were modified, and all Report Web work was preserved intact.

## OpenAPI snapshot and generated client

- Verified `.artifacts/dashboard-backend-implementation/dashboard-openapi.json` SHA-256 `3D44469AF1D73A6CDC715911F6C89C320A7C6E2BAEEF157B80EEDB01C305BE37`.
- Canonicalized into `src/EYMManagement.Web/openapi/v1.json` (SHA-256 `52B8B9A3F92B47DD3FA08962A810066CE439EC3422F4B586C339A9468A76726B`, matching the staged canonical Orval input byte-for-byte).
- Generated via `node src/EYMManagement.Web/scripts/openapi.mjs generate` and verified via `node src/EYMManagement.Web/scripts/openapi.mjs check` (`exit 0`, `Verified 150 generated files.`).

## Implemented Dashboard Web changes

- **Dashboard service ([dashboardLiveService.ts](../../../src/EYMManagement.Web/src/features/dashboard/dashboardLiveService.ts)):**
  - Wraps all 9 generated Dashboard endpoints (`listDashboardLayouts`, `getDashboardLayout`, `createDashboardLayout`, `updateDashboardLayout`, `getDashboardArrangement`, `updateDashboardArrangement`, `getEligibleDashboardLayouts`, `selectDashboardLayout`, `getDashboardWidgets`) plus role/division/classroom pickers with Zod boundary validation and Vietnamese error classification.
  - Enforces pre- and post-request `(status, generation, accessRevision, DASHBOARD_CORE_SOURCE_PERMISSIONS)` guards on `readWidgets` so any held/in-flight `200 OK` response whose access scope changed before settlement is discarded instead of populating the cache.
- **Administrator layout & arrangement configuration ([DashboardConfigurationWorkspace.tsx](../../../src/EYMManagement.Web/src/features/dashboard/DashboardConfigurationWorkspace.tsx), [DashboardConfigurationPage.tsx](../../../src/EYMManagement.Web/src/pages/DashboardConfigurationPage.tsx), [routes/index.tsx](../../../src/EYMManagement.Web/src/routes/index.tsx), [permissions.ts](../../../src/EYMManagement.Web/src/features/access/permissions.ts)):**
  - Registered `/admin/dashboards` under `{ kind: "administrator" }` and added `"Cấu hình Dashboard"` to the `"Quản trị"` navigation group and recognized internal paths.
  - Supports creating and editing layouts (`name`, `enabled`, role multi-select, up to 32 widgets across all 6 kinds with `half`/`full` sizes, `groupBy` for `bars`, `interval` for `line`, optional `divisionId`/`classroomId` filters, and versioned `expectedVersion` updates) plus versioned arrangement ordering and default layout selection.
- **Overview layout selector & live widgets ([ConfiguredDashboard.tsx](../../../src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx), [DashboardPage.tsx](../../../src/EYMManagement.Web/src/pages/DashboardPage.tsx), [features/dashboard/index.ts](../../../src/EYMManagement.Web/src/features/dashboard/index.ts)):**
  - Falls back seamlessly to the existing Overview (`DashboardWorkspace`) when `DASHBOARD:VIEW` is absent or no arranged eligible layouts exist.
  - Renders accessible `role="combobox"` layout selector (`Chọn Dashboard`), persists per-account selection via `PUT /api/dashboards/selection`, clears prior-layout widgets while switching layouts, renders all 6 widget types (`statistics`, `bars`, `line`, `timeline`, `calendar`, `late-and-absent`) in layout order and configured grid sizes, and provides `REPORT:VIEW`-gated drill-down links to `/reports/catechist-attendance?...`.
  - Immediately cancels and purges `["dashboard", "widgets"]` queries whenever `(generation, accessRevision, permissions, yearScopeMode)` changes so revoked source grants never repaint stale widget data.

## Verification commands and results

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Preflight approvals | `Verify-Workflow.ps1 CheckApprovals -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |
| Preflight test lock | `Verify-Workflow.ps1 CheckTestLock -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |
| TypeScript | `tsc --noEmit` (in `src/EYMManagement.Web`) | `0` | Clean |
| ESLint | `eslint .` (in `src/EYMManagement.Web`) | `0` | Clean |
| Production build | `vite build` (in `src/EYMManagement.Web`) | `0` | Built `dist/` (`dist/index.html` SHA-256 `FACEDAA926B63E0BBBE435CB1C966A56BBDA6E6C695688DDD623E05402F2893C`) |
| OpenAPI drift | `node scripts/openapi.mjs check` (in `src/EYMManagement.Web`) | `0` | `Verified 150 generated files.` |
| All 5 locked Web Playwright cases | `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts` (in `src/EYMManagement.Web`) | `1` | **4 passed, 1 failed (3.6m)** — `AC-03`, `AC-07`, `AC-01`, and `AC-11–AC-13` (Overview fallback, multi-widget layouts, drill-down, saved selection, held-response & zero stale paint revocation) all **PASSED**; `AC-12–AC-13, TC-10` failed in API test setup before opening the browser (see Blocker below) |
| Post-check approvals | `Verify-Workflow.ps1 CheckApprovals -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |
| Post-check test lock | `Verify-Workflow.ps1 CheckTestLock -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |

## Remaining blocker (QA-locked test API setup in `AC-12–AC-13, TC-10`)

- In `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` lines 1012–1016, `AC-12–AC-13, TC-10` attempts to seed a role before signing in:
  ```ts
  const viewerRole = await fixture.apiRequest("POST", "/api/access/roles", {
    bearer,
    body: { name: "Vai trò Dashboard kiểm thử" },
  });
  expect(viewerRole.status).toBe(201);
  ```
- `POST /api/access/roles` returned HTTP **400** (expected `201`) because the existing role-name validator rejects spaces/diacritics (unlike `createScopedUser`'s ASCII role names such as `role-dashboard-reader-...`), aborting the test before the browser navigates to `/admin/dashboards`.
- Per ownership boundaries, `attendance-reporting.spec.ts` was left untouched; this requires a Stage 6 test-lock replacement (or role-name fixture adjustment approved by independent QA) before `AC-12–AC-13, TC-10` can execute the `/admin/dashboards` browser assertions.

## Verified SHA-256 source and artifact fingerprints

| Path | SHA-256 |
| --- | --- |
| `src/EYMManagement.Web/openapi/v1.json` | `52B8B9A3F92B47DD3FA08962A810066CE439EC3422F4B586C339A9468A76726B` |
| `src/EYMManagement.Web/src/features/access/permissions.ts` | `7C3E964D812171034C2F4098184F34F6D759BF5A3C8736D7A99C82255ED469AB` |
| `src/EYMManagement.Web/src/routes/index.tsx` | `E175C2E26395CB95D90799AFFBF0F4901A14408BD102522089005512659C7558` |
| `src/EYMManagement.Web/src/pages/DashboardConfigurationPage.tsx` | `6409F76FA4B96E7EC8B71BEE9CDAB8F806FB01C0A1B12B455AA4B69F18A154CD` |
| `src/EYMManagement.Web/src/pages/DashboardPage.tsx` | `502EC462047E28EBEFB05F020CB76E9F6E615D9B3EBF797FDD59D0C2D1AA2918` |
| `src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx` | `206BC8F3F4D6B2751661EF08F63AB669CA914AB31DEBADF7BC92B7E0004B8912` |
| `src/EYMManagement.Web/src/features/dashboard/DashboardConfigurationWorkspace.tsx` | `DCAB649C992DAE4588DC76584FF0E1BC251426B11DB402ECB5AA04BB6E2CCFAB` |
| `src/EYMManagement.Web/src/features/dashboard/dashboardLiveService.ts` | `85CC41C85C433AB736FAEAC96938C9B8D939F2BEE2FDB2D05878E09A5FBCFA45` |
| `src/EYMManagement.Web/src/features/dashboard/index.ts` | `FFEDE3B17B8A592DE8568C619AAF6DFF53CFB4E0827096E13B26563B7ECA7FF8` |
| `src/EYMManagement.Web/dist/index.html` | `FACEDAA926B63E0BBBE435CB1C966A56BBDA6E6C695688DDD623E05402F2893C` |
