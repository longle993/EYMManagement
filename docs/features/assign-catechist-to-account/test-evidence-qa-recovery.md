# Independent Hard QA test-lock recovery

The coordinator authored the candidate and assigned this recovery to an independent QA context. I reviewed the candidate in the assign-catechist-to-account worktree at base revision a6de67cedb2175291df9cd06d2c9d40e0928b12f. The prior QA test evidence and implementation failure evidence are retained.

The protected pre-change test file matched the previous QA lock hash F92499372E3BDC4098744B4E743D5C043CC26447743118B61F4D937B179B2BBA. The candidate matches D91C6883674D010EADF74EA477D3A0A846B17FF7CDC337060EF3A518CAC3C47B. The exact diff replaces one line in AccountCatechistLinkPersistenceTests.cs. Both sys.foreign_keys expressions use COLLATE DATABASE_DEFAULT inside CONCAT to resolve SQL Server error 451. For the non-null metadata values, the projection still returns the same colon-delimited foreign-key names and delete actions. It retains the table filter, ordering, and the two expected NO_ACTION strings. The companion test class and the other locked input files match the original lock.

## Focused verification

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.'
```

The command used .NET SDK 10.0.405 and disposable LocalDB fixtures. It exited 0. All 20 tests passed, including both fresh-start and populated-upgrade cases. VSTest reported zero failures and zero skips.

```text
Passed!  - Failed:     0, Passed:    20, Skipped:     0, Total:    20, Duration: 42 s - EYMManagement.Api.Tests.dll (net10.0)
```

The local runner output SHA-256 is BE82AFBBBFB4556156D8C7C4F61B1C3E4675841248CCAAB2E758C721174AA01A. The 22 authorized source paths matched the saved implementation snapshot except for the one reviewed test file before execution. All 22 recorded hashes matched after execution. The tested snapshot follows.

Before replacement, the verifier reported the expected stale feature lock. The six compatibility locks and the feature business and Plan approvals passed. The recovery returns to QA within the saved Hard Implement phase. Converge remains with the coordinator.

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
                         "sha256":  "D91C6883674D010EADF74EA477D3A0A846B17FF7CDC337060EF3A518CAC3C47B"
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

