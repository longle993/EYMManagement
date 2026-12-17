# Implementation evidence — Excel Import and Export

Stage 7 in the isolated checkout `C:\Users\Admin\AppData\Local\EYMManagement\excel-import-export-worktree`. No commit, push, or promotion. Locked tests, fixtures, approvals, and workflow config were not edited.

`CheckApprovals` and `CheckTestLock` passed before edits and again after implementation. The locked digest remains `078715FF6D11BAA5C8B9F7BD3334B89350A1871AF6DEC1A56C5F9144A2144224`.

## What shipped

Import and export stay in separate folders, grants, and XML bundles. Infrastructure owns the internal `ChildImportDeploymentBundle` seam in `ChildImportTemplateCatalog.cs`. Its constructor is `ChildImportDeploymentBundle(IReadOnlyList<ReadOnlyMemory<byte>> templates)` and it keeps copies of those bytes. Startup validates that bundle before database migration. The Open XML SDK package is `DocumentFormat.OpenXml` 3.5.1. The additive migration id is `20261216000000_AddChildExcelImportReceipts`.

## Commands and results

| Command | Exit | Result |
| --- | --- | --- |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | 1 | 568 total, 565 passed, 3 failed, 0 skipped. Duration 4 m 36 s. Log: `C:\Users\Admin\AppData\Local\Temp\eym-excel-full-test.log`. |
| `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` | 0 | 18 passed, 0 failed, 0 skipped. |
| `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api` | 0 | `No changes have been made to the model since the last migration.` EF tools 10.0.16. |
| `dotnet list src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj package --vulnerable --include-transitive` | 0 | No vulnerable packages. |
| `dotnet list src/EYMManagement.Api/EYMManagement.Api.csproj package --vulnerable --include-transitive` | 0 | No vulnerable packages. |
| `dotnet publish src/EYMManagement.Api/EYMManagement.Api.csproj -c Release -o %TEMP%\eym-excel-publish` | 0 | Published. The Infrastructure assembly contains the six template and schema resources. |

Stage 6 was 473 passed and 95 failed out of 568. This run leaves 3 failures.

## Unresolved items for the coordinator

These three failures do not have an approved production change that makes the locked assertion true.

1. `ChildExcelMigrationTests.Upgrade_preserves_legacy_child_and_audit_with_real_generated_version_and_receipt_indexes` fails at the hex assertion. The column is an 8-byte non-null `rowversion` (`system_type_id` 189). On this LocalDB, `CONVERT(varchar(16), rowversion, 2)` returns an 8-character interpretation, not 16 hex digits. A direct `sqlcmd` check against `(localdb)\MSSQLLocalDB` reproduced `LEN(CONVERT(varchar(16), v, 2)) = 8` for a `rowversion` column. The later model assertions in that test were not reached.

2. `ChildImportConfirmationTests.SQL_error_after_the_first_insert_rolls_back_Child_and_receipt` expects HTTP 500 `server_error`. The locked interceptor executes `THROW 51001`. `SqlServerUnitOfWork` maps every SQL 51001 to `duplicate_name`, which the problem handler returns as HTTP 409. That mapper is outside the approved file list. The observed status was Conflict.

3. `ChildExcelPermissionTests.Seeded_restart_repairs_only_missing_definitions_without_credentials_or_resetting_inactive_rows` passes the repaired pair count (`ActionInFunction` = 25) and then fails in the test's own `CONCAT` of `SystemAction`. SQL Server reports a collation conflict between `SQL_Latin1_General_CP1_CI_AS` and the existing `Latin1_General_BIN` collation on `Code`. The test file is locked.

## Not verified here

The plan's 100,000-row memory ceiling and a desktop Excel open, edit, and save of each blank were not run. No previous JWT binary was started against the migrated database in this session. Those remain operator checks.

## Selected SHA-256

| Hash | Path |
| --- | --- |
| `135007C2128458662E6E0B5D436F4EE9C3322A6BE9821931D092AE4625FBBF3B` | `src/EYMManagement.Api/Program.cs` |
| `7553FECAE978E0E4086BF20BBC004E6522DD0AF9F4CE32446180E3AD2F547106` | `src/EYMManagement.Api/README.md` |
| `4746144E6DCA07551183A1A2FAEFC77C891EE8C3DD95D6982975A27AA2A9150B` | `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs` |
| `1AC61FBBD58E0AE1D227B32A0CADCDC6662A99E03E026A37A90F0E9C4A94BF52` | `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` |
| `24A33E3AD8904C4C031A4EBD5EC453AA47CD8C280B72E0AED4793D1CC281B95A` | `src/EYMManagement.Application/Access/CatalogPermissionKeys.cs` |
| `DBAF10782AA6267C89E03879CF6FCF4E6F09CC446FD72448A87903D3F09F31EB` | `src/EYMManagement.Infrastructure/Access/AccessBootstrap.cs` |
| `BADBB670DB598B8B22743FF6F37921EADC8E798275E4D9F7EFF8FFEBB5CB682D` | `src/EYMManagement.Infrastructure/Persistence/Migrations/20261216000000_AddChildExcelImportReceipts.cs` |
| `C5E49F396015A173185284182CE14D558A1D6D71E8F4798DD7494F69EAF30F40` | `src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs` |
