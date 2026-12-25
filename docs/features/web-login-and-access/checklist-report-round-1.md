Status: FAIL

# Checklist report — web-login-and-access

- **Stage**: 5 (Checklist) · **Mode**: Hard · **Role**: `qa-test-engineer`
- **Feature ID**: `web-login-and-access`
- **Checkout**: `D:\LongLe\Code\EYMManagement` (branch `frontend-foundation`)
- **Coordinator chat**: Thread `6a95daf7-48b1-44d4-8c70-320cc68d60af` (Antigravity conversation `d9a9f08b-3914-4df3-9853-1c73ae9f17c0`)
- **Checklist chat**: Fresh project chat (Antigravity conversation `064ceaef-98db-4222-9b70-928f40b88bba`)
- **Review date**: `2026-12-25`

## Input fingerprint verification

All 10 frozen English inputs listed in `docs/features/web-login-and-access/handoff-checklist.md` were independently hashed and matched:

| Path | Verified SHA-256 | Match |
| --- | --- | --- |
| `docs/features/web-login-and-access/spec.business.en.md` | `89DCF56C5980D2A69EE27B7ACDCD3CB602ADFD06AEE02AA988A7713F43470267` | PASS |
| `docs/features/web-login-and-access/spec.technical.en.md` | `3E0DF40A38418689DF78AC8970F0F99AFBDE7E47F209A95DE400BB28E13724BD` | PASS |
| `docs/features/web-login-and-access/plan.en.md` | `6CE72EBF242D421F44FCA68727F8600611E7DEDFE5AF4271510757FD1527D4B2` | PASS |
| `docs/features/web-login-and-access/approval-business.json` | `C913B5C8FC8DF5D98E401BBE8D5C1384BCDDE6D7FAA4DDE521592D7D9805AD68` | PASS |
| `docs/features/web-login-and-access/approval-plan.json` | `3185754AFB6D81B1214711F481BEED0BD7F8337EB501D3399CBD7E33C65AE4FA` | PASS |
| `docs/features/web-login-and-access/analysis.md` | `0AB6927C4383B015F3384D84B0815BCB1D3D726EDB91AD7585F9403D98F0BC30` | PASS |
| `docs/features/web-login-and-access/tasks.md` | `7E5D940B1A32DFBC2B6AB7042628E07BCEBFC3EF44D42FA53B2107324C58B44B` | PASS |
| `docs/features/web-login-and-access/workflow.json` | `528D623C7DC92781CDAF1A350C3FC59011B92EDB5B643B8C88D8CD257F141157` | PASS |
| `docs/features/web-login-and-access/before-state.manifest.json` | `0F085852C099844DF59F1663D7B8A2C7C29D2F7CD0121890EB9C8B71F350B959` | PASS |
| `workflow.project.json` | `EA99BB9DF9F62FFA37231A449C7EDF6911E50EE963C40D2AC6BD80086E6B390E` | PASS |

## Workflow and existing QA test lock verification

Executed with portable `pwsh.exe` (`C:\Users\Admin\AppData\Local\Temp\eym-dropdown-verifier-a2a07846-a050-4159-bfe3-ca984f7edcba\pwsh.exe`) against `workflow/scripts/Verify-Workflow.ps1`:

- `CheckApprovals web-login-and-access`: **PASS** (`exit=0`)
- `CheckMode web-login-and-access`: **PASS** (`mode=hard`, `phase=checklist`, `legacy=False`, `exit=0`)
- Existing QA test lock isolation (`CheckTestLock`):
  - `catalog-excel-openapi-followup`: **PASS** (`exit=0`)
  - `catechist-classroom-excel`: **PASS** (`exit=0`)
  - `excel-import-export`: **PASS** (`exit=0`)
  - `jwt-identity`: **PASS** (`exit=0`)
  - `lesson-scheduling`: **PASS** (`exit=0`)
- No path in `tasks.md` `workflow-scope` overlaps with any locked path in the 5 prior features (`tests/EYMManagement.Api.Tests/WebAccess/` is outside `Acceptance/` and reuses `internal` `CatalogApiFactory` without modifying `EYMManagement.Api.Tests.csproj` or `CatalogApiFactory.cs`).

## Criterion coverage table (`AC-01` through `AC-09`)

| ID | Source | Plan / Task coverage | Behavior to verify | Result |
| --- | --- | --- | --- | --- |
| AC-01 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–3, 5; Tasks Units 1–3, 5 (`AccessMeTests`, `access-session.test.ts`, `access-auth.spec.ts`, `access-permissions.spec.ts`) | Successful login + `/api/access/me` admission; permitted deep-link restoration; forbidden deep-link denial + home link; unrecognized return destination fallback to `/`; zero-role account safe home with sign-out. | **FAIL** (blocked by B-01, B-02, B-03) |
| AC-02 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 2–3; Tasks Units 2–3 (`access-service.test.ts`, `login-page.test.tsx`, `access-redirect.spec.ts`, `access-auth.spec.ts`) | Missing-field validation; identical generic Vietnamese rejection for unknown/inactive/locked/wrong-password; retryable temporary failure; double-submit suppression; 307/308 redirect rejection at both browser Fetch and Vite dev-proxy boundaries for login and account-creation POSTs with zero request/body at redirect receiver and no forwarded `Location`. | **FAIL** (blocked by B-01, B-02, B-04) |
| AC-03 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 3, 5; Tasks Units 3, 5 (`access-session.test.ts`, `access-auth.spec.ts`) | Memory-only per-tab bearer; expiry via conservative deadline; reload/new-tab requires sign-in; Back and late responses from superseded generation reveal no protected state; authenticated `401` ends session while `403` retains session; credentials absent from URLs, storage, rendered errors, and caches. | **FAIL** (blocked by B-03, B-04) |
| AC-04 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–2, 4; Tasks Units 1–2, 4 (`AccessAdminReadTests`, `admin-accounts.test.tsx`, `admin-roles.test.tsx`, `access-admin.spec.ts`) | `Quản trị` menu and `/admin/accounts`, `/admin/roles` accessible only to current `isAdministrator`; non-admin (even with catalog grants) denied both UI and API reads/writes before handler lookup; `Cache-Control: no-store` on all Access responses including 401/403/404. | **FAIL** (blocked by B-01, B-02) |
| AC-05 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–2, 4; Tasks Units 1–2, 4 (`AccessAdminReadTests`, `admin-accounts.test.tsx`, `access-admin.spec.ts`) | Server-backed user/role search and paging (search text absent from URLs); new account starts with zero roles; case-insensitive duplicate rejection; separate confirmed role assignment by resolved name; idempotent re-assignment; passwords cleared on submit/unmount and absent from results/lists/caches. | **FAIL** (blocked by B-01, B-04) |
| AC-06 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–2, 4; Tasks Units 1–2, 4 (`AccessAdminReadTests`, `admin-roles.test.tsx`, `access-admin.spec.ts`) | Role creation with case-insensitive uniqueness; role detail displays authoritative `supportedPermissions` and persisted `grantedPermissions` (never viewing Admin's effective grants); committed grant/revoke persists across reload/re-login; timeout/ambiguous write locks role read-only across role/route changes for session generation even after old-state and delayed-commit reads; Administrator membership remains independent of catalog grant revocations. | **FAIL** (blocked by B-01, B-04) |
| AC-07 | `spec.business.en.md`, `spec.technical.en.md` | Plan Unit 5; Tasks Unit 5 (`dashboard.test.tsx`, `access-permissions.spec.ts`) | Exact `PermissionKey` gating for navigation, route admission, toolbar controls, AND action callbacks across all 7 catalog workspaces; unauthorized leaf starts zero resource queries; Dashboard filters widgets before mounting queries and filters mixed `Hoạt động gần đây` by item source; demo catalog and simulated Excel labels remain visible. | **FAIL** (blocked by B-03, B-04) |
| AC-08 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1, 5; Tasks Units 1, 5 (`AccessMeTests`, `access-permissions.spec.ts`) | Shared active-state grant union across multiple roles; revoking first role retains API and refreshed web access; revoking last role denies API access and updates web UI on next successful refresh without re-login. | **PASS** (backend & web verification scope aligned; pending resolution of shared blockers B-01–B-03) |
| AC-09 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–5; Tasks Units 1–5 (`AccessMeTests`, `AccessAdminReadTests`, `access-auth.spec.ts`, `access-admin.spec.ts`) | Unavailable `/api/access/me` or admin reads show safe loading/retry/sign-out states, withhold unverified protected content/actions, and never substitute demo or inferred account/role/grant data. | **FAIL** (blocked by B-01, B-02) |

## Blocking issues

### B-01 — `workflow-scope` and `before-state.manifest.json` omit Orval-generated client files
- **Return stage**: Stage 4 (Tasks)
- **Evidence**:
  - `tasks.md` Unit 2 authorizes `src/EYMManagement.Web/src/services/generated/` and requires regenerating the typed Orval client (`pnpm api:generate`) after adding the 4 new Access read endpoints.
  - `src/EYMManagement.Web/orval.config.mjs` writes to `src/services/generated/access/access.ts`, `src/services/generated/models/index.ts`, and generated model `.ts` files under `src/services/generated/models/`.
  - Neither `tasks.md`'s `workflow-scope` JSON block nor `before-state.manifest.json` includes any path under `src/EYMManagement.Web/src/services/generated/`.
  - `workflow/scripts/Verify-Workflow.ps1` (`Assert-Closure`, lines 581–593) enforces an exact 1:1 file match between `workflow-scope`, `before-state.manifest.json`, `after-state.manifest.json`, and the closure snapshot. Running `pnpm api:generate` during implementation would therefore put modified/new generated files outside authorized scope and fail Stage 8 Converge / `CheckClosure`.
- **Required fix**: List all generated client files under `src/EYMManagement.Web/src/services/generated/` that will be modified or added by `pnpm api:generate` in `tasks.md` `workflow-scope`, and regenerate `before-state.manifest.json`.

### B-02 — `src/EYMManagement.Web/vite.config.ts` is locked in `workflow.project.json` test paths while scheduled for Stage 7 implementation edits
- **Return stage**: Stage 4 (Tasks)
- **Evidence**:
  - `workflow.project.json` includes `"src/EYMManagement.Web/vite.config.ts"` in `testPathsByFeature["web-login-and-access"]`.
  - In Hard mode, Stage 6 (Test) runs `Verify-Workflow.ps1 LockTests`, freezing the SHA-256 of every file in `testPathsByFeature["web-login-and-access"]` before Stage 7 (Implement).
  - `tasks.md` Unit 2 (implementation) explicitly modifies `src/EYMManagement.Web/vite.config.ts` to add the `/api` dev proxy with upstream `3xx` rejection and log redaction.
  - Modifying `vite.config.ts` in Stage 7 will invalidate `test-lock.json` (`Verify-Workflow.ps1 CheckTestLock` will fail with `Locked test scope or content changed. Return to Test.`), violating Hard Stage 6/7 separation.
- **Required fix**: Remove `"src/EYMManagement.Web/vite.config.ts"` from `testPathsByFeature["web-login-and-access"]` in `workflow.project.json` (keeping `vitest.config.ts`, `playwright.config.ts`, `playwright.production.config.ts`, `tests`, `package.json`, `pnpm-lock.yaml`, `.nvmrc`, and `tsconfig.json`), update `before-state.manifest.json`, and re-freeze `handoff-checklist.md`.

### B-03 — Existing Playwright E2E regression strategy (`navigation.spec.ts`, `showcase-production.spec.ts`, `browser.ts`) has an unresolved feasibility conflict with tab-local memory-only authentication
- **Return stage**: Stage 3 (Analyze) and Stage 4 (Tasks)
- **Evidence**:
  - The locked command in `workflow.project.json` runs `pnpm --dir src/EYMManagement.Web test:acceptance` (all Playwright specs in `tests/e2e/`, including `navigation.spec.ts`, `dashboard.spec.ts`, `children.spec.ts`, etc.), and Unit 6 requires `pnpm --dir src/EYMManagement.Web verify`, which also runs `pnpm test:production` (`tests/e2e/showcase-production.spec.ts` against `vite preview`).
  - `analysis.md` states that *"an explicit test-mode/mocked `/api/access/me` fixture in Playwright will supply an authorized session while production code always requires real authentication."*
  - Two concrete feasibility defects exist:
    1. Under the approved tab-local memory-only session (`spec.business.en.md`: *"Full reload or opening an independent tab requires sign-in"*), `page.goto(path)` always starts signed out. Mocking `/api/access/me` alone cannot establish an authenticated session without either a forbidden production auth bypass or completing a mocked `/login` flow in `openApp()`.
    2. Even if `openApp()` signs in via mocked `/api/access/login` + `/api/access/me` and relies on post-login return redirection, `tests/e2e/navigation.spec.ts` (`openApp(page, "/unknown-foundation-route")` expecting `Không tìm thấy` 404 then clicking `Về tổng quan` -> `/`) and `tests/e2e/showcase-production.spec.ts` (`openApp(page, "/design-system")` against the production preview build expecting `Không tìm thấy` 404) conflict with `spec.technical.en.md` (*"Only a recognized internal route can be a post-login destination... An unrecognized destination falls back to home"*). Additionally, `observeBrowser()` in `tests/fixtures/browser.ts` currently fails on any `/api/*`, `fetch`, or `xhr` request. Neither `navigation.spec.ts` nor `showcase-production.spec.ts` is analyzed in `analysis.md` or accounted for in `tasks.md`.
- **Required fix**: Update `analysis.md` and `tasks.md` with a concrete, production-safe design for existing E2E suites (`openApp`/`observeBrowser` in `tests/fixtures/browser.ts`, plus the exact routing behavior for unknown routes `*` and `/design-system` in production builds so `navigation.spec.ts` and `showcase-production.spec.ts` pass without weakening production route protection or adding auth backdoors; add any E2E spec file that must be updated to `workflow-scope` if needed).

### B-04 — Dashboard mixed-activity scope omission and missing required verification cases in `tasks.md`
- **Return stage**: Stage 4 (Tasks)
- **Evidence**:
  - **Mixed-activity scope gap (AC-07)**: `spec.technical.en.md` requires *"Filter mixed activity by each item's source."* In the current codebase, `ActivityList()` in `src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx` accepts no props and renders untagged static `recentActivity` from `src/EYMManagement.Web/src/data/mocks/dashboardFixtures.ts`. Neither `DashboardWidgets.tsx` nor `dashboardFixtures.ts` is listed in `tasks.md` `workflow-scope` or `before-state.manifest.json`.
  - **Underspecified verification requirements in `tasks.md`**: Several explicit checks mandated by `spec.technical.en.md` ("Acceptance evidence") are missing from the unit verification specifications in `tasks.md`:
    - **AC-02 / AC-05**: `access-redirect.spec.ts` (Unit 2) must explicitly verify **both** the browser Fetch redirect rejection boundary **and** the Vite dev-proxy upstream `3xx` rejection boundary (including asserting no `Location` header is forwarded), covering both synthetic login POSTs and account-creation POSTs.
    - **AC-07**: Unit 5 verification does not require assertions that (a) an unauthorized leaf route starts zero resource queries, (b) unauthorized Dashboard widgets start zero summary queries before mount, (c) action callbacks reject unauthorized invocations (not just hidden buttons), and (d) mixed `Hoạt động gần đây` filters items by source.
    - **AC-06**: Units 1 and 4 verification do not explicitly cover verifying that `isAdministrator` remains independent of catalog grant revocations and that `GET /api/access/roles/{roleId}` returns that role's persisted grants rather than the viewing Administrator's effective grants.
    - **AC-03 / AC-05**: Units 3 and 4 verification do not explicitly assert that credentials never appear in URLs, storage, rendered errors, or caches, and that account/role search text stays out of client route URLs.
- **Required fix**: Add `src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx` and `src/EYMManagement.Web/src/data/mocks/dashboardFixtures.ts` (if modified for source-tagged activity filtering) to `tasks.md` `workflow-scope` and `before-state.manifest.json`, and explicitly add all missing behavioral verification requirements above to `tasks.md` Units 1–5 so Stage 6 QA locks complete, non-trivial tests.

## Summary verdict

**`Status: FAIL`** — Stages 1–2 (`spec.business.en.md`, `spec.technical.en.md`, `plan.en.md`, approvals, and existing QA lock isolation) are sound, and all 10 frozen input SHA-256 fingerprints match. However, blocking gaps **B-01** through **B-04** in Stage 3 (`analysis.md`) and Stage 4 (`tasks.md`, `workflow.project.json`, `before-state.manifest.json`) must be resolved and re-frozen before advancing to Stage 6 (Test).
