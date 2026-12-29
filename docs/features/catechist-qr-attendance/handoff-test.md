# Stage 6 test handoff for catechist QR attendance

- Feature: `catechist-qr-attendance`
- Workflow: Hard, Stage 6 (Test), Codex profile
- Author role: `senior-dev` (test author; no QA lock approved or replaced)
- Baseline revision: `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`
- Active checkout state: Preserved pending independent QA review. No production files or locked test files were modified in the active checkout. `CheckMode` returns `hard` / `test` (`legacy=False`), `CheckApprovals` exits `0`, and all 11 existing `CheckTestLock` checks exit `0`.
- Consolidated candidate overlay: `.artifacts/catechist-qr-test-candidate` (21 files; includes all 5 delta overrides from `.artifacts/catechist-qr-test-candidate-next` plus the Stage 6 fixes listed below)
- Rehearsal copy: `.artifacts/catechist-qr-test-rehearsal` (byte-preserving copy with all 21 overlay files applied and verified via `qr-overlay-All.json`)

## Test command and lock scope

Configured in `workflow.project.json` under `testCommandsByFeature["catechist-qr-attendance"]` and `testPathsByFeature["catechist-qr-attendance"]`:

- Command: `node scripts/verify-catechist-qr-attendance.mjs`
- Serial execution order in `scripts/verify-catechist-qr-attendance.mjs`:
  1. `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`
  2. `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts`
  3. `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts`
  4. `dotnet test tests/EYMManagement.Api.CatalogBulkDelete.Tests/EYMManagement.Api.CatalogBulkDelete.Tests.csproj --artifacts-path .artifacts`
  5. `pnpm test:acceptance` (or `corepack pnpm test:acceptance`) in `src/EYMManagement.Web`
  6. `pnpm build` in `src/EYMManagement.Web`
  7. `pnpm exec playwright test --config tests-qr-attendance/playwright.config.ts` in `src/EYMManagement.Web`
- Protected input scopes (17 entries):
  - `global.json`
  - `Directory.Build.props`
  - `scripts/verify-catechist-qr-attendance.mjs`
  - `tests/EYMManagement.Api.Tests`
  - `tests/EYMManagement.Api.LessonScheduling.Tests`
  - `tests/EYMManagement.Api.Pagination.Tests`
  - `tests/EYMManagement.Api.CatalogBulkDelete.Tests`
  - `src/EYMManagement.Web/tests`
  - `src/EYMManagement.Web/tests-qr-attendance`
  - `src/EYMManagement.Web/tests-cutover/https-fixture.mjs`
  - `src/EYMManagement.Web/package.json`
  - `src/EYMManagement.Web/pnpm-lock.yaml`
  - `src/EYMManagement.Web/.nvmrc`
  - `src/EYMManagement.Web/tsconfig.json`
  - `src/EYMManagement.Web/vite.config.ts`
  - `src/EYMManagement.Web/vitest.config.ts`
  - `src/EYMManagement.Web/playwright.config.ts`

## Delta merge, fixes, and QA feedback verification

All 5 delta override files from `.artifacts/catechist-qr-test-candidate-next` were merged onto `.artifacts/catechist-qr-test-candidate`, and three targeted Stage 6 fixes were applied before final rehearsal:

1. **Migration-history defect fixed (`LessonSchedulePersistenceTests.cs`)**: The earlier candidate updated `history.TakeLast(7)` to `history.TakeLast(8)` but omitted `"20261229000000_AddCatechistQrCodes"` from the expected array (leaving 7 expected items against 8 actual items). Appended `"20261229000000_AddCatechistQrCodes"` so the expected 8-item suffix matches the planned additive migration.
2. **Real SQL contention barriers verified and completed (`QrConcurrencyTests.cs`)**:
   - Already present from delta: real SQL barriers for `reissue` vs `scan` in both commit orders (`EYMManagement.Catalog.CatechistAttendance.Month.202612` app lock and `TR_QrTestHoldReplacement` trigger) and for `scan` waiting at month provisioning (both exact finish cutoff `08:30:00` -> `409 qr_lesson_unavailable` and live `QR_ATTENDANCE:SCAN` revocation -> `403 forbidden`).
   - Upgraded in this handoff: `Two_concurrent_issues_keep_one_code_and_two_scans_keep_one_attendance` and `Two_concurrent_reissues_leave_one_renderable_current_code_and_preserve_attendance` previously used bare `Task.WhenAll` without SQL barriers. Added `HoldCatechistLockAsync` (`SELECT 1 FROM dbo.Catechists WITH (UPDLOCK, HOLDLOCK) WHERE Id = @id`) + `WaitForBlockedCountAsync(..., 2, ...)` for `issue/issue` and `reissue/reissue`, and `HoldGateAsync("EYMManagement.Catalog.CatechistAttendance.Month.202612")` + leader-chain `WaitForBarrierAsync` for `scan/scan`, proving genuine concurrent SQL contention for all five race scenarios.
3. **Replay and offline behavior verified and completed (`qr-attendance.spec.ts`)**:
   - Already present from delta: `drop_after_upstream` on `POST .../scan` confirming upstream commit (`summary.total === 2`), no automatic retry (`posted().length === 2`), no false success sound (`soundStarts === 1`), followed by deliberate re-presentation returning `409 qr_already_checked_in` without a success sound; plus `hold_before_reply` combined with live `QR_ATTENDANCE:SCAN` revocation confirming camera tracks stop and the released stale response updates neither UI nor sound.
   - Added in this handoff: offline scanning check (`context.setOffline(true)` -> present code -> `requestfailed` -> clear code -> `context.setOffline(false)` -> confirm `posted().length` remains `3` and `soundStarts` remains `1`), verifying no background queue or replay on reconnect (AC-18).
4. **Zero/bigint allowances and Vietnam midnight (`QrScanTests.cs`)**: Verified present from delta (`Zero_and_bigint_allowances_preserve_inclusive_minutes_and_the_vietnam_date_boundary`).

### Remaining gaps and out-of-suite verification

QA should evaluate whether any of the following gaps require additional Stage 6 automation before lock approval or remain acceptable as Stage 7/8 rollout and manual evidence (see [test-intent.en.md](test-intent.en.md)):

- `422 export_capacity_exceeded` (8 MiB PDF cap, TC-03) is not automated in `QrLifecycleTests.cs`.
- `409 qr_reissue_requires_code` (reissue on an unissued catechist) is not automated in `QrLifecycleTests.cs`.
- `413` oversized QR JSON body (> 8 KiB) and `415` unsupported media type on QR endpoints are not automated.
- Digest-based scan succeeding while the QR certificate/ring is unavailable (TC-10) is not yet automated in `QrDeploymentTests.cs` (currently tests render/reissue `503 qr_render_unavailable` refusal and zero key creation).
- Browser UI checks for management workspace isolated-grant controls, reissue confirmation dialog cancellation without network request (AC-21), and account popup personal QR rendering/cleanup (AC-05/AC-06) are noted in `test-intent.en.md` as running-app verification rather than Playwright assertions.
- Protected-ring certificate rotation, backup restore comparison, and cross-version workbook import confirmation (WP6 / TC-10) require a built Stage 7 candidate alongside the baseline build.

## Finalized candidate overlay manifest (21 files)

All 21 files reside under `.artifacts/catechist-qr-test-candidate/<project-relative-path>` and are authorized in [before-state.json](before-state.json).

| Project-relative path | Overlay SHA-256 | Baseline state |
| --- | --- | --- |
| `scripts/verify-catechist-qr-attendance.mjs` | `73DABAF98445585574F56A7444907FCABCCF68D0500DF6A2B4BE28D07FDC10C0` | Addition |
| `src/EYMManagement.Web/package.json` | `0A68AA8959BC81B6ED812C38E83EEA18436F3451F8529E9547F81B069CEFBF32` | Modified (`jsqr: 1.4.0`) |
| `src/EYMManagement.Web/pnpm-lock.yaml` | `34B7D9B9AECE5D3802F2FD4B09245B67AB0266661C35370E119D16193A3485EC` | Modified (`jsqr: 1.4.0`) |
| `src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx` | `1764505E7A0AB1C7C66075A1E3D0624C59B9ECDC1173549F72604E5286DD532C` | Modified |
| `src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts` | `213202D9D562E70E8C42B5933F52786BA2C155E3E27874E7DB53904DD3D04A3F` | Modified |
| `src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts` | `940DB5C840F753EB0567A35C662B9AE2D3D252104256B8FDB568622F0E583B8E` | Addition |
| `src/EYMManagement.Web/tests-qr-attendance/playwright.config.ts` | `4DED90DD487DB1A9F905FABEA99C7246D4C484908F36ACC06C3AEFE6F10C4DA5` | Addition |
| `src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts` | `2B3E2B7E9F359753160F5051244E13E9531794E96FD3794508E3621995E975FD` | Addition |
| `src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts` | `63B6524A012D614B8105CDD484E62DCADCC60E49529A4011C789932875701F64` | Addition |
| `tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleContractTests.cs` | `F74729AAE90F134C9371B2B86AD08295FB1CBFC7380C7B8240EDA8669AF951D6` | Modified |
| `tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs` | `69F1DB3C04F9E7A16E8441856CEED5026AF859A0471C5668BB21CF7BB999BB3E` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs` | `DD893EE33B2959F4526E13B4D87F68F2EC0FAB4084F722F69A9A703A7F66FB5E` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` | `D742C0F3D7A5BDB839C3AEF12E7E5D228E45A29B37F8357208A2DF7EF1A51985` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs` | `1F3E1E5098B7794362238EE6503535F77DF020BFF6C3D0B95AC12DE27371B02D` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs` | `17EE120A4551D2FDF8B2A2EB8BD64B8A7B77EA778C790BDE92A45B96CE5E306F` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrAuthorizationTests.cs` | `AAB88FC219CC1AB071E0241785231FA71DB7AE4769C18D841813DD7D9EB8AA7E` | Addition |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs` | `CCB1CB8AED369ECB513A87434B4AB71EBFF58EC9A2871118ACA002E336C438C1` | Addition |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrDeploymentTests.cs` | `3A0F169B1DFBC6BCC8E213FD2E9691A2B2E8BAC073C4CE3BDA433E24D542C360` | Addition |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrLifecycleTests.cs` | `D3D8E1A5185729759E6EA371287E3FC7B4E92D251C2CD2810DCA7F18AF2F7825` | Addition |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrScanTests.cs` | `85947A6986DDFD86CEAFEAACC1AC406453C6D34DD5176B778C1D86EB838A7D18` | Addition |
| `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs` | `9C22A1DF0D6F78A5B95FECE2B24F75D790F53FA39C97965E27B98886725A3F65` | Modified |

## Rehearsal red evidence and expected causes

Executed in `.artifacts/catechist-qr-test-rehearsal` against baseline production code (`e4c62d78fb8c7c8d4d8bba077b80bf104b037796`) under PowerShell 7.7.1:

| Suite / command | Exit | Observed outcome | Expected baseline cause | Log file and SHA-256 |
| --- | --- | --- | --- | --- |
| `EYMManagement.Api.LessonScheduling.Tests` | `1` | 3 failed, 17 passed (20 total) | `LessonSchedulePersistenceTests` (x2) expects `20261229000000_AddCatechistQrCodes` in the 8-item migration suffix; `LessonScheduleContractTests.Live_schedule_pages_filter_and_sort_before_slicing_and_preserve_cancelled_details` gets `400 BadRequest` because `earlyAttendanceMinutesText` / live filters are not yet implemented. 17 existing tests remain green. | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-final-rehearsal/lesson-scheduling.log` (`747FEB4A3FCA7EF682C97CC3EA9183656A5F5AE5F39F674B79AA0944FEC44B40`) |
| `EYMManagement.Api.Tests` (`CatechistQrAttendance` filter) | `1` | 17 failed, 0 passed (17 total) | All 5 QR test classes (`QrAuthorizationTests`, `QrLifecycleTests`, `QrScanTests`, `QrConcurrencyTests`, `QrDeploymentTests`) compile and fail red because the 5 QR permission pairs (`CATECHIST_QR:*`, `QR_ATTENDANCE:SCAN`) and QR endpoints do not exist at baseline (`404 resource_not_found` on grant assignment or empty pair query). | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-final-rehearsal/api-qr-attendance.log` (`F5A75A799B7CB17144C03DCB99A1603B56480ED3CFAFD9BE326A74DB05A84BBF`) |
| `EYMManagement.Api.Pagination.Tests` | `0` | 0 failed, 18 passed (18 total) | Unchanged regression suite; already-correct baseline behavior. | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-final-rehearsal/pagination.log` (`3F524C565B04ED320F0BF0248305190E0D16F11D1C5FD2CBD32B62BEC19DCA52`) |
| `EYMManagement.Api.CatalogBulkDelete.Tests` | `0` | 0 failed, 23 passed (23 total) | Unchanged regression suite; already-correct baseline behavior. | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-final-rehearsal/bulk-delete.log` (`1421348BA38141FD53C8EC6741514734A043C394A578201D3B15F5EABCF95109`) |
| `EYMManagement.Api.SessionLifecycle.Tests` (prior owner run) | `0` | 0 failed, 30 passed (30 total) | Unchanged regression suite (`retire-legacy-access-login` lock command). | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-owner-runs/retire-legacy-access-login.log` (`F183D30D98706705B63643924C2CBE168F53B488678115F34F42A19598E80F34`) |
| `EYMManagement.Api.Tests` full run (prior owner run, unchanged modified existing tests) | `1` | Expected red failures in modified vocabulary/migration tests | Modified `PersistenceTests`, `AccessMigrationTests`, `AttendancePersistenceTests`, `PermissionTests`, and `ChildExcelPermissionTests` fail red expecting 10 functions, 10 actions, 42 pairs, and `20261229000000_AddCatechistQrCodes` while preserving the 23 bootstrap grants. | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-owner-runs/account-catechist-and-year-access.log` (`1C5DF138CF3A2FB710CB3C4A75221E29409364A59A335AB1A69895404BD47B6C`) |
| Web `vitest` (`attendance-schedules-workspace.test.tsx`, `dashboard.test.tsx`) | `1` | 1 failed, 7 passed (8 total) | `keeps demo rows out of a failed API read and loads saved rows on retry` fails red because baseline `AttendanceSchedulesWorkspace` still renders demo data (`Dữ liệu mẫu`) instead of calling the live API and showing a retry button. Existing 7 assertions pass. | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-web-components.log` (`026A81016C3129701D4AC0F7682E1F056980A35363518F6BE7FDB6507A1708B7`) |
| Web Playwright `tests/e2e/attendance-schedules.spec.ts` | `1` | 1 failed (1 total) | Fails red immediately after `page.reload()` (`row /Lịch thay thế tháng 3/` not found) because baseline registration uses in-memory demo state rather than persisted API reads/writes. | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-web-schedule-diagnostic.log` (`C1F36F3452D557762B49CEEB7E190352B0B25D16F1E90B0E9A93B93F5FB0252E`) |
| Web Playwright `tests-qr-attendance/playwright.config.ts` | `1` | 2 failed, 0 passed (2 total) | Both authenticated browser tests compile and launch against the disposable HTTPS fixture, then fail red with `404` when granting `CATECHIST_QR:ISSUE` / `QR_ATTENDANCE:SCAN` (absent at baseline). | `.artifacts/catechist-qr-test-rehearsal/.artifacts/qr-final-rehearsal/web-qr-browser.log` (`1CFA11CE9F79A3B21F51211B6FC2620E57DEBC050EEF32A57E197F0C176517A7`) |

## Prior lock owner implications

17 of the 21 candidate files overlap 10 of the 11 existing saved QA locks (only `assign-catechist-to-account` is unaffected). Applying this candidate to the active checkout will fail `CheckTestLock` for these 10 owners until their owning QA approves replacement locks and archives the previous records:

| Existing lock owner | Overlapping candidate paths (count) | Nature of change |
| --- | --- | --- |
| `account-catechist-and-year-access` | 10 paths under `tests/EYMManagement.Api.Tests/` (`AccessMigrationTests.cs`, `PersistenceTests.cs`, `AttendancePersistenceTests.cs`, `PermissionTests.cs`, `ChildExcelPermissionTests.cs`, plus 5 new `CatechistQrAttendance/*` files) | Vocabulary counts (8->10, 7->10, 37->42; 23 grants preserved), migration history append, 5 new QR test files |
| `catalog-excel-openapi-followup` | Same 10 paths under `tests/EYMManagement.Api.Tests/` | Same as above (lock scope covers `tests/EYMManagement.Api.Tests`) |
| `catechist-attendance` | Same 10 paths under `tests/EYMManagement.Api.Tests/` | Same as above |
| `catechist-classroom-excel` | Same 10 paths under `tests/EYMManagement.Api.Tests/` | Same as above |
| `excel-import-export` | Same 10 paths under `tests/EYMManagement.Api.Tests/` | Same as above |
| `jwt-identity` | Same 10 paths under `tests/EYMManagement.Api.Tests/` | Same as above |
| `current-academic-year` | 12 paths (same 10 under `EYMManagement.Api.Tests` + `LessonScheduleContractTests.cs`, `LessonSchedulePersistenceTests.cs`) | Same as above + schedule live-read/allowance assertions and 8-item migration suffix |
| `lesson-scheduling` | 2 paths (`LessonScheduleContractTests.cs`, `LessonSchedulePersistenceTests.cs`) | Schedule live-read/allowance assertions and 8-item migration suffix |
| `retire-legacy-access-login` | 3 paths (`AccessMigrationTests.cs`, `src/EYMManagement.Web/package.json`, `src/EYMManagement.Web/pnpm-lock.yaml`) | Vocabulary count update + `jsqr@1.4.0` dependency |
| `web-login-and-access` | 5 paths (`package.json`, `pnpm-lock.yaml`, `attendance-schedules-workspace.test.tsx`, `attendance-schedules.spec.ts`, `tests/fixtures/attendanceSchedulesApi.ts`) | `jsqr@1.4.0` + API-shaped schedule regression fixture and reload/retry assertions |

## Blockers before Stage 7 implementation

1. **Independent QA approval of the candidate and `LockTests`**: An independent `qa-test-engineer` must review this handoff, the 21 overlay files in `.artifacts/catechist-qr-test-candidate`, and the rehearsal red evidence, and explicitly approve the Stage 6 test baseline before the coordinator overlays the files into the active checkout and records `LockTests` for `catechist-qr-attendance`.
2. **Owning QA replacement of the 10 overlapping locks**: Because the candidate modifies/adds 17 paths covered by 10 existing locks, those 10 locks must be reviewed and replaced with archived originals before Stage 7 implementation begins.
3. **Unrelated untracked file**: `src/EYMManagement.Web/tsconfig.tsbuildinfo` remains untracked in the active checkout (outside feature scope; untouched).
