# Legacy API acceptance test alignment

Fast maintenance follow-up under the Codex spec-driven workflow. Scope is eight API acceptance test files. The existing Lesson Scheduling migration order and permission catalog are the expected behavior. The Excel transport request deadline starts after fixture setup. These changes affect test expectations and timing only. The four shared Test Locks require independent replacement approval. The accepted authorization, migration, and API contracts define the test expectations.

Candidate Git tree `8a0d6c0055f7a0dd49275ddf9076b32dfd606935` based on `08879639ef72fa902324cf94ae973dd3d3fed69a`.

Independent source review in `/root/merge_review` passed. The staged diff passed `git diff --cached --check`.

## Exact Test Lock runs

Windows with .NET SDK 10.0.405 and `DOTNET_PROCESSOR_COUNT=4`. Each command used the existing locked filter and exited 0.

### excel-import-export

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConcurrencyTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.'
```

Passed!  - Failed:     0, Passed:   278, Skipped:     0, Total:   278, Duration: 6 m 39 s - EYMManagement.Api.Tests.dll (net10.0)

Runner log `.artifacts/merge-baseline-excel-import-export.log` with SHA-256 `4D93060B5D969E41B7FF596CFFE8BC96EE89532DB59133B982C0090FE1EF622C`.

### jwt-identity

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.JwtAuthenticationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.IdentityAccessTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AuthorizationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.HttpContractTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.'
```

Passed!  - Failed:     0, Passed:   175, Skipped:     0, Total:   175, Duration: 6 m 2 s - EYMManagement.Api.Tests.dll (net10.0)

Runner log `.artifacts/merge-baseline-jwt-identity.log` with SHA-256 `FB048DB115A47A040830A8D8EC8278B7FE08E80F13909F26E2F00285EB5AED70`.

### catechist-classroom-excel

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

Passed!  - Failed:     0, Passed:    44, Skipped:     0, Total:    44, Duration: 1 m 8 s - EYMManagement.Api.Tests.dll (net10.0)

Runner log `.artifacts/merge-baseline-catechist-classroom-excel.log` with SHA-256 `4292EE187AE39EB408F09CBE47D76429B121898A856AC19744E10AB08D6F1B94`.

### catalog-excel-openapi-followup

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'
```

Passed!  - Failed:     0, Passed:     2, Skipped:     0, Total:     2, Duration: 10 s - EYMManagement.Api.Tests.dll (net10.0)

Runner log `.artifacts/merge-baseline-catalog-excel-openapi-followup.log` with SHA-256 `DD4DE23CDA718C42843A65B2395B8EF9157EE591DD3D241734095758BB95C359`.
