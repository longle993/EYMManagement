Status: PASS

# Checklist report — web-login-and-access (Round 2)

- **Stage**: 5 (Checklist — Round 2) · **Mode**: Hard · **Role**: `qa-test-engineer`
- **Feature ID**: `web-login-and-access`
- **Checkout**: `D:\LongLe\Code\EYMManagement` (branch `frontend-foundation`)
- **Coordinator chat**: Thread `6a95daf7-48b1-44d4-8c70-320cc68d60af` (Antigravity conversation `d9a9f08b-3914-4df3-9853-1c73ae9f17c0`)
- **Prior Checklist round**: `docs/features/web-login-and-access/checklist-report-round-1.md` (Antigravity conversation `064ceaef-98db-4222-9b70-928f40b88bba`)
- **Checklist chat (Round 2)**: Fresh project chat (Antigravity conversation `44e1e0ea-38e4-4ac8-91ea-d952c5b23c7a`)
- **Review date**: `2026-12-25`

## Input fingerprint verification

All 11 frozen English inputs listed in `docs/features/web-login-and-access/handoff-checklist.md` were independently hashed via `Get-FileHash -Algorithm SHA256` and matched:

| Path | Verified SHA-256 | Match |
| --- | --- | --- |
| `docs/features/web-login-and-access/spec.business.en.md` | `89DCF56C5980D2A69EE27B7ACDCD3CB602ADFD06AEE02AA988A7713F43470267` | PASS |
| `docs/features/web-login-and-access/spec.technical.en.md` | `3E0DF40A38418689DF78AC8970F0F99AFBDE7E47F209A95DE400BB28E13724BD` | PASS |
| `docs/features/web-login-and-access/plan.en.md` | `6CE72EBF242D421F44FCA68727F8600611E7DEDFE5AF4271510757FD1527D4B2` | PASS |
| `docs/features/web-login-and-access/approval-business.json` | `C913B5C8FC8DF5D98E401BBE8D5C1384BCDDE6D7FAA4DDE521592D7D9805AD68` | PASS |
| `docs/features/web-login-and-access/approval-plan.json` | `3185754AFB6D81B1214711F481BEED0BD7F8337EB501D3399CBD7E33C65AE4FA` | PASS |
| `docs/features/web-login-and-access/analysis.md` | `46AA0EBDC8B6DCB520BA53198427ED6ADC18DB57DFF9B661C8CC4FD8F21A2C49` | PASS |
| `docs/features/web-login-and-access/tasks.md` | `A501B9B05C178128E658EC9421AA24337DFB6FEB5AED0E6D6406D41428B8E129` | PASS |
| `docs/features/web-login-and-access/workflow.json` | `528D623C7DC92781CDAF1A350C3FC59011B92EDB5B643B8C88D8CD257F141157` | PASS |
| `docs/features/web-login-and-access/before-state.manifest.json` | `FE48F3C35BCFCB6F695371D0070259AD8115780F0E65DE5DAAACEAD5FA9B2B35` | PASS |
| `workflow.project.json` | `384368152D791257433E0CFBED8F2DF1914305A188DCFE34D88D80F4924A01A8` | PASS |
| `docs/features/web-login-and-access/checklist-report-round-1.md` | `F7EC2A0FD89E7384F33ADE5B6B8D539437A702AE431FAAD3811F51CF432488B3` | PASS |

## Workflow, manifest, and existing QA test lock verification

Executed with portable `pwsh.exe` (`C:\Users\Admin\AppData\Local\Temp\eym-dropdown-verifier-a2a07846-a050-4159-bfe3-ca984f7edcba\pwsh.exe`) against `workflow/scripts/Verify-Workflow.ps1`:

- `CheckApprovals web-login-and-access`: **PASS** (`exit=0`)
- `CheckMode web-login-and-access`: **PASS** (`mode=hard`, `phase=checklist`, `legacy=False`, `exit=0`)
- Existing QA test lock isolation (`CheckTestLock`):
  - `catalog-excel-openapi-followup`: **PASS** (`exit=0`)
  - `catechist-classroom-excel`: **PASS** (`exit=0`)
  - `excel-import-export`: **PASS** (`exit=0`)
  - `jwt-identity`: **PASS** (`exit=0`)
  - `lesson-scheduling`: **PASS** (`exit=0`)
- `tasks.md` `workflow-scope` vs. `before-state.manifest.json`: exact 1:1 match (`75` paths, `0` duplicates, `0` missing/extra entries, and `0` hash mismatches against the current working tree).
- `workflow.project.json` `testPathsByFeature["web-login-and-access"]` overlap check: only the 19 Stage 6 test paths (`tests/EYMManagement.Api.Tests/WebAccess/*` and `src/EYMManagement.Web/tests/*`) fall under locked test paths; zero Stage 7 implementation files (including `src/EYMManagement.Web/vite.config.ts`) are locked.

## Resolution of Round 1 blocking issues (`B-01` through `B-04`)

| ID | Summary | Verification in Round 2 | Status |
| --- | --- | --- | --- |
| B-01 | `workflow-scope` and `before-state.manifest.json` omitted Orval-generated client files | All 11 Orval-generated Access files under `src/EYMManagement.Web/src/services/generated/` (`access/access.ts`, `models/index.ts`, and the 9 new DTO/query-param model files) are listed in `tasks.md` Unit 2, `workflow-scope`, and `before-state.manifest.json` with deterministic C# DTO names (`AccessMeResponse`, `AccessPermissionDto`, `AccessRoleSummaryDto`, `AccessRoleDetailDto`, `AccessUserSummaryDto`). | **RESOLVED** |
| B-02 | `src/EYMManagement.Web/vite.config.ts` was locked in `workflow.project.json` while scheduled for Stage 7 edits | Removed `"src/EYMManagement.Web/vite.config.ts"` from `workflow.project.json` `testPathsByFeature["web-login-and-access"]` while preserving `frontend-foundation` unchanged. Updated `workflow.project.json` hash is recorded in `before-state.manifest.json`. Zero implementation files overlap with locked test paths. | **RESOLVED** |
| B-03 | Existing Playwright E2E regression strategy conflicted with tab-local memory-only authentication | `analysis.md` and `tasks.md` Unit 5 specify a production-safe strategy with zero production auth backdoors: Vitest injects authorized `WebAccessSession` via test composition (`render.tsx`); Playwright (`browser.ts`) allows stubbed `/api/access/*` in `observeBrowser()`, authenticates through the real Vietnamese `/login` form in `openApp()`, handles reloads via `reloadApp()` in `children.spec.ts`/`classrooms.spec.ts`/`catechist-assignments.spec.ts`, tests signed-in unknown-route 404 via in-app navigation in `navigation.spec.ts` (preserving signed-out fallback to `/`), and tests production `/design-system` isolation in `showcase-production.spec.ts`. All 5 E2E specs are in `workflow-scope` and `before-state.manifest.json`. | **RESOLVED** |
| B-04 | Dashboard mixed-activity scope omission and missing verification cases in `tasks.md` | `DashboardWidgets.tsx` and `dashboardFixtures.ts` are added to `analysis.md`, `tasks.md` Unit 5, `workflow-scope`, and `before-state.manifest.json` for source-tagged mixed activity filtering. All missing checks from `spec.technical.en.md` are now explicitly mandated in `tasks.md` Units 1–5 (both browser Fetch and Vite dev-proxy 307/308 rejection with no forwarded `Location` for login & account-creation POSTs; zero resource/summary queries before mount; unauthorized action callback rejection; `isAdministrator` independence from catalog revocations; target role persisted grants vs. viewing Admin grants; credentials absent from URLs/storage/errors/caches; search text absent from client URLs). | **RESOLVED** |

No new blocking gaps were introduced.

## Criterion coverage table (`AC-01` through `AC-09`)

| ID | Source | Plan / Task coverage | Behavior to verify | Result |
| --- | --- | --- | --- | --- |
| AC-01 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–3, 5; Tasks Units 1–3, 5 (`AccessMeTests`, `access-session.test.ts`, `access-auth.spec.ts`, `access-permissions.spec.ts`) | Successful login + `/api/access/me` admission; permitted deep-link restoration; forbidden deep-link denial + home link; unrecognized return destination fallback to `/`; zero-role account safe home with sign-out. | **PASS** |
| AC-02 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 2–3; Tasks Units 2–3 (`access-service.test.ts`, `login-page.test.tsx`, `access-redirect.spec.ts`, `access-auth.spec.ts`) | Missing-field validation; identical generic Vietnamese rejection for unknown/inactive/locked/wrong-password; retryable temporary failure; double-submit suppression; 307/308 redirect rejection at both browser Fetch and Vite dev-proxy boundaries for synthetic login and account-creation POSTs with zero request/body at redirect receiver and no forwarded `Location`. | **PASS** |
| AC-03 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 3, 5; Tasks Units 3, 5 (`access-session.test.ts`, `access-auth.spec.ts`) | Memory-only per-tab bearer; expiry via conservative deadline; reload/new-tab requires sign-in; Back and late responses from superseded generation reveal no protected state; authenticated `401` ends session while `403` retains session; credentials/tokens absent from URLs, `localStorage`/`sessionStorage`, rendered errors, and caches. | **PASS** |
| AC-04 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–2, 4; Tasks Units 1–2, 4 (`AccessAdminReadTests`, `admin-accounts.test.tsx`, `admin-roles.test.tsx`, `access-admin.spec.ts`) | `Quản trị` menu and `/admin/accounts`, `/admin/roles` accessible only to current `isAdministrator`; non-admin (even with catalog grants) denied both UI and API reads/writes before handler lookup; `Cache-Control: no-store` on all Access responses including 401/403/404. | **PASS** |
| AC-05 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–2, 4; Tasks Units 1–2, 4 (`AccessAdminReadTests`, `admin-accounts.test.tsx`, `access-admin.spec.ts`) | Server-backed user/role search and paging (search text absent from client route URLs); new account starts with zero roles; case-insensitive duplicate rejection; separate confirmed role assignment by resolved name; idempotent re-assignment; passwords cleared on submit/unmount and absent from results/URLs/lists/caches. | **PASS** |
| AC-06 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–2, 4; Tasks Units 1–2, 4 (`AccessAdminReadTests`, `admin-roles.test.tsx`, `access-admin.spec.ts`) | Role creation with case-insensitive uniqueness; role detail displays authoritative `supportedPermissions` and target role's persisted `grantedPermissions` (never viewing Admin's effective grants); committed grant/revoke persists across reload/re-login; timeout/ambiguous write locks role read-only across role/route changes for session generation even after old-state and delayed-commit reads; `isAdministrator` remains independent of catalog grant revocations. | **PASS** |
| AC-07 | `spec.business.en.md`, `spec.technical.en.md` | Plan Unit 5; Tasks Unit 5 (`dashboard.test.tsx`, `access-permissions.spec.ts`, existing E2E regressions) | Exact `PermissionKey` gating for navigation, route admission, toolbar controls, AND action callbacks across all 7 catalog workspaces; unauthorized leaf starts zero resource queries; Dashboard gates widgets before mounting summary queries and filters mixed `Hoạt động gần đây` by item source; demo catalog and simulated Excel labels remain visible. | **PASS** |
| AC-08 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1, 5; Tasks Units 1, 5 (`AccessMeTests`, `access-permissions.spec.ts`) | Shared active-state grant union across multiple roles; revoking first role retains API and refreshed web access; revoking last role denies API access and updates web UI on next successful refresh without re-login. | **PASS** |
| AC-09 | `spec.business.en.md`, `spec.technical.en.md` | Plan Units 1–5; Tasks Units 1–5 (`AccessMeTests`, `AccessAdminReadTests`, `access-auth.spec.ts`, `access-admin.spec.ts`) | Unavailable `/api/access/me` or admin reads show safe loading/retry/sign-out states, withhold unverified protected content/actions, and never substitute demo or inferred account/role/grant data. | **PASS** |

## Summary verdict

**`Status: PASS`** — All 11 frozen input SHA-256 fingerprints match, `Verify-Workflow.ps1` `CheckApprovals` and `CheckMode` pass, all 5 prior QA test locks remain intact, `workflow-scope` and `before-state.manifest.json` match 1:1 with zero mismatches, and all 4 blocking issues from Round 1 (`B-01` through `B-04`) are completely resolved with zero new blocking gaps. Feature `web-login-and-access` is ready to advance to Stage 6 (Test).
