Status: FAIL

# Hard Stage 7 implementation evidence

The Access API, Catalog delete protection, audit persistence, and additive migration are implemented on branch `codex/assign-catechist-to-account` at base `a6de67cedb2175291df9cd06d2c9d40e0928b12f`. Stage 7 remains open pending QA resolution of two failures in the locked migration cases. The business and Plan approvals, the feature QA lock, and all six affected compatibility locks passed verification before and after implementation. The two feature test files and all QA-owned inputs retain their approved bytes.

## Locked test result

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.'
```

Exit code 1. The exact filter selected 20 cases. The run passed 18, failed 2, and skipped 0 in 31 seconds. [Captured output](implementation-test-output.log) contains the pre-run snapshot digest. The same digest verified after the run. No broader suite ran.

| Scope | Evidence |
| --- | --- |
| TC-01 through TC-04 | The locked tests passed Administrator authorization and its post-gate recheck, session and role stability, field validation, inactive and locked account handling, expected-pair replay and unlink, the account-list projection, and live OpenAPI checks. |
| TC-02, TC-03 and TC-05 | The locked tests passed writer serialization, the storage-busy response, native constraint error mapping, Catalog delete protection, rollback when the unlink audit insert fails, and audit retention after deletion. |
| TC-06 | Both startup cases passed migration history and empty-table assertions. They failed next at the foreign-key metadata query, so the remaining assertions in those cases did not run. The independent EF model check passed and the generated migration SQL contained only the two intended tables, their constraints and the migration-history entry. |

The first 20-case run passed 17. It also exposed the all-zero UUID behavior of the existing Access parser. The two link endpoints now reject all-zero IDs using the existing field-validation response, and the rerun passed that case. The restriction is scoped to link routes.

## QA handoff for migration assertions

Both failing cases stop at `AccountCatechistLinkPersistenceTests.cs:82`. A read-only SQL Server metadata diagnostic reproduced error 451 independently. On this LocalDB instance, `sys.foreign_keys.name` uses `SQL_Latin1_General_CP1_CI_AS` and `delete_referential_action_desc` uses `Latin1_General_CI_AS_KS_WS`. Their direct concatenation fails at query compilation. The diagnostic resolved the result type for the following candidate with no error.

```sql
SELECT CONCAT(name COLLATE DATABASE_DEFAULT, ':', delete_referential_action_desc COLLATE DATABASE_DEFAULT)
FROM sys.foreign_keys
WHERE parent_object_id = OBJECT_ID(N'dbo.AccountCatechistLinks') ORDER BY name
```

The candidate keeps the same projected values, filter, sort, and assertions. QA owns any replacement and must approve a refreshed lock before the next focused run. The implementation uses the approved restrictive foreign keys and keeps the database collation at its existing setting.

## Additional verification and review inputs

- `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api --context CatalogDbContext` exited 0. EF reported no pending changes.
- `dotnet ef migrations script 20261221000000_AddLessonSchedules 20261227000000_AddAccountCatechistLinks --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api --context CatalogDbContext --no-build` generated the additive SQL saved with the protected review copies.
- `git -c core.whitespace=cr-at-eol diff --check` passed over the tracked authorized scope. The two manifests cover all 22 authorized paths, including the production and test additions. The before bytes were reconstructed from the approved base and checked against the saved manifest. The after copies were verified against the tested file hashes.
- The protected copies are retained in `C:/Users/Admin/AppData/Local/EYMManagement/assign-catechist-to-account-review-snapshots`. The manifests are [scope-before.json](scope-before.json) and [scope-after.json](scope-after.json). Independent Converge remains with the coordinator.

Test output SHA-256 98CFE0493F7ECCCFC8C993A88604B5A1ED596F2237A01A95A81792D98E291CD6.

```json workflow-closure
{
    "snapshot":  [
                     {
                         "path":  "workflow.project.json",
                         "sha256":  "C3E3D3906CE5C96265D1E060F204A20FBF599ACAC4B31A150C82789510ED10DC"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Access/AccessRequests.cs",
                         "sha256":  "FFC6DCCF27704B423B0AFDB74BB77EABD144FF9DCABD7D552BFE368E4477F9AC"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
                         "sha256":  "EDE3E5153C38433D2C3B0F7C01CB8A69A220207CD8E37B9469CC3C6BFF1E5A4F"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
                         "sha256":  "21E8CCECD487D288DD10F20B51104AE74F71C92C3DC7802030CB6FE9E1316E51"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Access/AccessContracts.cs",
                         "sha256":  "51823D49035B5E44AD6EB78F2B8D5BBE26DE096C2664851A66C53CF13C84A996"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Access/AccessUseCases.cs",
                         "sha256":  "E7EDE5E3F36DC764EC60922866B9CFEB5F315EC23E7B3D8DB9D5C9E03C492799"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Contracts/ICatechistAccountLinkReader.cs",
                         "sha256":  "5AA58780AB9A73BAB7AA8DB48EB72B1122DD33C1A1851B9EE69F7FFB0DAFFE3A"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs",
                         "sha256":  "396520C2920AE4BE20BB8247B64287B2B5D0CC6CFFC08538B6F14B562E95BF33"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccountCatechistLink.cs",
                         "sha256":  "F378D33B1B834E99ABAB5243286A95CB9AB2668AC72A3BBF424936EBE280E635"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccountCatechistLinkStore.cs",
                         "sha256":  "517E48C3622726696E50058E119000B6F7EFF900165D1A531B374EEFD2816866"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccessModel.cs",
                         "sha256":  "C52AB0DC87861EFE4AE656A6975F7D466972FA5B67A8FDDECCE97E9A05CABA6E"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccessReadStore.cs",
                         "sha256":  "90F6B5E75296F70135589DC7CDF558C1342C8DD49A017E9FC105583CC3419918"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
                         "sha256":  "726E1F84CBE04CC2B4ECECDB067A3201DA16E82875461A4768A1FCA8C380B53B"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
                         "sha256":  "6439FE0CDF0C47E8E746BDFB3D2F3352B6D1AA249CAF881292B124EA99B6556B"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddAccountCatechistLinks.cs",
                         "sha256":  "0B8949D219D53224FC4EDA48576691C5613C6E67D412795CC5CDFE859CBB994D"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddAccountCatechistLinks.Designer.cs",
                         "sha256":  "3888F903220A86CFF0CD7BA24D3B1F77B150A89006038989F7182BC099C2861C"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
                         "sha256":  "C1C12E40ACBFE8EA3D91F292D605558016FD09B44FF909D551F4597F56B5E0C7"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkTests.cs",
                         "sha256":  "7E98A2412067055BDCB712527F6B64FF21171B56F0A32F8A6D08DF37397DD54E"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkPersistenceTests.cs",
                         "sha256":  "F92499372E3BDC4098744B4E743D5C043CC26447743118B61F4D937B179B2BBA"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs",
                         "sha256":  "7A58A6081816063D5B4E10E2153E3C692255C24BFD4960911B8B10BAA775A226"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
                         "sha256":  "A60CBE91CD5178FDB4E798E46CA03E44415B4D3E19A3436DBEDB661915E86B59"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
                         "sha256":  "4C9D7FA38C7E62CFC935EB00CFB6A1A6262777BA987FBD31FC804D99C2FEBF47"
                     }
                 ]
}
```
