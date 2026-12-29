# Catechist attendance integration test evidence

This merge continues the approved Standard workflow for catechist attendance. It integrates `a9f1e766d2fc6e94b915e1e3983000eea8a258b6` into `bf2fc087976314a1c2a1d075f67992c33142a1c8`. The staged tree before the integration report and QA lock updates was `a043e6f17dec8d90480ba980f628659fd621e3e2`.

The merge preserves the checks for account links and attendance references when deleting a catechist. The model contains both parents' schema additions. Account-link and lesson-scheduling tests verify the complete migration sequence relevant to each test.

The first solution run found that both account-link migration cases used an older expected history. Those cases now use the shared catalog migration list. The first full API rerun hit the previously recorded Excel teardown assertion during client disconnect. The final full API run used `DOTNET_PROCESSOR_COUNT=4` with the configured test command.

All commands ran on .NET SDK 10.0.405 with SQL Server LocalDB. The three isolated checkout copies used for API verification matched the integration worktree byte for byte across 636 source, test, and configuration paths.

## Configured test commands

### Catechist attendance and current academic year

```text
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
Passed!  - Failed:     0, Passed:   803, Skipped:     0, Total:   803, Duration: 9 m 41 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local log `.artifacts/attendance-merge/catechist-attendance.log` has SHA-256 `CCB88F65B0F2DCDD711EB468D0E0DC05FC9160264EEE1F30F3F85E1667F1934B`.

### assign-catechist-to-account

```text
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.'
Passed!  - Failed:     0, Passed:    20, Skipped:     0, Total:    20, Duration: 1 m 42 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local log `.artifacts/attendance-merge/assign-catechist-to-account.log` has SHA-256 `D7FD8F3C0B4F0A6A38B3919F228487675749D75B76E6F32BF73CF5D51B1266AF`.

### catalog-excel-openapi-followup

```text
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'
Passed!  - Failed:     0, Passed:     2, Skipped:     0, Total:     2, Duration: 11 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local log `.artifacts/attendance-merge/catalog-excel-openapi-followup.log` has SHA-256 `40312583BC1E283942033243DD264085E4ED1123FD2888FEF5AE27382FF7834C`.

### catechist-classroom-excel

```text
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
Passed!  - Failed:     0, Passed:    44, Skipped:     0, Total:    44, Duration: 1 m 47 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local log `.artifacts/attendance-merge/catechist-classroom-excel.log` has SHA-256 `468071F46348DDEDC3B10E8A194B303091CF4FC53FD3EDA9D877EF8F59349684`.

### excel-import-export

```text
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConcurrencyTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.'
Passed!  - Failed:     0, Passed:   279, Skipped:     0, Total:   279, Duration: 6 m 9 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local log `.artifacts/attendance-merge/excel-import-export.log` has SHA-256 `D8127A5E079E246E3D74441F223469166AA588FFF4ED60EA7DF359A858AF2BB5`.

### jwt-identity

```text
Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.JwtAuthenticationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.IdentityAccessTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AuthorizationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.HttpContractTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.'
Passed!  - Failed:     0, Passed:   176, Skipped:     0, Total:   176, Duration: 7 m 3 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
```

Local log `.artifacts/attendance-merge/jwt-identity.log` has SHA-256 `38731BF0063432F92E5F119CC78D25E5DF26F5A63FD0F0B04FB4E58001911389`.

### lesson-scheduling

```text
Command: dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
Passed!  - Failed:     0, Passed:    19, Skipped:     0, Total:    19, Duration: 2 m 18 s - EYMManagement.Api.LessonScheduling.Tests.dll (net10.0)
Exit code: 0
```

Local log `.artifacts/attendance-merge/lesson-scheduling.log` has SHA-256 `08D2D2835CBE2C89DB498C48FE0B5227C5B21BD031103889000AFC6B1D568DAD`.

## Additional integration checks

- EF Core reported no pending model changes.
- Catalog bulk delete passed all 23 tests.
- Pagination passed all 18 tests. Session lifecycle passed all 28 tests.
- Independent review verified that the migration designer and snapshot contain identical model bodies and preserve the account-link and attendance deletion checks.
