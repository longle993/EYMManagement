# Implementation plan for catechist QR attendance

[Approved business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md)

## What this release delivers

1. Staff find catechists, issue missing codes, replace a code after confirmation and export PNG or named PDF copies. A linked account can display its own current code.
2. Schedule registration and the scanner use the same saved lessons. Dashboard integration stays deferred. The operator chooses a lesson only when more than one check-in window is open.
3. A confirmed scan creates an ordinary attendance record. The camera stays open for the next person and the list below it counts each person once. Reissuing a QR code cannot reset attendance.

The proposed operational limits are 100 selected people per batch, 8 MiB per generated PDF, 10 recent attendees on screen and a five-second lesson refresh while the attendance page is open. These settings can be changed during plan review. Printing and redisplay across deployments require a backed-up QR-only key ring shared by API replicas. Camera access requires a secure browser context.

## Approach

Both design candidates were reviewed. The coordinator and independent design judge selected the opaque token and shared SQL attendance store. The alternative used a signed handle and a separate scan adapter, adding a persistent signing dependency and duplicating transaction setup. Its declarative authorization idea is included as a named roster policy outside Catalog.

Application commands and queries define the use cases. `SqlCatechistAttendanceStore` owns scan persistence and shares the attendance insert with manual creation. QR management owns the code table, lifecycle and document rendering. Registration uses the existing schedule writer and generated occurrence records. The Web adds two QR features and changes the existing registration service to the live API.

| Work package | Changes and dependencies | Contracts | Verification |
|---|---|---|---|
| WP1. Authorization and migration | Add QR keys in Application Access, use existing bootstrap with 23 original grants, add the Access roster policy and EF migration/model for one code per catechist. Verify the incoming `HasAnyGrantAsync` contract before composing the policy. | TC-01, TC-02, TC-10 | Migrate a clean and an existing database, assert seeds and unchanged grants, exact route metadata, cascade and deletion guards. |
| WP2. Code lifecycle and distribution | After WP1, add Application Catalog QR contracts and handlers, Infrastructure QR SQL store and rendering, Access self routes and Catalog management routes. Use a single export read snapshot and wire the protected key ring. | TC-02, TC-03, TC-04, TC-10 | Run issuance and reissue fault cases, linking/unlinking, restart, scannable document, mixed PDF and privacy tests. |
| WP3. Live schedule registration | Extend the Application, API and Infrastructure LessonSchedules list/detail contract. Preserve the writer, times, allowances and persisted occurrences. Connect `features/attendance-schedules` after WP5 generates the client. | TC-05 | SQL Server schedule and pagination regressions, then authenticated registration for recurring save, reload, edit, cancel, navigation and retry. |
| WP4. QR occurrence reads and attendance | After WP1 and WP2 storage interfaces, add shared Vietnam window rules, QR lessons and summary queries, and a scan command through the existing attendance store. Reuse the shared schedule gate, parent lock, monthly storage and audit insert. Keep this independent of registration UI development. | TC-06, TC-07, TC-08, TC-10 | Fixed-time boundary, concurrency and storage tests on SQL Server, including first monthly provision and scan/manual interactions. |
| WP5. Generated client and guarded Web flows | Export from the Development API after WP2–WP4 routes stabilize. Use generated services for roster, registration, personal QR and attendance. Add feature-owned routes and wire current grants through `AccessBoundary`, `WorkspaceLayout`, `accessSession.admit`, navigation, and login return path checks. Connect the account popup via layout data and callbacks. | TC-01, TC-03, TC-04, TC-05, TC-06, TC-08, TC-09, TC-10 | OpenAPI drift check, access/selection UI tests and live Chromium with fake camera and a real account session. |
| WP6. Deployment and compatibility | Package the migration, pinned packages, font license and protected key configuration. Exercise existing database upgrade, previous application rollback and same-key redeployment. | TC-01, TC-02, TC-03, TC-05, TC-07, TC-10 | Disposable database rollout rehearsal and a renderer restart with a previously issued code. |

## Acceptance trace

| Criterion | Contracts and packages | Evidence to produce |
|---|---|---|
| AC-01 | TC-01, TC-10 · WP1, WP5 | Exercise every action with each isolated grant, scan-only, no grant, administrator without an explicit grant and no session. Check menu, direct URL, return path and raw API. |
| AC-02 | TC-02 · WP1, WP2 | Issue one and issue a batch with an unlinked, unassigned catechist. Repeat and confirm that the originally rendered token still decodes identically. |
| AC-03 | TC-03 · WP2, WP5 | Decode single PNG and QR from printable PDF alongside the correct Vietnamese text. Verify unchanged code rows and no implicit issuance. |
| AC-04 | TC-02, TC-03, TC-10 · WP2, WP4, WP6 | Compare old and new copies, reject the old copy after commit, inject a known rollback and verify the current token still works. Restart with the shared protected ring. |
| AC-05 | TC-04, TC-10 · WP2, WP5 | Link two accounts to different catechists. Exercise replacement, unlink and own-code-only access without QR grants. Confirm the detached code is still valid for a scanner. |
| AC-06 | TC-04 · WP2, WP5 | Verify linked unissued and unlinked API states, corresponding account-menu states and failed image access. |
| AC-07 | TC-02, TC-07, TC-10 · WP1, WP2, WP4 | Delete via single and bulk paths, verify cascade and an unusable-token response. Verify existing assignments, links and attendance still prevent deletion. |
| AC-08 | TC-05 · WP3, WP4, WP5 | Save recurrence and reopen it, then edit or cancel when allowed. Verify that the QR list follows committed occurrences and existing scheduling constraints. |
| AC-09 | TC-06 · WP4, WP5 | March 1 clock, today through March 8, exclusion of March 9, cancelled and finished entries, and deterministic current-first order. |
| AC-10 | TC-06, TC-07 · WP4 | Test 07:44, 07:45, 08:10 and 08:11 with the example allowances, zero allowances, fractional times and maximum bigint allowances. |
| AC-11 | TC-06, TC-07 · WP4 | Test 08:29, exact finish, prior date and midnight. Release a blocked scan only after opening, finishing or the date boundary and verify the new sample governs. |
| AC-12 | TC-06, TC-09 · WP4, WP5 | No camera with zero windows, direct opening with one, required selection with two touching lessons whose allowances overlap. Verify selected occurrence throughout. |
| AC-13 | TC-07, TC-08, TC-09 · WP4, WP5 | Sign in as an operator and scan a real server-generated QR frame. Verify monthly persistence, actor, server time, name, sound, summary refresh and readiness. |
| AC-14 | TC-07 · WP4 | Existing manual row blocks a scan. Competing scans create one record. Manual entry at a distinct second or outside the scan window still follows manual rules. |
| AC-15 | TC-07 · WP4 | Delete one of several records and then the last. Verify refusal followed by success in the same open window. |
| AC-16 | TC-01, TC-06, TC-07, TC-09, TC-10 · WP1, WP2, WP4, WP5 | Compare safe malformed, unknown, replaced and deleted outcomes. Revoke access, cancel or edit a selected lesson after opening it and verify there is no unintended write, success or leaked identity. |
| AC-17 | TC-09 · WP5 | Test denied camera, hardware failure, retry, late camera acquisition, close and route exit. Assert all tracks stop and stale responses have no effect. |
| AC-18 | TC-07, TC-09, TC-10 · WP4, WP5 | Lose connectivity and drop a committed response. Verify absence of a queue and success feedback, then verify retry cannot insert another row. |
| AC-19 | TC-01, TC-08 · WP1, WP4, WP5 | Seed manual and QR records with repeated catechists and multiple lessons. Check each person's latest time, distinct total, order, the empty summary and denial without scan. |
| AC-20 | TC-02, TC-07, TC-10 · WP1, WP2, WP4 | Control separate SQL connections to prove concurrent issue, reissue/reissue, and scan/reissue in both commit orders. Keep earlier check-ins and validate exactly one current code. |
| AC-21 | TC-01, TC-02, TC-03 · WP1, WP2, WP5 | Search and filter by issuance status, operate with distinct grants, cancel reissue confirmation, inspect mixed PDF skips and all-skipped no-file result. |
| AC-22 | TC-05 · WP3, WP5 | Use saved schedules across multiple pages with search, status, sorts and details. Preserve occurrence precision and cancellation history. Force a read failure and verify retry with no demo data. |
| AC-23 | TC-01, TC-06, TC-09 · WP1, WP4, WP5 | Open another window while scanning, then close the selected window or revoke scan. Verify selection remains pinned until the camera stops and no other lesson is selected automatically. |

## Test strategy and feasibility

Use the .NET 10 SDK and isolated SQL Server LocalDB as documented by the API. For race tests, use separate SQL connections, explicit transaction barriers and a controllable `TimeProvider`. Assert committed rows and audit fields for both normal and ambiguous transport outcomes. Cover contention at the schedule gate, the catechist lock and first monthly provisioning. Exercise the production read paths for roster, exports, self access and summary. Capture sanitized error bodies and logs. Seed only disposable accounts, codes, certificates and data. [API runbook](../../../src/EYMManagement.Api/README.md)

Use the established browser integration fixture pattern from the Web cutover for a dedicated QR suite. Start a freshly built Development API on a disposable SQL database and expose the app and proxied API under one HTTPS test origin. Sign in with normal test credentials and separately seeded role grants. In Chromium supply a fake capture stream containing an image decoded from a server-issued PNG. Where failure cases require control, hold or drop an authenticated response after the real server handler, or use an explicit camera failure test double. Verify actual media track cleanup and one success signal. Use component tests for table and dialog behavior that does not require real camera frames. [Web runbook](../../../src/EYMManagement.Web/README.md)

Proposed QA lock entry is `node scripts/verify-catechist-qr-attendance.mjs`. At Test, create and freeze a small runner using the existing fixture pattern. It executes the API acceptance suite, LessonScheduling, Pagination, CatalogBulkDelete, frontend acceptance and the authenticated QR browser suite serially. Failure stops the runner with the failing exit code. Record coverage and failing baseline evidence before QA approves the lock. Include the selected projects, fixtures, scripts, test-only media input generation, runner configuration and shared manifests in the lock scope, following existing generated-output exclusions. These commands are planned and have no execution result in this Plan.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.CatalogBulkDelete.Tests/EYMManagement.Api.CatalogBulkDelete.Tests.csproj --artifacts-path .artifacts
pnpm --dir src/EYMManagement.Web test:acceptance
pnpm --dir src/EYMManagement.Web exec playwright test --config tests-qr-attendance/playwright.config.ts
pnpm --dir src/EYMManagement.Web verify
```

The dedicated browser command runs with disposable integration fixture settings supplied by the runner. Set `EYM_API_BASE_URL` to the isolated Development API and run `pnpm --dir src/EYMManagement.Web api:export`, `api:generate` and `api:check` from the same checkout. Verify the generated snapshot against the live API and keep generator-owned files machine-generated. [OpenAPI runbook](../../../src/EYMManagement.Web/openapi/README.md)

### Existing checkout and test locks

Grounding verified the current source, including pending account/catechist-link and year-access edits. The local Graphify index located schedule paths but predates the attendance store. Source inspection confirmed the shared schedule gate and catechist PK lock, monthly storage and the dirty-tree `HasAnyGrantAsync` and link paths. Tasks must fingerprint the actual baseline for every affected path, preserve unrelated edits and confirm that the pending account-link/OR reader changes are present in the deployed base. If those changes are absent, bring in their approved versions through their owning feature before this feature integrates them.

Existing assertions with the old 8 functions, 7 actions or 37 pairs include `AccessMigrationTests`, `CatechistAttendance/AttendancePersistenceTests`, `CatechistClassroomExcel/PermissionTests` and `Children/Import/ChildExcelPermissionTests`. Update affected count assertions to verify the five exact new pairs and prove the 23 bootstrap grants persist. Treat `package.json`, `pnpm-lock.yaml`, these suites, and any shared fixtures or runner inputs as potentially locked. Freeze approved test-input changes with QA before touching existing locked roots. Run applicable `CheckTestLock` commands before shared-input changes. QA owns replacement locks and their baseline evidence.

Preflight reported an existing `retire-legacy-access-login` lock mismatch in `tests/EYMManagement.Api.Cutover.Tests/CutoverCatalogTests.cs`. Its checkout has CRLF line endings and the locked bytes use LF. In-memory LF normalization reproduces the recorded SHA-256. Verify the same finding, coordinate exact-byte restoration at the appropriate gate, and rerun `CheckTestLock` before changing shared inputs. The overlapping lock includes the two web manifests and `AccessMigrationTests.cs`. Any intentional changes to those fingerprints require QA reapproval.

## Rollout and recovery

1. Rehearse the additive EF migration and idempotent permission startup against a disposable copy with schedules, attendance, QR-unaware roles and linked accounts. Preserve existing account and attendance FKs, the per-second constraint and existing migration history. The code table starts empty and needs no backfill. If the reference index gains a catechist key, keep the schedule/date prefix. Use the installed SQL Server compatibility level and verify the migration with existing monthly partitions.
2. Provision the separate QR-only ring with certificate protection enabled from the first key. Verify encrypted key persistence, restore from independent backups, then issue on one replica and view/export on a restarted replica. Rotate the certificate and verify both older and newer codes. Exercise failed configuration and key loss, including an attempted import-ring reuse. Require safe failure of code writes and rendering without affecting digest-based scans or workbook imports.
3. Rehearse the upgrade and rollback on the same isolated database. Keep the original import provider, directory and application name unchanged across versions. Use a valid disposable workbook and the same authorized actor, within preview validity. Preview with the old API and confirm on the new one. Preview a different workbook on the new API, roll back and confirm on the old one. Verify the exact imported rows each time. Reinstall the new version, restore the QR-only ring and confirm the same issued code still renders and scans. Require these checks before releasing the API and migration, then the Web. Grant only the designated staff actions.
4. For application rollback, redeploy the previous Web and API pair and retain the additive migration, current QR data and exact encryption material for redeploy. Existing monthly records remain ordinary attendance. Confirm startup behavior with the older API during rehearsal. Database downgrade is a separate operator decision because dropping the QR table invalidates issued codes. Prefer a forward fix or restore the authorized database and associated key material together when recovery requires it.

The coordinator runs `PreviewPlan` for the exact English pair and records the independent Tech Lead decision and requested user approval before dependent work. Analyze, Tasks, Checklist, test lock and implementation follow their Hard gates.
