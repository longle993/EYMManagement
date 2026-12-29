Status: APPROVED

# Independent Stage 6 QA Test Baseline Review for `catechist-qr-attendance`

- **Feature**: `catechist-qr-attendance`
- **Workflow**: Hard, Stage 6 (Test), Codex profile
- **Review role**: Independent `qa-test-engineer` (`.codex/agents/qa-test-engineer.toml`)
- **Reviewer identity**: Independent review sub-agent in Antigravity harness (Gemini Neon Medium), conversation `f3edaf0f-12b5-4ec1-b943-85c1ab4ba562`, distinct from the coordinator (`56140dce-67ad-4375-90d1-6eef2434a87c`), the `senior-dev` test author, and the Checklist chat (`mcp:launch:eed933419d698adbd46ef37c9f05dfd8cd3691f56d890d034a3ce9504d3e896c`)
- **Reviewed frozen handoff**: `docs/features/catechist-qr-attendance/handoff-test.md` (SHA-256 `39AF749EC33A8C46F0AE0752003823B6D50C0464E963D30911B4C5D3E9A6D020`)
- **Baseline Git revision**: `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`
- **Active checkout mutation**: This review file (`docs/features/catechist-qr-attendance/test-review.en.md`) only. No source, test, lock, config, original handoff, or Git history was modified.

## Verdict

**APPROVED** for Stage 6 test baseline lock (`catechist-qr-attendance`) and for owning QA replacement of all **10** overlapping prior locks, **strictly and exclusively against the exact `PreviewTests` digests listed below** (bound to `-Evidence docs/features/catechist-qr-attendance/handoff-test.md` and the exact 21-file overlay).

- **New Test lock approved (1)**: `catechist-qr-attendance`
- **Overlapping prior lock replacements approved (10)**: `account-catechist-and-year-access`, `catalog-excel-openapi-followup`, `catechist-attendance`, `catechist-classroom-excel`, `current-academic-year`, `excel-import-export`, `jwt-identity`, `lesson-scheduling`, `retire-legacy-access-login`, `web-login-and-access`
- **Prior lock unaffected (1)**: `assign-catechist-to-account` (passes `CheckTestLock` with exit `0` on the overlay-applied rehearsal copy; do not replace)

Any change to any of the 21 overlay files, `workflow.project.json`, or the `-Evidence` file invalidates the corresponding digest and requires a fresh `PreviewTests` and independent QA re-approval.

---

## 1. Input integrity and scope verification

1. **Frozen handoff and baseline**: Verified `docs/features/catechist-qr-attendance/handoff-test.md` SHA-256 `39AF749EC33A8C46F0AE0752003823B6D50C0464E963D30911B4C5D3E9A6D020` and active checkout `HEAD` = `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`.
2. **21-file overlay and rehearsal parity**: Verified all 21 candidate files in `.artifacts/catechist-qr-test-candidate` and `.artifacts/catechist-qr-test-rehearsal` against the handoff manifest (`0 / 21` mismatches). Verified line-ending preservation across all modified files (`pnpm-lock.yaml`, `LessonSchedulePersistenceTests.cs`, `PersistenceTests.cs`, `AttendancePersistenceTests.cs` remain CRLF; `package.json`, `AccessMigrationTests.cs`, `PermissionTests.cs`, `ChildExcelPermissionTests.cs`, `LessonScheduleContractTests.cs`, `attendance-schedules-workspace.test.tsx` remain LF; `attendance-schedules.spec.ts` retains its baseline EOL pattern).
3. **`workflow.project.json` test command and lock scope**:
   - SHA-256 `7BED5604A9D02479A3AD66AF8256BB016CC61891BD67EA2EED14E2FB14B89AC7` matches byte-for-byte between the active checkout and `.artifacts/catechist-qr-test-rehearsal`.
   - Note for Converge traceability: since Checklist (`20EB39715CD79A724AD8F3F37C8F40606F7DFA129C8D341BE4B649A7532FD7C9`, 16 entries), `testPathsByFeature["catechist-qr-attendance"]` added `src/EYMManagement.Web/tests-cutover/https-fixture.mjs` as its 17th entry. Direct inspection of `https-fixture.mjs` confirms it uses only Node built-in modules (`crypto`, `fs`, `https`, `net`, `os`, `path`, `child_process`, `url`) with no external local imports outside the 17 locked entries. This strengthens lock integrity.
   - `scripts/verify-catechist-qr-attendance.mjs` executes the 7 planned steps serially (4 `dotnet test` suites with `--artifacts-path .artifacts`, `pnpm test:acceptance`, `pnpm build`, and `pnpm exec playwright test --config tests-qr-attendance/playwright.config.ts`) and propagates the first non-zero exit code.
4. **Lock status before and after overlay**:
   - Active checkout: `CheckTestLock` exited `0` for all 11 existing locks.
   - Rehearsal copy (with 21 overlay files applied): `CheckTestLock` exited `0` for `assign-catechist-to-account` and exited `1` (`Locked test scope or content changed. Return to Test.`) for the exact 10 overlapping owners.

---

## 2. Candidate quality, determinism, and behavior coverage review

All three Stage 6 fixes reported in `handoff-test.md` were directly inspected in the overlay source and confirmed sound:

1. **Migration history (`LessonSchedulePersistenceTests.cs`, `PersistenceTests.cs`)**:
   - `LessonSchedulePersistenceTests.cs` now appends `"20261229000000_AddCatechistQrCodes"` and compares against `history.TakeLast(8)`.
   - `PersistenceTests.CatalogMigrations` appends `"20261229000000_AddCatechistQrCodes"` while preserving all 11 prior migration IDs in order.
2. **Vocabulary and bootstrap invariants (`AccessMigrationTests.cs`, `AttendancePersistenceTests.cs`, `CatechistClassroomExcel/PermissionTests.cs`, `ChildExcelPermissionTests.cs`)**:
   - Strictly updates counts (`8 -> 10` functions, `7 -> 10` actions, `37 -> 42` pairs), narrows `IMPORT`/`EXPORT` workbook queries to `f.Code IN ('CATECHIST','CHILD','CLASS')`, updates `ChildExcelPermissionTests` delete count from `6` to `7` (including `CATECHIST_QR:EXPORT`), and preserves all `23` bootstrap grants.
3. **SQL contention determinism (`QrConcurrencyTests.cs`)**:
   - Verified against `AttendanceMonthStorage.cs` (`EYMManagement.Catalog.CatechistAttendance.Month.{month}`) and `SqlCatechistAttendanceStore.cs` (`dbo.Catechists WITH (UPDLOCK, HOLDLOCK, INDEX(PK_Catechists))`).
   - All five concurrency races use real SQL Server lock barriers (`sp_getapplock`, `UPDLOCK, HOLDLOCK`, `TR_QrTestHoldReplacement`, and `sys.dm_exec_requests` waiter observation) rather than timing-dependent `Task.WhenAll`:
     - `reissue` vs `scan` in both commit orders (`scanFirst=true` and `scanFirst=false`)
     - `issue` vs `issue` (both blocked on `HoldCatechistLockAsync` via `WaitForBlockedCountAsync(..., 2, ...)`)
     - `scan` vs `scan` (leader blocked on `Month.202612`, follower blocked on leader's catechist PK lock)
     - `reissue` vs `reissue` (both blocked on `HoldCatechistLockAsync`)
     - `scan` waiting at month provisioning with both exact finish cutoff (`08:30:00` -> `409 qr_lesson_unavailable`) and live `QR_ATTENDANCE:SCAN` revocation (`403 forbidden`), asserting `0` `AttendanceReferences` and `0` `AttendanceMonths`.
4. **Authorization, lifecycle, scan boundaries, and summary (`QrAuthorizationTests.cs`, `QrLifecycleTests.cs`, `QrScanTests.cs`, `QrDeploymentTests.cs`)**:
   - `QrAuthorizationTests.cs` tests anonymous `401`, plain member `403`, admin without QR grants `403`, each isolated grant opening only its own action, `CatechistQrRoster` 4-grant OR policy, `Cache-Control: no-store` on all sensitive responses, and exact 5 seeded pairs with 23 bootstrap grants.
   - `QrLifecycleTests.cs` covers batch issue (`issued` + `failed/not_found`), repeat skip, PNG view/export parity (`catechist-qr.png`), mixed PDF skips (`unissued`, `not_found`), all-skipped null PDF, zero DB writes on export, Vietnamese `đ`/`d` roster search, reissue isolation, self QR (`unlinked`/`unissued`/`ready`, two linked accounts, own-code-only, reissue propagation, unlink leaving code valid), and single/bulk delete cascade.
   - `QrScanTests.cs` covers minute boundaries (`07:44:59.9999999`, `07:45:00`, `08:10:59.9999999`, `08:11:00`, `09:00:00`), `+07:00` offset, SQL `CheckedInAt`/`CreatedAt`/`UpdatedAt`/`CreatedBy`/`UpdatedBy`, zero and `long.MaxValue` allowances, Vietnam midnight boundary, 7-day horizon excluding finished/cancelled/day-9, touching windows, manual duplicate blocking until last record deletion, equivalent `qr_code_unusable` without identity leakage, and AC-19/TC-08 summary (12 distinct attendees, repeated manual record, neighboring occurrence, 10th/11th tie at `07:50:10` broken by `SqlGuid`, repeat read stability, empty state, and `403` denial).
   - `QrDeploymentTests.cs` verifies replica restart (`AllowInitializeKeyRing=false`), absent certificate refusal (`503 qr_render_unavailable`), empty ring refusal with zero key file creation, and restored ring parity.
5. **Browser & Web regression determinism (`qr-attendance.spec.ts`, `qrFixture.ts`, `attendance-schedules-workspace.test.tsx`, `attendance-schedules.spec.ts`, `attendanceSchedulesApi.ts`)**:
   - `qrFixture.ts` provisions disposable OpenSSL PFX + key ring, restores env vars and deletes temp files in `finally`, decodes server-issued PNG and native Chromium PDF viewer screenshot with `jsQR`, verifies copied Vietnamese name from the PDF, intercepts Web Audio / `HTMLAudioElement` starts, and tests denied and delayed (`pending: true`) camera acquisition with `MediaStreamTrack.readyState` assertions.
   - `qr-attendance.spec.ts` verifies `drop_after_upstream` (no automatic retry, no false sound, deliberate re-presentation `409 qr_already_checked_in`), offline scanning (`setOffline(true)` -> `requestfailed` -> reconnect with no background queue/replay), and `hold_before_reply` + live `QR_ATTENDANCE:SCAN` revocation (tracks stop, released stale response updates neither UI nor sound).
   - Adapted schedule workspace tests preserve all prior cutoff, conflict, cancellation, slot-release, detail, keyboard, viewport (768/1024/1440/375px), and long-timer (`> 2^31-1 ms`) coverage while verifying failed-read retry without demo rows, reload persistence, and independent Dashboard demo projection.

### Non-blocking observations

1. **Stale/truncated `account-catechist-and-year-access.log` in handoff (resolved by independent QA run below)**: The handoff cited `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-owner-runs/account-catechist-and-year-access.log`, which was captured before the 5 delta overrides / Stage 6 fixes (still contained pre-delta `Scan_waiting_at_month_provision_cannot_commit_after_exact_finish` and lacked `Two_concurrent_reissues...` and `Zero_and_bigint_allowances...`) and ended abruptly at `06:39.86` without a final test summary. In addition, `node scripts/verify-catechist-qr-attendance.mjs` and the full Web Vitest suite had not been run on the finalized 21-file overlay. Both were executed read-only in `.artifacts/catechist-qr-test-rehearsal` during this QA review (Section 4), closing the evidence gap without mutating any candidate file.
2. **Setup-only red in `qr-attendance.spec.ts` test 2 (`AC-08 and AC-22`)**: Test 2 grants `QR_ATTENDANCE:SCAN` to its `live-registration` user even though test 2 only exercises `/attendance-schedules` and never navigates to `/qr-attendance`. At baseline this causes test 2 to fail in `createScopedUser` (`404` granting `QR_ATTENDANCE:SCAN`) rather than on the live schedule save. This is non-blocking because: (a) test 2 would also fail red on baseline `/attendance-schedules` (demo state never issues `POST /api/catalog/lesson-schedules`), (b) live schedule persistence red is independently proven by `attendance-schedules-workspace.test.tsx` and `attendance-schedules.spec.ts`, and (c) once `QR_ATTENDANCE:SCAN` exists in Stage 7, test 2 exercises the full create/reload/edit/cancel/reload flow against the real API and SQL database.

---

## 3. Explicit QA decisions on remaining gaps

| Gap (from `handoff-test.md` / `test-intent.en.md`) | QA Decision | Rationale and required later verification |
| --- | --- | --- |
| `422 export_capacity_exceeded` (8 MiB PDF cap, TC-03) | **Defer to Stage 7/8** (non-blocking) | Generating an >8 MiB QR PDF in integration tests is disproportionately expensive; verify via unit/config-bound test or targeted check in Stage 7 implementation and Stage 8 Converge. |
| `409 qr_reissue_requires_code` (reissue on existing unissued catechist, TC-02/AC-04) | **Defer to Stage 7/8** (non-blocking) | `404 resource_not_found` on missing catechist and valid reissue replacement are covered; verify `409 qr_reissue_requires_code` explicitly during Stage 7/8 verification. |
| `413` oversized QR JSON body (>8 KiB) and `415` unsupported media type | **Defer to Stage 7/8** (non-blocking) | Standard endpoint request-limit/media-type guardrails; verify in Stage 7 implementation evidence and Stage 8 Converge. |
| Digest-based `POST .../scan` succeeding while QR certificate/ring is unavailable (TC-10) | **Defer to Stage 7/8 rollout rehearsal** (non-blocking) | `QrDeploymentTests.cs` already verifies `503 qr_render_unavailable` and zero key mutation on missing cert / empty ring; `test-intent.en.md` explicitly assigns digest-valid scan during key loss to Stage 7/8 rollout rehearsal. |
| Browser UI checks for management workspace isolated-grant controls, reissue confirmation cancel without network request (AC-21), and account popup personal QR rendering/cleanup (AC-05/AC-06) | **Defer to Stage 7/8 running-app verification** (non-blocking) | Backend API behavior is fully automated (`QrAuthorizationTests`, `QrLifecycleTests`); UI-only checks match the Checklist-approved `test-intent.en.md` split and must be verified in Stage 7/8. |
| Protected-ring certificate rotation, backup restore comparison, and cross-version workbook import confirmation (WP6 / TC-10) | **Defer to Stage 7/8 rollout rehearsal** (mandatory later) | Requires a built Stage 7 candidate alongside baseline `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`; cannot be executed at Stage 6. |

---

## 4. Verified execution evidence (rehearsal copy `.artifacts/catechist-qr-test-rehearsal`)

All 9 handoff rehearsal log hashes matched (`0 / 9` mismatches). To establish fresh, complete, non-stale evidence on the finalized 21-file overlay (including the exact locked feature command and full Web Vitest suite), independent QA executed two read-only verification runs in `.artifacts/catechist-qr-test-rehearsal`:

| Command (executed in `.artifacts/catechist-qr-test-rehearsal`) | Observed exit | Outcome | Expected baseline cause | Evidence source |
| --- | --- | --- | --- | --- |
| `node scripts/verify-catechist-qr-attendance.mjs` *(exact locked command for `catechist-qr-attendance`; Step 1 runs full `EYMManagement.Api.Tests`)* | `1` | **33 failed, 802 passed, 0 skipped (835 total, 7m 41s)**; stops at Step 1 | All 33 failures are expected baseline red: **17** new `CatechistQrAttendance` tests (`QrAuthorizationTests` 2, `QrLifecycleTests` 3, `QrScanTests` 5, `QrConcurrencyTests` 6, `QrDeploymentTests` 1) + **16** vocabulary/migration-history tests (`AccessMigrationTests` 5, `AttendancePersistenceTests` 2, `PersistenceTests` 1, `AccountCatechistLinkPersistenceTests` 2, `SqlServerConfigurationTests` 1, `ChildrenAndCatechistsPersistenceTests` 2, `CatechistClassroomExcel.PermissionTests` 1, `ChildExcelPermissionTests` 2). All **802** remaining tests pass (including `WebAccess.*`, both `catalog-excel-openapi-followup` OpenAPI tests, and all unaffected acceptance suites). | Independent QA run; scratch log SHA-256 `7DC362713E424A780C5DE523297DF0876480FCFA3C8DDCC47131B5F04AE8635D` |
| `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts` *(Step 2 & `lesson-scheduling` locked command)* | `1` | **3 failed, 17 passed (20 total)** | `LessonSchedulePersistenceTests` (x2) expects `20261229000000_AddCatechistQrCodes` in 8-item suffix; `LessonScheduleContractTests.Live_schedule_pages_filter_and_sort_before_slicing_and_preserve_cancelled_details` gets `400` because live filters/text allowances are unimplemented at baseline. | Handoff final rehearsal log (`747FEB4A3FCA7EF682C97CC3EA9183656A5F5AE5F39F674B79AA0944FEC44B40`) |
| `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` *(Step 3)* | `0` | **0 failed, 18 passed (18 total)** | Already-correct baseline regression suite. | Handoff final rehearsal log (`3F524C565B04ED320F0BF0248305190E0D16F11D1C5FD2CBD32B62BEC19DCA52`) |
| `dotnet test tests/EYMManagement.Api.CatalogBulkDelete.Tests/EYMManagement.Api.CatalogBulkDelete.Tests.csproj --artifacts-path .artifacts` *(Step 4)* | `0` | **0 failed, 23 passed (23 total)** | Already-correct baseline regression suite. | Handoff final rehearsal log (`1421348BA38141FD53C8EC6741514734A043C394A578201D3B15F5EABCF95109`) |
| `dotnet test tests/EYMManagement.Api.SessionLifecycle.Tests/EYMManagement.Api.SessionLifecycle.Tests.csproj --artifacts-path .artifacts` *(`retire-legacy-access-login` locked command)* | `0` | **0 failed, 30 passed (30 total)** | Already-correct baseline regression suite. | Handoff owner log (`F183D30D98706705B63643924C2CBE168F53B488678115F34F42A19598E80F34`) |
| `pnpm exec vitest run` in `src/EYMManagement.Web` *(Step 5 unit/component half)* | `1` | **1 failed, 138 passed (139 total across 33 files)** | Only `attendance-schedules-workspace.test.tsx > keeps demo rows out of a failed API read and loads saved rows on retry` fails red because baseline renders demo data instead of calling live API with retry. All 138 other unit/component tests pass. | Independent QA run (`task-65`) |
| `pnpm exec playwright test tests/e2e/attendance-schedules.spec.ts` in `src/EYMManagement.Web` *(Step 5 e2e modified spec)* | `1` | **1 failed (1 total)** | Fails after `page.reload()` (`row /Lịch thay thế tháng 3/` not found) because baseline uses in-memory demo state instead of persisted API reads/writes. | Handoff diagnostic log (`C1F36F3452D557762B49CEEB7E190352B0B25D16F1E90B0E9A93B93F5FB0252E`) |
| `pnpm build` in `src/EYMManagement.Web` *(Step 6)* | `0` | **Built cleanly** | Production bundle builds with `jsqr@1.4.0`. | Rehearsal build log (`qr-web-build.log`) |
| `pnpm exec playwright test --config tests-qr-attendance/playwright.config.ts` in `src/EYMManagement.Web` *(Step 7)* | `1` | **2 failed, 0 passed (2 total)** | Both authenticated browser tests compile and launch against the disposable HTTPS fixture, failing red on `404` when granting `CATECHIST_QR:ISSUE` / `QR_ATTENDANCE:SCAN` (absent at baseline). | Handoff final rehearsal log (`1CFA11CE9F79A3B21F51211B6FC2620E57DEBC050EEF32A57E197F0C176517A7`) |

Post-run `PreviewTests` on `.artifacts/catechist-qr-test-rehearsal` returned the exact same digest (`12B5A9DDA3C35AB7595444CDC5BBF17581D8D32428EBA1844C4FB7ABB21B047F`), confirming zero mutation of protected inputs during test execution.

---

## 5. `PreviewTests` inspection and fingerprinted approval matrix

### How `Verify-Workflow.ps1 PreviewTests` computes candidate digests

In `workflow/scripts/Verify-Workflow.ps1`, `PreviewTests`:
1. Verifies `approval-business.json` and `approval-plan.json` for `<FeatureId>`.
2. Requires an English `-Evidence` file and hashes it (`evidence = { path, sha256 }`).
3. Computes `inputs = { command, scopes, files, excludedDirectories }` from `workflow.project.json` (`testCommandsByFeature` / `testCommand`, `testPathsByFeature` / `testPaths`, and `testExclude` defaults `bin, obj, TestResults, node_modules, __pycache__, .pytest_cache`).
4. Hashes canonical sorted JSON of `{ evidence, documents, inputs }` with SHA-256.
5. On `LockTests`, an existing `docs/features/<FeatureId>/test-lock.json` requires a non-blank `-Reason` and a **new** `-Reference` distinct from the previous lock's `reference` and all archived records; `Save-PreviousRecord` automatically archives the prior lock to `docs/features/<FeatureId>/test-lock-history/<SHA256(PREVIOUS_REF_UPPER)>.json`.

### Command template used to generate and verify all 11 digests in `.artifacts/catechist-qr-test-rehearsal`

```powershell
& "$env:TEMP/eym-workflow-pwsh/v7.7.1/pwsh.exe" -NoProfile -File workflow/scripts/Verify-Workflow.ps1 PreviewTests <FeatureId> -ProjectRoot .artifacts/catechist-qr-test-rehearsal -Evidence docs/features/catechist-qr-attendance/handoff-test.md
```

Every invocation exited `0` and produced the exact digest below.

### A. New Test lock (explicit QA approval)

| Feature | Lock type | `-Evidence` | Approved `PreviewTests` Digest | Locked command |
| --- | --- | --- | --- | --- |
| `catechist-qr-attendance` | **New Test lock** | `docs/features/catechist-qr-attendance/handoff-test.md` (`39AF749E...A6D020`) | `12B5A9DDA3C35AB7595444CDC5BBF17581D8D32428EBA1844C4FB7ABB21B047F` | `node scripts/verify-catechist-qr-attendance.mjs` |

### B. Prior overlapping locks (explicit owning QA replacement approvals & archival mapping)

All 10 overlapping locks below are **approved for replacement** against their exact `PreviewTests` digest with `-Evidence docs/features/catechist-qr-attendance/handoff-test.md`. When running `LockTests`, supply a **fresh** `-Reference` referencing this QA review (`docs/features/catechist-qr-attendance/test-review.en.md` / conversation `f3edaf0f-12b5-4ec1-b943-85c1ab4ba562`) and a `-Reason` noting Stage 6 `catechist-qr-attendance` additive vocabulary, migration history, schedule live-read, and QR test baseline updates. `Verify-Workflow.ps1 LockTests` will archive each prior `test-lock.json` under `docs/features/<feature>/test-lock-history/`.

| Existing lock owner | Overlapping paths | Prior `reviewedDigest` (to be archived) | Prior `reference` (must not be reused) | Approved replacement `PreviewTests` Digest (`-Evidence docs/features/catechist-qr-attendance/handoff-test.md`) | Owner command outcome on finalized rehearsal |
| --- | --- | --- | --- | --- | --- |
| `account-catechist-and-year-access` | 10 paths under `tests/EYMManagement.Api.Tests/` | `6BADB7E53529E34D2EEE45BD8885919C5A67EDEF9E55C04052AC3D1E44447BDB` | `t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ae522e424-c882-4086-8856-8622a4853449%3Adelegate-task%3Ab54b0bda-eb5e-4fc5-9355-660c5f02ba81` | `CC06DEE931CE5B7D0485AEB9D877FC0D071B4819CF01038A1D7EE70BB9965ECA` | Exit `1` (33 expected red / 802 green) via full `EYMManagement.Api.Tests` |
| `catalog-excel-openapi-followup` | 10 paths under `tests/EYMManagement.Api.Tests/Acceptance/` | `2B01C070224A06F943661A2D8DFF01DA819C6AADB90C464FD206BE90696C6302` | `Independent Standard QA approval thread:delegated-task:command%3Amcp%3Ac2ad115f-c443-4cb7-8c69-66f27e6b1ef9%3Adelegate-task%3A292eecb2-c963-4ee1-a87d-46b36c3247ae` | `C835E65A4A56D6DF8D8D74264A558A56CBF839138F111217D568A3EC0A9A33DC` | Both targeted OpenAPI tests passed inside full `EYMManagement.Api.Tests` (0 failures) |
| `catechist-attendance` | 10 paths under `tests/EYMManagement.Api.Tests/Acceptance/` | `9404AF8953C44F3EB9F0D01248A26EAECA37629AA18B38C815A32577FA31F1DC` | `Independent Standard QA approval thread:delegated-task:command%3Amcp%3Ac2ad115f-c443-4cb7-8c69-66f27e6b1ef9%3Adelegate-task%3A292eecb2-c963-4ee1-a87d-46b36c3247ae` | `3F9737839B3A75C17844372DB74F39480D3A6CA2D034FF1DDC91A354151F4073` | Exit `1` (33 expected red / 802 green; all unaffected attendance tests green) via full `EYMManagement.Api.Tests` |
| `catechist-classroom-excel` | 10 paths under `tests/EYMManagement.Api.Tests/Acceptance/` | `6D20215ED01F3BB72DD96D84B38E35199C9229DD6DB8E497AF86112C6B0D80F7` | `Independent Standard QA approval thread:delegated-task:command%3Amcp%3Ac2ad115f-c443-4cb7-8c69-66f27e6b1ef9%3Adelegate-task%3A292eecb2-c963-4ee1-a87d-46b36c3247ae` | `3152ECE16A33DFD2A1D051CC330FB289A2AC8A31F18DE94AF20F99FC0E83ABC4` | Expected red in `PermissionTests.Startup_adds_four_workbook_pairs_without_default_grants` (42 pairs); all other `CatechistClassroomExcel.*` tests passed |
| `current-academic-year` | 12 paths (`EYMManagement.Api.Tests` 10 + `LessonScheduling.Tests` 2) | `21EEB700B44F2C572DE0475A6F12B8DE726548045243998722ABF5FBEE5D7E0F` | `thread:delegated-task:command%3Amcp%3A3343672c-abb2-4242-8b16-a05c249ef6fc%3Adelegate-task%3A177aa9ea-b97e-4e10-a14a-8b96ea4cdd2f independent Standard QA approval for current-academic-year overlapping test lock` | `8B977E56D1DABBA43356D193A71ABADE8B5867B8D8DE4F40A9CFBEEE415AB4C9` | Exit `1` (33 expected red / 802 green) via full `EYMManagement.Api.Tests`; `LessonScheduling.Tests` 3 expected red / 17 green; `Pagination.Tests` 18/18 green |
| `excel-import-export` | 10 paths under `tests/EYMManagement.Api.Tests/Acceptance/` | `2D08C66488D8B7CCB98BE50EE152FA626CE3ACE0CE12C857FE7FBF7D80394A55` | `Independent Standard QA approval thread:delegated-task:command%3Amcp%3Ac2ad115f-c443-4cb7-8c69-66f27e6b1ef9%3Adelegate-task%3A292eecb2-c963-4ee1-a87d-46b36c3247ae` | `A6511278802D4EB02ED8BA0D7E658D006120383A574AE4C720F85C5ADAA262EF` | Expected red only in `ChildExcelPermissionTests` (2), `AccessMigrationTests` (5), `PersistenceTests` (1), `ChildrenAndCatechistsPersistenceTests` (2), `SqlServerConfigurationTests` (1); all other import/export tests passed |
| `jwt-identity` | 10 paths under `tests/EYMManagement.Api.Tests/Acceptance/` | `1FF24F0177FE2FE1A5A5310E4BC5309495CC27A2D97CB5709B484A8E73E01E4D` | `Independent Standard QA approval thread:delegated-task:command%3Amcp%3Ac2ad115f-c443-4cb7-8c69-66f27e6b1ef9%3Adelegate-task%3A292eecb2-c963-4ee1-a87d-46b36c3247ae` | `9EE89C61FA3EE36F3F4895116E9C2A28205A586899BFB4F51C17EB9B0793B922` | Expected red only in `AccessMigrationTests` (5), `PersistenceTests` (1), `ChildrenAndCatechistsPersistenceTests` (2), `SqlServerConfigurationTests` (1), `ChildExcelPermissionTests` (2); all JWT/Identity/Auth/HTTP contract tests passed |
| `lesson-scheduling` | 2 paths (`LessonScheduleContractTests.cs`, `LessonSchedulePersistenceTests.cs`) | `DE3266AC1A618D3CC6D0067F84CEF0B88ECE4EA1793933DB3D19CA80D4E6C066` | `/root/legacy_test_qa explicit fixture replacement approval` | `5E6A30C6E764AE1821B526093F656B7D35731336D2ACD279983FCA7E702AE002` | Exit `1` (3 expected red / 17 green, 20 total) |
| `retire-legacy-access-login` | 3 paths (`AccessMigrationTests.cs`, `package.json`, `pnpm-lock.yaml`) | `DEEA43F381B0B8CD33B929848AAB321242CA4813AA08C0382239ADA627C5466C` | `Independent Standard QA approval in Codex context 01a2c195-060f-7512-a75e-20ed04c0fa8e` | `A15C5E84D995574D917AD2C71288E2C686654389ED2751C004C3253190C7CDE6` | Exit `0` (30 passed, 0 failed) via `EYMManagement.Api.SessionLifecycle.Tests` |
| `web-login-and-access` | 5 paths (`package.json`, `pnpm-lock.yaml`, `attendance-schedules-workspace.test.tsx`, `attendance-schedules.spec.ts`, `tests/fixtures/attendanceSchedulesApi.ts`) | `C6A3552FDFE6F53F7915106F87BECE8D4F7E24A7F8F08E8914F6F7EAC6B4DA4C` | `t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa46a9183-6761-4c69-9d83-9fc81d854f55%3Adelegate-task%3A06c8ffa6-112a-4ea9-a63b-95bf2e123c05` | `BDE79BC505D5961FEDF227CD0DAF292A69115ADA8AC24169299E2EB123651D87` | All `WebAccess.*` API tests passed; Vitest 138/139 passed (1 expected red); Playwright `attendance-schedules.spec.ts` expected red on reload persistence |

### C. Prior lock unaffected (no replacement required)

- **`assign-catechist-to-account`**: `CheckTestLock` exits `0` in both the active checkout and `.artifacts/catechist-qr-test-rehearsal` (digest `2CEC0FF1CE671980C0252EA65416047AFE5471836C829C61C7853EEA4386BC05`). None of the 21 candidate files intersect its locked scopes. Note that its runtime test `AccountCatechistLinkPersistenceTests` fails red at baseline only because it imports `PersistenceTests.CatalogMigrations` (expected until `20261229000000_AddCatechistQrCodes` is implemented in Stage 7).

---

## 6. Coordinator handoff instructions for Stage 6 lock recording

1. Apply the exact 21 overlay files from `.artifacts/catechist-qr-test-candidate` to the active checkout (byte-preserving, without altering line endings or `docs/features/catechist-qr-attendance/handoff-test.md`).
2. Re-run `PreviewTests` on the active checkout for `catechist-qr-attendance` and each of the 10 overlapping features with `-Evidence docs/features/catechist-qr-attendance/handoff-test.md` and confirm every digest matches Section 5 exactly.
3. Run `LockTests` for `catechist-qr-attendance` (new lock) and for each of the 10 overlapping features (replacements with fresh `-Reference` and explicit `-Reason`), verifying each prior lock is archived under `docs/features/<feature>/test-lock-history/`.
4. Run `CheckApprovals catechist-qr-attendance` and `CheckTestLock` across all 12 locks (11 prior + `catechist-qr-attendance`) and confirm all exit `0` before starting Stage 7 implementation.
