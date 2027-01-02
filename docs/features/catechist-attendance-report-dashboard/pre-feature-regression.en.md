# Pre-feature regression evidence

Source state: working checkout at b29b114c851800834640830bceb2ae64b40c2f16, before any reporting production or legacy regression changes. The feature original manifest identifies existing source bytes. This checkout includes local workbook changes from other work. The API binary was built from this working checkout by the QR verifier.

## Legacy startup regression samples

Run from the repository root on .NET SDK 10.0.405 and SQL Server LocalDB 17.0.4025.3:

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --no-build --filter 'FullyQualifiedName~.AccessMigrationTests.|FullyQualifiedName~.AttendancePersistenceTests.Startup_|FullyQualifiedName~.CatechistClassroomExcel.PermissionTests.Startup_|FullyQualifiedName~.ChildExcelPermissionTests.Fresh_startup_|FullyQualifiedName~.ChildExcelPermissionTests.Seeded_restart_|FullyQualifiedName~.PersistenceTests.StartupAppliesTheInitialMigration'
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts --no-build --filter 'FullyQualifiedName~.LessonSchedulePersistenceTests.Startup_'
```

API: 13 passed, 0 failed, exit 0. Scheduling: 2 passed, 0 failed, exit 0. These tests establish the pre-feature behavior for the migration and vocabulary assertions in the six-file scope extension.

## Existing broad baseline failures

`node scripts/verify-catechist-qr-attendance.mjs` starts the full existing API suite. The suite completed with 860 passed, 5 failed, 0 skipped, and exit 1 after 14 minutes 28 seconds. The runner stopped at its first project. The failures observed before feature production changes were:

- CatechistClassroomExcel TemplateTransportTests replacement deployment and recognized mode tests fail in WorkbookFixture.Field when the requested header is absent from the workbook.
- ChildImportConfirmationTests overwrite merge and independent preview tests receive HTTP 422 where the fixture expects HTTP 200.
- ChildImportWorkbookTests desktop Excel calculation-chain scenario expected one reported result and received zero.

These failures are distinct from expected red results in the new feature suites. Their working files and templates are outside this feature's approved source scope. Keep the evidence when reviewing the Test candidate.

A Git archive of `b29b114c851800834640830bceb2ae64b40c2f16` passed all five cases in isolation. The same cases failed in the pre-feature working checkout. The isolated result rules out a deterministic failure on the archived revision and does not identify which working-checkout change or runtime condition caused the failures. The archive run used the following command from the extracted source directory.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~.TemplateTransportTests.Replacement_deployment_with_same_ID_rejects_previous_preview_revision|FullyQualifiedName~.TemplateTransportTests.Recognized_mode_rejected_by_selected_deployment_template_without_writing|FullyQualifiedName~.ChildImportConfirmationTests.One_overwrite_merges_changed_preserved_cleared_and_unmapped_values|FullyQualifiedName~.ChildImportConfirmationTests.Only_exact_preview_actor_bytes_template_mode_and_authentic_token_can_confirm|FullyQualifiedName~.ChildImportWorkbookTests.Desktop_Excel_saved_calculation_chain_allows_a_skipped_formula_but_never_an_effective_formula' --logger 'trx;LogFileName=clean-baseline-workbook.trx' --results-directory .artifacts
```

Result: 5 passed, 0 failed, 0 skipped. TRX SHA-256: `6954C70020429AC94098D6823E70094DDBA2A0D4D71C5EC86D9D08CD63DF21DA`.

Web: with Node 22.22.2 and pnpm 10.32.1, `pnpm typecheck` and `pnpm lint` both exited 0 before the feature Web test files were created.

## Shared migration history consumers

From the same pre-feature API binary, the account-to-catechist links, children and catechists persistence, and SQL Server configuration groups passed 72 tests with 0 failures and exit 0.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --no-build --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.|FullyQualifiedName~.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~.SqlServerConfigurationTests.'
```

## Generated client consistency

With Node 22.22.2 and pnpm 10.32.1, `pnpm api:check` exited 0 and verified 118 generated files against the recorded OpenAPI snapshot. This local command did not change the snapshot or generated files.

## Standalone regression results on the Stage 6 candidate

The adjacent projects were run directly because the QR verifier stops after its first failing project. The runs used Git revision `b29b114c851800834640830bceb2ae64b40c2f16` with the Stage 6 working test changes and before feature production implementation. Each command used `dotnet test tests/EYMManagement.Api.<Project>.Tests/EYMManagement.Api.<Project>.Tests.csproj --artifacts-path .artifacts --logger 'trx;LogFileName=candidate-<Project>.trx' --results-directory .artifacts/attendance-reporting-test-evidence` from the repository root.

| Project | Passed | Failed | Skipped | Exit |
| --- | ---: | ---: | ---: | ---: |
| LessonScheduling | 20 | 0 | 0 | 0 |
| Pagination | 18 | 0 | 0 | 0 |
| CatalogBulkDelete | 23 | 0 | 0 | 0 |

The indirect shared-history consumer also ran against the built Stage 6 candidate:

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --no-build --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.' --logger 'trx;LogFileName=candidate-AccountCatechistLinks.trx' --results-directory .artifacts/attendance-reporting-test-evidence
```

Result: 18 passed, 2 expected failures, 0 skipped, exit 1. Both failures point to the two upcoming migrations in the shared history expectation from `PersistenceTests.cs`. The fresh and upgraded database cases each confirmed the indirect dependency.

`pnpm test:acceptance` from `src/EYMManagement.Web` exited 1 with Node 22.22.2 and pnpm 10.32.1. The unit phase reported 138 passes and one 5-second timeout in `tests/component/attendance-schedules-workspace.test.tsx`. An isolated `pnpm exec vitest run tests/component/attendance-schedules-workspace.test.tsx` reproduced the timeout with three passes and one failure. The browser phase reported 94 passes and 28 failures, including navigation timeouts and layout assertions. `pnpm exec playwright test --config tests-qr-attendance/playwright.config.ts` reported two failures before feature production implementation. `pnpm api:check` exited 0. The causes of the existing browser failures have not been isolated. Output is recorded in `candidate-web-acceptance.log`, `candidate-qr-playwright.log`, and `candidate-openapi.log` under the local evidence directory.
