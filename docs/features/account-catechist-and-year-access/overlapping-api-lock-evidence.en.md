# Overlapping API test-lock evidence

The exact configured commands below passed on isolated API snapshots. The final combined API source and tests were verified separately. Independent QA must confirm the command-specific file equivalence before approving each replacement.

## assign-catechist-to-account

Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.'

Exit code 0, 20 passed, zero failed, zero skipped. Log: lock-assign-catechist-to-account.utf8.log. Log SHA-256: 437F4BFC46C0EE95746C5F53BDC344BE862DB33091F5907C70AB403F1A70C4F7.

## catalog-excel-openapi-followup

Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'

Exit code 0, 2 passed, zero failed, zero skipped. Log: lock-catalog-excel-openapi-followup.utf8.log. Log SHA-256: 4D018986B5604E6B6AB67DEE54384FA5657C6714E83CF94C81000D821EA8D41A.

## catechist-attendance

Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts

Exit code 0, 818 passed, zero failed, zero skipped. Log: EYMManagement.Api.Tests.final-candidate.log. Log SHA-256: 8C921B5E294AB2581A7E1326F1A3F4A44BDCEE68A415101C99B27FEC9F3C1BEB.

## catechist-classroom-excel

Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'

Exit code 0, 44 passed, zero failed, zero skipped. Log: lock-catechist-classroom-excel.utf8.log. Log SHA-256: 36935F6A27A88F926C988DD918E0B31CD7949A7E2367BE133D8ACF9237A38FD6.

## excel-import-export

Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConcurrencyTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.'

Exit code 0, 279 passed, zero failed, zero skipped. Log: lock-excel-import-export.verify.log. Log SHA-256: E78CC8E6D48B90DF5D491B80B5A4944C0FD918B0250C27A1995E41C124BE4FC4.

## jwt-identity

Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.JwtAuthenticationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.IdentityAccessTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AuthorizationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.HttpContractTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.'

Exit code 0, 176 passed, zero failed, zero skipped. Log: lock-jwt-identity.verify.log. Log SHA-256: 8A23DEDF080463463AEA6695C99729C0C7DB74AFA882994EA64C3BE1EC3FE04E.

