# Independent Hard QA review of CV-01

QA reviewed the coordinator-authored test update for CV-01 in [Converge round 1](converge-round-1.md) against the [approved technical contract](spec.technical.en.md#status-and-validation). The worktree is based on revision a6de67cedb2175291df9cd06d2c9d40e0928b12f. CheckApprovals passed before replacement. CheckTestLock rejected the prior lock because the submitted test file changed.

The protected pre-change AccountCatechistLinkTests.cs matched the locked SHA-256 7E98A2412067055BDCB712527F6B64FF21171B56F0A32F8A6D08DF37397DD54E. The submitted file matched CDDCB4F79210E4BC3C9015A801D6AECCAB737A1FE37C286EF272B3519E59ADD7. The diff removes the UTF-8 BOM, uses a malformed string to retain the catechistId validation assertion on PUT and DELETE, and adds two requests to the existing test. The reserved nil UUID parses under AccessRules.RequireId. PUT uses it as an absent catechist and checks 404 resource_not_found. DELETE uses it as the expected catechist on an account linked to a different ID and checks 409 account_catechist_link_conflict. The case still checks the original link and empty unlink history. The other locked files match their previous fingerprints.

## Focused red evidence

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.AccountCatechistLinks.AccountCatechistLinkTests.Authorization_precedes_binding_and_unknown_ids_do_not_change_existing_state'
```

.NET SDK 10.0.405 built and ran the one affected test. Exit code 1. VSTest reported one failed, zero passed and zero skipped. At line 191 the nil PUT assertion expected NotFound (404) and received BadRequest (400). The case stopped at that assertion before sending the nil DELETE. Source review confirmed both routes use the same pre-store Guid.Empty rejection in AccessUseCases.cs. The production correction and full locked-command run remain with the coordinator.

The [runner output](test-red-cv-01-output.log) has SHA-256 3621EFF1CF2C2CA89942AA0BE0A4E8AC6AE5156ACB330482344B81824B0041B2. After execution, all 22 reviewed Converge paths matched the prior snapshot with the one approved test substitution recorded below.

QA approves the replacement candidate for the existing test command and scope based on this contract review and the expected red result.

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
                         "sha256":  "CDDCB4F79210E4BC3C9015A801D6AECCAB737A1FE37C286EF272B3519E59ADD7"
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
