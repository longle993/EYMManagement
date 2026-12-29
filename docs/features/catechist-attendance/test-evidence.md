# Standard test evidence - Catechist attendance

Workflow-Snapshot-SHA256: 036C15DAF56244CC9B84ECA818659B68BF158FDFBAC7925A7EDEB504C3F39E94

The first attendance API test returned 404 before implementation. A subsequent focused LocalDB run passed 19 of 20 cases and exposed incomplete fixture log capture. Four targeted rechecks passed after the capture and managed storage corrections. The first full regression found an outdated catechist-deletion interleaving. The revised Plan and regression tests now cover real raw-first and API-first orders with the required parent lock. The second targeted run passed all seven cases. A final focused run passed all twenty attendance cases and both cases of the unrelated Excel teardown test. The complete configured commands below ran sequentially against the frozen 34-file candidate with SQL Server LocalDB. The previous full API run reported an Excel owner.lock teardown error, a PersonCatalog test server startup failure, two export cancellations, and catalog SQL initialization errors before it was stopped. The exact full API command was retried with DOTNET_PROCESSOR_COUNT=4.

## Acceptance coverage

| Criteria | Evidence |
| --- | --- |
| AC-01 through AC-04 and AC-06 | Staff creation, independent same-lesson records, same-second conflict, backfilled 08:20 check-in, and December routing. |
| AC-05 and AC-07 | Wrong-day and future time on create and correction, unknown catechist or lesson, and cancelled schedule. |
| AC-08 and AC-09 | Schedule and catechist protection in both concurrent orders, final check-in removal, preserved time cutoff, and one-record correction and deletion. |
| AC-10 | Endpoint grant matrix, existing role permissions, and no automatic attendance grants. |
| AC-11 | Initial and corrected audit pairs with separate authenticated actors and UTC timestamps. |
| AC-12 | Correct month, empty and out-of-range pages, independently discriminating filters, and stable tie ordering. |
| TC-01 through TC-06 | The API suite also verifies OpenAPI, migration upgrade and rollback, managed month integrity, independent first writers, 503 and sanitized errors. |

## Executed commands

### catechist-attendance

```
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
Passed!  - Failed:     0, Passed:   760, Skipped:     0, Total:   760, Duration: 16 m 32 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local run log .artifacts/attendance-standard-retry-catechist-attendance.log with SHA-256 186A0F438BAACC6643C58FEE3BFD2AED1CDF9135EDDB63860BC1103ED70FA17D.

### lesson-scheduling

```
Command: dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
Passed!  - Failed:     0, Passed:    19, Skipped:     0, Total:    19, Duration: 1 m 44 s - EYMManagement.Api.LessonScheduling.Tests.dll (net10.0)
Exit code: 0
```

Local run log .artifacts/attendance-standard-r2-lesson-scheduling.log with SHA-256 88B06F6C837260D412DFB982ED14EA090E84B2E39AD5D76935402674880AA336.

### catalog-excel-openapi-followup

```
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'
Passed!  - Failed:     0, Passed:     2, Skipped:     0, Total:     2, Duration: 9 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local run log .artifacts/attendance-standard-r2-catalog-excel-openapi-followup.log with SHA-256 B01203C415D3975480404FC99A5096C584D8C3732DED040A67AC24CC40FCC6A6.

### catechist-classroom-excel

```
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
Passed!  - Failed:     0, Passed:    44, Skipped:     0, Total:    44, Duration: 2 m 10 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local run log .artifacts/attendance-standard-r2-catechist-classroom-excel.log with SHA-256 3A0950B224CEF8A5C95EFA3CE5C966E5345661CE20861AE8E4C9FD695CA0A34D.

### excel-import-export

```
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConcurrencyTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.'
Passed!  - Failed:     0, Passed:   279, Skipped:     0, Total:   279, Duration: 3 m 8 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local run log .artifacts/attendance-standard-r2-excel-import-export.log with SHA-256 E12416CB9F2D5D7F9170EBE681F2841EC1DC5B9225ADA1449E678E1F92149D01.

### jwt-identity

```
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.JwtAuthenticationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.IdentityAccessTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AuthorizationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.HttpContractTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.'
Passed!  - Failed:     0, Passed:   176, Skipped:     0, Total:   176, Duration: 4 m 19 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local run log .artifacts/attendance-standard-r2-jwt-identity.log with SHA-256 19AFC054C9C5C4F5F1191CB9C9DEE06BF9D2D8AB37C4E15763B18516E8ECC765.

### pagination

```
Command: dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
Passed!  - Failed:     0, Passed:    18, Skipped:     0, Total:    18, Duration: 1 m 17 s - EYMManagement.Api.Pagination.Tests.dll (net10.0)
Exit code: 0
```

Local run log .artifacts/attendance-standard-r2-pagination.log with SHA-256 E8E7AC294DA87EFA8144D11F5C0638029A4015A5A06AA640B8ADEFF17FC5A9DA.

### model-parity

```
Command: dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
No changes have been made to the model since the last migration.
Exit code: 0
```

Local run log .artifacts/attendance-standard-r2-model-parity.log with SHA-256 19CFFAA60BC2112FC07213141962EAE2117C8B556E739DF8A0BB7866915D0496.

## Supplemental runner inputs

The default Test Lock fingerprints the configured Acceptance tree, the test project and global.json. These additional full-suite inputs were fingerprinted before execution and rechecked after every command. Their hashes are also verified as Standard closure artifacts.

| Path | SHA-256 |
| --- | --- |
| Directory.Build.props | 153C033462CECFE3BA1448E9D1968831CF2C0A4F5D7D4EF9191F1A3CE16F0929 |
| tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs | 3CB25B829BD6B7F6637A2A653B2C0F41D6EFEA7AB8CF16E389BEFC5AC2EB7C03 |
| tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs | 9AB0E8398FC2DF88C254EF829F5D5724EA5AF69A994A31132B26BF0BE0D89AEB |
