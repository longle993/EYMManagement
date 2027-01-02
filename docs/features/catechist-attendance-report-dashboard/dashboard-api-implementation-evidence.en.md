# Dashboard API implementation evidence

Hard Stage 7, Units 6 and 7 backend. The checkout is based on Git revision `b29b114c851800834640830bceb2ae64b40c2f16`. Verification ran with .NET SDK 10.0.405 and the approved replacement QA lock, SHA-256 `930F0E7DF0D1E9398068AAB5C31FA8F317F8CBCBC7779311AD54B7185067117C`.

The working-tree originals and additions are recorded in the [before manifest](../../../.artifacts/dashboard-backend-implementation/before.json), SHA-256 `F09EE0BDCE744C3139D2DC8A661FA3DB2DA7A3AFC1665B2B2B36D1B4C338A080`. The [tested manifest](../../../.artifacts/dashboard-backend-implementation/after.json), SHA-256 `3172F39B25FC84C1AA1864C85B9CDA6225D57D5A659A5433A74C010471C0EF2B`, identifies all 16 backend files and matched the working tree after testing. Both have corresponding local file copies. The API assembly used in the feature acceptance run has SHA-256 `3C71AF2E51405A5DAFD11E9D4AE4E23B1B5D7F1AEC5213D057B9987613F11B9E`.

## Backend behavior

- TC-10 and TC-11. Administrators can create and update layouts and save an ordered arrangement with a single optional default. Layout and arrangement versions protect separate write operations. The SQL-backed suite observed one success and one conflict for concurrent arrangement changes with the same version. Current enabled layouts combine active role memberships. Selection is stored per account and rechecked on every read. The fallback is saved eligible choice, eligible default, first eligible arranged layout, then an empty choice for the existing Overview. The locked concurrency test covers the arrangement. Layout update concurrency is guarded by a separate database concurrency token.
- TC-09 and TC-12. Live widgets reuse the Report's year, cohort and person-lesson rules. Statistics, series and the late and absent list use staged facts. Group membership is captured with those facts so grouped counts use the same committed view. Calendar and timeline use a separate lesson interval and exclude cancelled lessons. Acceptance verified weighted rates and day, Monday-based week, and month buckets. Multiple widget filters on one layout, scoped grouping, stable lesson ordering, same-session grant removal, and attendance corrections passed.
- Administrator layout validation permits up to 32 widget descriptors, 256 distinct roles, and names up to 160 characters. A widget request has a shared 30-second projection budget. Layouts can be disabled or removed from the arrangement. The account preference is keyed separately from layout and arrangement versions.

## Commands and results

Run from the repository root. The PowerShell workflow verifier was run with PowerShell 7.5 before and after implementation. The remaining commands used the indicated artifact directories.

| Command | Exit | Result |
| --- | ---: | --- |
| `workflow/scripts/Verify-Workflow.ps1 CheckMode -Feature catechist-attendance-report-dashboard` | 0 | Saved Hard mode, Implement phase. |
| `workflow/scripts/Verify-Workflow.ps1 CheckApprovals -Feature catechist-attendance-report-dashboard` | 0 before and after | English approval fingerprints matched. |
| `workflow/scripts/Verify-Workflow.ps1 CheckTestLock -Feature catechist-attendance-report-dashboard` | 0 before and after | Replacement QA lock verified. |
| `dotnet build src/EYMManagement.Api/EYMManagement.Api.csproj --artifacts-path .artifacts/dashboard-backend-implementation/build -v minimal` | 0 | Live OpenAPI export build had zero errors and zero warnings. |
| `dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts/dashboard-backend-implementation/test-build --filter FullyQualifiedName~DashboardTests --results-directory .artifacts/dashboard-backend-implementation --logger "trx;LogFileName=dashboard-focused.trx"` | 0 | 3 passed on SQL Server LocalDB before the contract handoff. |
| `dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts/dashboard-backend-implementation/test-build --results-directory .artifacts/dashboard-backend-implementation --logger "trx;LogFileName=dashboard-full-backend.trx"` | 0 | 31 passed, 0 failed or skipped. Includes Dashboard, Report, roster, leave, concurrency, empty and populated migration paths, and the workload. [TRX](../../../.artifacts/dashboard-backend-implementation/dashboard-full-backend.trx) |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts/dashboard-backend-implementation/regression-build --filter "FullyQualifiedName~Acceptance.AccessMigrationTests\|FullyQualifiedName~StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys" --results-directory .artifacts/dashboard-backend-implementation --logger "trx;LogFileName=dashboard-adjacent-migrations.trx"` | 0 | 8 passed, 0 failed or skipped. [TRX](../../../.artifacts/dashboard-backend-implementation/dashboard-adjacent-migrations.trx) |
| `dotnet ef migrations has-pending-model-changes --no-build --context CatalogDbContext --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api` | 0 | `ArtifactsPath` set to the full path of `.artifacts/dashboard-backend-implementation/test-build`. The model matches the migration snapshot. |
| `powershell -NoProfile -File .artifacts/dashboard-backend-implementation/export-openapi.ps1` | 0 | Final test build served the same Development OpenAPI contract, with a fresh temporary server port. |
| `git -c core.whitespace=cr-at-eol diff --check -- <owned paths from tested manifest>` | 0 | Whitespace check passed. Added files also passed a trailing-whitespace scan. |

The previous [Report-only backend run](../../../.artifacts/attendance-reporting-implementation/report-full-backend.trx) passed 24 of 31 tests. Five failed at absent Dashboard routes and two failed at the expected Dashboard migration entry. All seven passed in the final backend run.

Migration `20270101000100_AddDashboardLayouts` adds the layout, arrangement and account preference tables. The singleton starts with an empty order and version zero. The migration applies after `20270101000000_AddAttendanceReporting`. The tested populated upgrade retained the prior catalog and attendance data, and the migration added no default Dashboard role grants. Keep the additive schema when rolling back the application after layouts or preferences have been saved. Downgrading the database drops the three Dashboard tables.

## Workload results

SQL Server LocalDB 17.00.4025 on Windows 10.0.26300. The locked fixture exercised 40 lessons, 200 catechists, four classrooms in two divisions, and 40 check-ins spanning nine months. The selective request matched 50 catechists. Query Store measured workload-related logical reads and reported one cumulative captured plan for the fixture's tracked statements.

| Request | Full elapsed | Full logical reads | Classroom elapsed | Classroom logical reads |
| --- | ---: | ---: | ---: | ---: |
| Report | 3,006 ms | 3,187 | 486 ms | 2,892 |
| Workbook | 3,688 ms | 2,892 | 1,593 ms | 2,892 |
| Six widgets | 4,459 ms | 5,784 | 1,359 ms | 5,784 |

All workload checks returned complete results within the request and export budgets. Workbook rows and Report and Dashboard rate counts matched the full and selective cohorts.

## Live Development contract

[Dashboard and Report OpenAPI snapshot](../../../.artifacts/dashboard-backend-implementation/dashboard-openapi.json), SHA-256 `3D44469AF1D73A6CDC715911F6C89C320A7C6E2BAEEF157B80EEDB01C305BE37`. The Development host returned HTTP 200 from `GET /openapi/v1.json` using a disposable LocalDB database. A JSON comparison against the previous Report OpenAPI snapshot verified identical Report paths and schema components. All operation IDs are unique. The widgets response declares the summary, series and row data alternatives.

The [final build replay](../../../.artifacts/dashboard-backend-implementation/dashboard-openapi-replay.json), SHA-256 `201C6DB52D02BFE813DE9CC0F9715D4E0BC34850700FEBB2C40715AD629F80A3`, differs from the handoff snapshot only in the ephemeral loopback port.

| Method | Path | Operation ID |
| --- | --- | --- |
| GET | `/api/dashboards/layouts` | `listDashboardLayouts` |
| POST | `/api/dashboards/layouts` | `createDashboardLayout` |
| GET | `/api/dashboards/layouts/{layoutId}` | `getDashboardLayout` |
| PUT | `/api/dashboards/layouts/{layoutId}` | `updateDashboardLayout` |
| GET | `/api/dashboards/arrangement` | `getDashboardArrangement` |
| PUT | `/api/dashboards/arrangement` | `updateDashboardArrangement` |
| GET | `/api/dashboards/eligible` | `getEligibleDashboardLayouts` |
| PUT | `/api/dashboards/selection` | `selectDashboardLayout` |
| GET | `/api/dashboards/layouts/{layoutId}/widgets` | `getDashboardWidgets` |
| GET | `/api/catalog/reports/catechist-attendance` | `getAttendanceReport` |
| GET | `/api/catalog/reports/catechist-attendance/export` | `exportAttendanceReport` |

The coordinator received the live snapshot and operation IDs after the focused Dashboard run. Dashboard Web, generated client verification, the full locked cross-stack runner, and independent Converge remain pending. Backend Stage 7 evidence is ready for integration.
