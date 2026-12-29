# Predecessor Test Lock evidence - Catechist attendance

Workflow-Snapshot-SHA256: 036C15DAF56244CC9B84ECA818659B68BF158FDFBAC7925A7EDEB504C3F39E94

These commands are the exact commands configured for the five affected predecessor Test Locks. QA reviewed the attendance test additions and intentional migration, permission and external-delete fixture expectations against the revised Standard Plan.

## Executed commands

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
