# Catechist QR attendance tasks

Use the approved business and technical specifications, the implementation plan, and [impact analysis](analysis.md). Advance to executable Test work after independent Checklist passes. QA reviews overlapping protected inputs and approves the baseline before production implementation.

| ID and dependency | Scope | Criteria and observable verification |
|---|---|---|
| T01 · WP1 | Extend `Application/Access/CatalogPermissionKeys.cs`, API authorization and Access roster route registration. Add additive QR entity mapping, migration and updated EF snapshot under Infrastructure persistence. | AC-01, AC-07, AC-20, AC-21. Start fresh and upgrade an existing disposable database. Verify five exact pairs, unchanged bootstrap grants, route authority, parent key restrictions and cascade. No implicit QR privilege for administrators. |
| T02 · WP2, after T01 | QR Application handlers, API Access and Catalog adapters and Infrastructure QR lifecycle/rendering directories. Wire their dependency registration and QR-only protector. Keep the existing import provider identity and configuration. Include font asset and license with rendering. | AC-01–AC-07, AC-16, AC-20, AC-21. Test bulk issue repeat and partial failures; verify atomic replacement, single-statement self and PDF reads, named printable QR, file limit, safe errors, and expiry-free validity. Compare decoded codes and stored rows. |
| T03 · WP3, after approval of affected test paths | Extend the existing Application, API and SQL LessonSchedules read contracts and exact alternate allowance writes in those feature paths. Preserve the authoritative schedule writer. | AC-08, AC-09, AC-22. Verify existing and extended API selection, count and sort, exact times and allowances, session count and earliest generated lesson, reserved characters, malformed input and old-client create/update. |
| T04 · WP4, after T01/T02 | Add QR occurrence, summary and scan under the Application/Infrastructure attendance areas and QR Catalog API. Implement scan sharing the existing `SqlCatechistAttendanceStore` transaction primitives and map the QR problems in the API. | AC-01, AC-04, AC-07, AC-09–AC-16, AC-18–AC-20, AC-23. Use controlled SQL barriers to prove both commit orders and all waits affecting timestamp or grants. Verify ordinary storage, actor, local and UTC times, rollback, duplicate and deletion semantics. |
| T05 · WP5, after T02–T04 endpoints | Regenerate OpenAPI and Orval outputs. Add Web pages and feature-owned QR flows, current grant admission/navigation, account popup and scanner lifecycle. Replace the schedule controller's demo read/write dependency with its generated-client service. | AC-01, AC-03–AC-06, AC-08, AC-09, AC-12, AC-13, AC-16–AC-19, AC-21–AC-23. Verify API drift and real authenticated Chromium with fake camera emitting server-issued PNG. Verify dialog cancellation, pinned lesson, visibility, one confirmed success cue, uncertain network response, access loss and resource cleanup. |
| T06 · WP6, after T01–T05 | Package the protected ring configuration, dependency pins, migration and rollback runbook; capture rollout evidence. | AC-01–AC-05, AC-07, AC-08, AC-13, AC-16, AC-20, AC-22. Rehearse isolated database upgrade, restart and rotation, prior application rollback and redeploy. Prove cross-version import confirmation and effect of backup restore. |

## Test-owned paths and sequencing

Use the planned runner `scripts/verify-catechist-qr-attendance.mjs`, dedicated API tests under `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/`, schedule tests under `tests/EYMManagement.Api.LessonScheduling.Tests/` and an authenticated browser suite under `src/EYMManagement.Web/tests-qr-attendance/`. Register the new feature's lock command and exact inputs in `workflow.project.json`. Reuse the disposable SQL/API and browser fixtures from the existing suites. The runner executes the API acceptance, LessonScheduling, Pagination, CatalogBulkDelete, frontend acceptance and authenticated QR browser suites serially as specified in Plan. Keep media generation test-owned. Test changes to existing permission-count assertions are limited to scenarios that now have five additional pairs. Confirm each old assertion and the existing 23 bootstrap grants before replacing shared fingerprints.

Use one candidate per coherent verification unit. Baseline red evidence must identify each intended behavior absent at the approved revision and explain already-correct tests. Protect `global.json`, applicable project files, selected fixtures, runner/config and dependency manifests from incidental changes. Compare the precise proposed files against existing locks. Changing an overlapping file requires its owning QA review and a recorded replacement with current evidence. Consolidate that review before implementing against the new lock. The exact paths below and the paired before-state manifest bind the candidate at Tasks. Review a refinement at Tasks and capture its before-state before editing any new path. Do not include other features, generated build info or repository-wide formatting.

## Production path boundaries

- API access and Catalog registration, QR endpoint directories, LessonSchedules endpoint files, `Security/AccessAuthorization.cs`, `Errors/CatalogProblemHandler.cs`, and `Program.cs` QR dispatch/configuration.
- Application permission keys, QR management, QR attendance and LessonSchedules contracts/handlers; corresponding Infrastructure SQL stores, existing attendance transaction, QR protection/rendering, EF migrations and DB model, dependency injection and Infrastructure package manifest.
- Web QR management, QR attendance and attendance-schedules features; existing Access admission and permission files, routes, page composition, workspace layout and account header. Use `services/http.ts` for approved safe problem codes, `openapi/v1.json` and generated output for the wire boundary. Include dependency manifests and feature-owned tests.
- Feature docs and API runbook for deployment inputs and evidence. Any change outside these bounds returns to the coordinator before authoring.

Verification per unit uses the relevant subset first, then the full locked runner, frontend `verify`, generated-client drift check, and the deployment rehearsal at closure. No implementation or test changes are authorized by the Checklist handoff alone.

## Checklist corrections

The before-state manifest at [before-state.json](before-state.json) records the Git revision, presence or absence, SHA-256 for each existing file and each overlapping lock's feature ID. At Test, independently review the exact affected old locks with QA and retain their archived records. For absent files under an existing locked directory, treat adding the file as a locked input change. Keep scope changes out of the candidate until Tasks and the refreshed Checklist complete.

For AC-19 and TC-08, create twelve distinct attendees for the selected occurrence, one of whom has repeated records. Add a neighboring occurrence and set the tenth and eleventh attendees' latest check-ins to the same instant. Assert total 12 and the exact ten names and timestamps ordered by latest time descending and catechist ID at the cutoff. Repeat the read to check stable ordering. Also assert the authorized empty response and denial without scan permission.

The access service baseline passed 7 of 7 tests using `corepack pnpm exec vitest run tests/unit/access-service.test.ts` in the Web directory (exit 0). The pnpm version is 10.32.1 via Corepack. SQL Server LocalDB and .NET 10.0.405 are present.

### Live schedule regression coverage

Adapt the existing schedule workspace component test and default Playwright schedule test to use deterministic API-shaped responses and a dedicated test fixture. Preserve their cutoff, conflict, cancellation and slot reuse, detail, keyboard and viewport checks where present. The component test must exercise visible response states. The browser test must check that a saved schedule is found after reloading registration, that a cancelled schedule persists with its status, and that the Dashboard still displays its independent demo projection without the live registration writes. Keep the dedicated authenticated browser suite as evidence that the real API and database perform the operations. The two existing tests and their new fixture are inside the `web-login-and-access` lock; include the exact files in its owning QA review and preserve all unaffected fixture behavior.

### Additive migration history regression

Update the exact full migration history asserted by `PersistenceTests.CatalogMigrations` by appending `20261229000000_AddCatechistQrCodes`. Account-link, startup, workbook and persistence acceptance tests consume this one baseline. Retain the existing order and all previous migration IDs. Verify the new migration on a fresh database and when it follows the existing attendance migration. This file is locked by the QA owners listed in the before-state manifest.

### Generated client path refinement

The T05 export from the Development API adds the QR group exports to the generated client index, extends the existing `LessonScheduleBody` schema and emits a separate `QrAttendanceRecentItem` model for the summary. Include these three Orval outputs in the exact review scope. The [generated before-state](before-state-generated.json) recovers their original bytes or absence from the Checklist baseline revision. The planned `lessonScheduleUpsertRequest.ts` and `lessonScheduleFirstLesson.ts` names did not materialize because the API reuses the existing body and lesson window schemas.

## Authorized source, test and configuration paths

```json workflow-scope
[
    "scripts/verify-catechist-qr-attendance.mjs",
    "src/EYMManagement.Api/Access/AccessEndpoints.cs",
    "src/EYMManagement.Api/Access/CatechistQrAccessEndpoints.cs",
    "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
    "src/EYMManagement.Api/Catalog/CatechistQr/CatechistQrEndpoints.cs",
    "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
    "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
    "src/EYMManagement.Api/Catalog/QrAttendance/QrAttendanceEndpoints.cs",
    "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
    "src/EYMManagement.Api/Program.cs",
    "src/EYMManagement.Api/README.md",
    "src/EYMManagement.Api/Security/AccessAuthorization.cs",
    "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
    "src/EYMManagement.Application/Catalog/CatechistQr/CatechistQrContracts.cs",
    "src/EYMManagement.Application/Catalog/CatechistQr/CatechistQrHandlers.cs",
    "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
    "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
    "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleQueries.cs",
    "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceContracts.cs",
    "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceHandlers.cs",
    "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceWindow.cs",
    "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs",
    "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrCode.cs",
    "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrModel.cs",
    "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrPayloadProtector.cs",
    "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrRenderer.cs",
    "src/EYMManagement.Infrastructure/Catalog/CatechistQr/Fonts/BeVietnamPro-Regular.ttf",
    "src/EYMManagement.Infrastructure/Catalog/CatechistQr/Fonts/OFL.txt",
    "src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs",
    "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
    "src/EYMManagement.Infrastructure/Catalog/QrAttendance/SqlQrAttendanceReader.cs",
    "src/EYMManagement.Infrastructure/DependencyInjection.cs",
    "src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj",
    "src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs",
    "src/EYMManagement.Infrastructure/Persistence/Migrations/20261229000000_AddCatechistQrCodes.cs",
    "src/EYMManagement.Infrastructure/Persistence/Migrations/20261229000000_AddCatechistQrCodes.Designer.cs",
    "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
    "src/EYMManagement.Web/openapi/v1.json",
    "src/EYMManagement.Web/package.json",
    "src/EYMManagement.Web/pnpm-lock.yaml",
    "src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx",
    "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
    "src/EYMManagement.Web/src/features/access/accessSession.ts",
    "src/EYMManagement.Web/src/features/access/index.ts",
    "src/EYMManagement.Web/src/features/access/permissions.ts",
    "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleDetailDialog.tsx",
    "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
    "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
    "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
    "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
    "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
    "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
    "src/EYMManagement.Web/src/features/catechist-qr/catechistQrService.ts",
    "src/EYMManagement.Web/src/features/catechist-qr/CatechistQrWorkspace.tsx",
    "src/EYMManagement.Web/src/features/catechist-qr/CatechistSelfQr.tsx",
    "src/EYMManagement.Web/src/features/catechist-qr/index.ts",
    "src/EYMManagement.Web/src/features/qr-attendance/index.ts",
    "src/EYMManagement.Web/src/features/qr-attendance/qrAttendanceService.ts",
    "src/EYMManagement.Web/src/features/qr-attendance/QrAttendanceWorkspace.tsx",
    "src/EYMManagement.Web/src/features/qr-attendance/useQrScanner.ts",
    "src/EYMManagement.Web/src/layouts/WorkspaceLayout.tsx",
    "src/EYMManagement.Web/src/pages/CatechistQrManagementPage.tsx",
    "src/EYMManagement.Web/src/pages/QrAttendancePage.tsx",
    "src/EYMManagement.Web/src/routes/index.tsx",
    "src/EYMManagement.Web/src/services/generated/access/access.ts",
    "src/EYMManagement.Web/src/services/generated/catechist-qr/catechist-qr.ts",
    "src/EYMManagement.Web/src/services/generated/index.ts",
    "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
    "src/EYMManagement.Web/src/services/generated/models/catechistQrExportResponse.ts",
    "src/EYMManagement.Web/src/services/generated/models/catechistQrExportSkip.ts",
    "src/EYMManagement.Web/src/services/generated/models/catechistQrIssueResponse.ts",
    "src/EYMManagement.Web/src/services/generated/models/catechistQrIssueResult.ts",
    "src/EYMManagement.Web/src/services/generated/models/catechistQrRosterItem.ts",
    "src/EYMManagement.Web/src/services/generated/models/catechistQrSelectionRequest.ts",
    "src/EYMManagement.Web/src/services/generated/models/catechistSelfQrResponse.ts",
    "src/EYMManagement.Web/src/services/generated/models/getApiAccessCatechistQrRosterParams.ts",
    "src/EYMManagement.Web/src/services/generated/models/getApiCatalogLessonSchedulesParams.ts",
    "src/EYMManagement.Web/src/services/generated/models/index.ts",
    "src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts",
    "src/EYMManagement.Web/src/services/generated/models/lessonScheduleDetail.ts",
    "src/EYMManagement.Web/src/services/generated/models/lessonScheduleFirstLesson.ts",
    "src/EYMManagement.Web/src/services/generated/models/lessonScheduleSummary.ts",
    "src/EYMManagement.Web/src/services/generated/models/lessonScheduleUpsertRequest.ts",
    "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfCatechistQrRosterItem.ts",
    "src/EYMManagement.Web/src/services/generated/models/qrAttendanceLessonsResponse.ts",
    "src/EYMManagement.Web/src/services/generated/models/qrAttendanceReceipt.ts",
    "src/EYMManagement.Web/src/services/generated/models/qrAttendanceRecentItem.ts",
    "src/EYMManagement.Web/src/services/generated/models/qrAttendanceScanRequest.ts",
    "src/EYMManagement.Web/src/services/generated/models/qrAttendanceSummary.ts",
    "src/EYMManagement.Web/src/services/generated/models/qrLesson.ts",
    "src/EYMManagement.Web/src/services/generated/qr-attendance/qr-attendance.ts",
    "src/EYMManagement.Web/src/services/http.ts",
    "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
    "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
    "src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts",
    "src/EYMManagement.Web/tests-qr-attendance/playwright.config.ts",
    "src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts",
    "src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts",
    "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleContractTests.cs",
    "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrAuthorizationTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrDeploymentTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrLifecycleTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrScanTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
    "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
    "workflow.project.json"
]
```


