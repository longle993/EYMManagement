# Predecessor Test Lock scope proposal

The user authorized a separate proposal for scoped successor commands for `jwt-identity` and `excel-import-export`. The existing lock files, saved approvals, evidence, and histories remain the authoritative records until independent QA explicitly approves an exact successor. The root default command, global test paths and exclusions, and verifier behavior stay the same. Each successor would use its exact feature ID in the existing `testCommandsByFeature` configuration, while retaining all currently pinned test input paths. Neither override has been applied.

## Proposed executed scope

- JWT Identity: `JwtAuthenticationTests`, `IdentityAccessTests`, `AuthorizationTests`, `HttpContractTests`, `AccessMigrationTests`, `ChildrenAndCatechistsPersistenceTests`, `PersistenceTests`, and `SqlServerConfigurationTests` under `EYMManagement.Api.Tests.Acceptance`.
- Children Excel: the 11 existing `ChildExcel`, `ChildImport`, and `ChildExport` test classes under the same namespace, plus the four migration and persistence classes in the JWT group. Keep explicit coverage of the changed predecessor test paths in the approval evidence.
- Catechist and Classroom Excel: preserve its independently approved namespace filter and separate lock. Include the focused OpenAPI checks in the follow-up candidate if its authorized scope and Checklist pass.

The two predecessor runs must record actual discovery and execution counts, exit codes, criteria and exact tested state. Independent QA must approve each exact replacement candidate and its configuration. Archive both previous locks and keep the history when recording replacements. Shared promotion requires both approvals and verification of the final candidate. The whole API suite is outside authorized execution.

## OpenAPI follow-up and export observation

QA approved retaining the exact Children method, status and media assertions with a Children-only path filter, and independently verifying both new screens and the Classroom-only year filter. The original candidate already completed its three permitted Converge rounds. The correction requires a separately reviewed follow-up, authorization of the previously unlisted `ChildExcelTransportTests.cs`, a before-state fingerprint and a fresh Checklist before editing any protected file. The existing reviewed snapshot remains intact.

The previously failing Excel row-limit theory ran by itself on the unchanged isolated candidate. Both cases passed in 10 seconds. The earlier combined run returned 503 for the over-limit input, without a captured problem code. The investigation has no established cause and makes no production or assertion change. Preserve the 422 expectation and capture the problem code and elapsed time if the failure recurs.

## Independent design disposition

Independent QA context `/root/predecessor_qa` accepted the separate scoped maintenance design. JWT also includes the two Child migration and permission classes so its runner exercises every affected predecessor fixture. The Excel runner uses the four complete shared fixture classes, an option accepted by QA. QA successor approvals remain pending.

```json
{
  "testCommandsByFeature": {
    "jwt-identity": "dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.JwtAuthenticationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.IdentityAccessTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AuthorizationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.HttpContractTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.'",
    "excel-import-export": "dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConcurrencyTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.'"
  }
}
```
