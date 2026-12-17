# Implementation evidence for identity and role permissions

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Plan](plan.en.md) · [Tasks](tasks.md) · [Test lock](test-lock.json)

Profile `spec-driven-workflow-mixed`. Stage 7 implementation in the shared checkout. Cursor Grok 4.7 Medium. Git HEAD `6a6369124625cf52ec6993b0f51e0885b71cba69`. No commit, no push, and no pull request.

**Status.** Green for independent Converge. The locked command exits 0 with 465 passed, 0 failed, and 0 skipped.

## What shipped

U01 through U05 are in the working tree. `CatalogDbContext` now includes Identity, the permission tables, and `AccessSession`. Startup applies migration `20261214000000_AddIdentityRolePermissions`, then provisions the built-in Administrator, one account, one membership, and 23 grants in the existing writer-gate transaction. A later start sees that role id and leaves credentials, memberships, and grants unchanged. Login stores only the SHA-256 digest of a 32-byte `eym1_` bearer and returns it after that row commits. Catalog and administration routes use that bearer. Each catalog route declares one `Permission` pair. The group policy denies a missing, unknown, or duplicate declaration. `CatalogAuthorization.cs` and `CatalogAuthOptions.cs` are gone, and the API project no longer references the JWT package.

Tests, locked configuration, and approval records were not edited. No test defect remained after the production fixes below.

## Checks

PowerShell 7.6.11 at `C:\Users\Admin\AppData\Local\Temp\eym-catalog-workflow-pwsh-7.6.11\pwsh.exe`.

| Check | When | Exit |
| --- | --- | --- |
| `Verify-Workflow.ps1 CheckApprovals identity-role-permissions` | Before production edits | 0. `CheckApprovals passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckTestLock identity-role-permissions` | Before production edits | 0. `CheckTestLock passed for identity-role-permissions.` |
| `dotnet ef migrations has-pending-model-changes --context CatalogDbContext --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api` | After the migration and again after the green suite | 0. `No changes have been made to the model since the last migration.` |
| `dotnet ef migrations script 20261213000000_AddChildrenAndCatechists 20261214000000_AddIdentityRolePermissions --context CatalogDbContext --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api --output .artifacts/access-migration.sql` | After the migration | 0. 7551 bytes. The script creates access and Identity auxiliary tables only. |
| `Verify-Workflow.ps1 CheckTestLock identity-role-permissions` | After the green suite | 0. `CheckTestLock passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckApprovals identity-role-permissions` | After the green suite | 0. `CheckApprovals passed for identity-role-permissions.` |

## Exact full command

`dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`

Result, exit 0.

```text
Passed!  - Failed:     0, Passed:   465, Skipped:     0, Total:   465, Duration: 3 m 21 s - EYMManagement.Api.Tests.dll (net10.0)
```

Wall time including restore and build was about 3 minutes 27 seconds. The command ran after the production fixes below, against the file hashes in this note.

Two earlier filtered runs failed in production code and were fixed before this green run.

- OpenAPI published nullable schema types as JSON arrays. The locked access document expects a single `string` or `integer`. Login, registration, and role creation now publish those response schemas directly.
- The console sink rendered the level inside a timestamp bracket, so the locked 500 log line did not contain `[ERR]`. The sink template is now `[{Level:u3}] {Message:lj}{NewLine}{Exception}`. The error log still omits the exception object.

Filtered confirmation before the full run: `AccessMigrationTests` and `IdentityAccessTests`, 26 passed, exit 0.

## Tested production hashes

SHA-256 of the file bytes after the green run. Deleted paths are absent.

```text
33009A9B44F779CF33609E087C11EDE57945DD1389CB29AC512BA5CCF8F1D2E1  src/EYMManagement.Api/Access/AccessEndpoints.cs
55D7B43DCAE08F6A5CBA2494C03A915A1EEB1E4FDFA3C6A68DCA919B7B043CAB  src/EYMManagement.Api/Access/AccessRequests.cs
5A4840D100BF490FB3379FF0E03DC561B6ED6E2E867EBAA10FBEBB9BCB529C23  src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs
FF457D5DFC05D6814B642235711832D4F84F54202A60EC341E36B517C16541DD  src/EYMManagement.Api/Catalog/CatalogEndpoints.cs
3A89C3BCB577153FB41ED695D36565B65A580E07A7B00A99AD70C5EA249DF510  src/EYMManagement.Api/Catalog/CatalogOpenApi.cs
C02CE54EFD65CFB48465A9F89FD07C5A507B78A8002D8AD1771EB854215E712F  src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentEndpoints.cs
F3B5189B730020F07610E83206B16CB50C2F4D7C18507AF88D08BB36FE34D4A0  src/EYMManagement.Api/Catalog/Catechists/CatechistEndpoints.cs
B98F473CADFA3CF28003F9B38D15C5BAA176EC98A88E6D54F60F5ED460721460  src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs
1488EDF0D6DE18423BB16CD3CF3228D3CF9B4CBDE9B68D5AD54D20C08B11A978  src/EYMManagement.Api/Catalog/Classrooms/ClassroomEndpoints.cs
30FAD06F694179D37C4D1B7F335DA2BBBE18C4BE0E7A6ECE167558DE0452F4F3  src/EYMManagement.Api/Catalog/Divisions/DivisionEndpoints.cs
DC1E78AAB87969C1485A64E6A78B29F2693C011358E68FF1336160FB43376C6F  src/EYMManagement.Api/EYMManagement.Api.csproj
0FB65589EFB0936A00ADC52D83986D0AF3B2297804698A73DFDA059FB1ED87ED  src/EYMManagement.Api/Errors/CatalogProblemHandler.cs
28D3B3705F3D80ED83731D4A47D5548F3F112D22DACB9A82602574DEAD8EFF57  src/EYMManagement.Api/Program.cs
244B4B7383BF7802F4895A7977798BB27304FC8EA132303D287BB555B9875B19  src/EYMManagement.Api/README.md
57844EA23D2F26A38AD5AA8EAAC6A51C990F3EBAA976F503C287018BD76C6D50  src/EYMManagement.Api/Security/AccessAuthorization.cs
476CA74AAE562947DCD8EB373F047383144183919B40B5ACED76DA481BA9FF0F  src/EYMManagement.Api/Security/CatalogPermissionHandler.cs
717C461822F010E58D7076D00A9A3C719303D6C72720213B416EFB404865247D  src/EYMManagement.Api/Security/CurrentActor.cs
CCFD55DA949E586BF38910D96955723D8F2D4D2C4D38D503C7F3728545FE0E13  src/EYMManagement.Api/Security/PermissionAttribute.cs
EC2135978CC974715A51E6E36698E17D1ACA78E5C88E64D0264225EE9C75145F  src/EYMManagement.Api/Security/SessionTokenAuthenticationHandler.cs
BAAA01355EFDFE9F70763669DB8305EAB2E1C67977FE82D4C5EDEBE1C2A54390  src/EYMManagement.Api/Security/SessionTokenIssuer.cs
absent  src/EYMManagement.Api/Security/CatalogAuthOptions.cs
absent  src/EYMManagement.Api/Security/CatalogAuthorization.cs
EBA6895A41E6CC351399C28D0B88D44846092B61C6509581E698D1F99A959AE7  src/EYMManagement.Application/Access/AccessContracts.cs
F75611FF1D8618F249A04D232B5FE458DEC7A3B9B912101DD64EB4CB13CA2D50  src/EYMManagement.Application/Access/AccessUseCases.cs
EB6D4E6F842A53B532AC214466F65A9A1BC91DC0E5F20B08293D95C2DCCD23BC  src/EYMManagement.Application/Access/CatalogPermissionKeys.cs
CF2AA86BD326363FED7B6D654A3C1AB3B15EFB09942AFACB86FD2BB3ABC81C86  src/EYMManagement.Domain/Access/ActionInFunction.cs
17F20A30171283C011E69D4C140A2CA5C48BCEA676949CF3B83A43F446019D65  src/EYMManagement.Domain/Access/Function.cs
EA115E05F15D664E66BEF882538AF57AC8F4199462B47C510FEA835742457D50  src/EYMManagement.Domain/Access/Permission.cs
FC2DFDAB5C1B356A8B125F336D92E4D6218FACD9D55D44B780E702C56F62C01F  src/EYMManagement.Domain/Access/SystemAction.cs
D5B18FD40461E5A4A9A25688F627C7EF64F767759ADBEB5DC37025E543E57256  src/EYMManagement.Infrastructure/Access/AccessAccountStore.cs
BC1425C9942CB7DA114808C4AB7EC9480ADE632841B8139577A566E0DD64252E  src/EYMManagement.Infrastructure/Access/AccessAuditContext.cs
0A4CB07E96094FB85F7C24BFC6740C2D466133A8F5DBD397E3537B0955DEFBD2  src/EYMManagement.Infrastructure/Access/AccessBootstrap.cs
08E4DE5A0F493670FC7CEE822BFE529D943438205FD81E94DBC83A40A2725807  src/EYMManagement.Infrastructure/Access/AccessModel.cs
C5F9D056DADCE0B65C7153333B99CFEFAC81D7D90C8AED8D9F7D76989BDD5E20  src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs
CAA13E6CC61D2047C32DC57D87DD0379FC10196C6F6C0E13820A852CC78EC0BF  src/EYMManagement.Infrastructure/Access/AccessRoleStore.cs
DC156A65CF1A496C89197C24506FA629B3228E0861A5BDD1F7F5CFDEC26D12D1  src/EYMManagement.Infrastructure/Access/AccessSession.cs
0C3BB0DC8C1AE6BA24181AD3BFA7B2E0F8647FF66D02CF9FF02F38F42825CF98  src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs
E33A4528E6B0F066A343E401742166F6D282A4A58923692FBEC18D4D082EC2A4  src/EYMManagement.Infrastructure/Access/AccessUser.cs
EA34081C03FCA0B2F0F218C6EE9207FF64BEA00A8647234ECD8D73E17DA82832  src/EYMManagement.Infrastructure/Access/AccessUserRole.cs
05694B2B94E3DF5AF0F352B5475105C9979518B7E8E5AC4CF65BA04A87E09E7C  src/EYMManagement.Infrastructure/Access/Roles.cs
A5B39D3D90D762102CF7E3A83793122236BD2CAFD0111020675B482FA7DA921F  src/EYMManagement.Infrastructure/DependencyInjection.cs
3AEC4083973399902D6E2A21FB587E7BEFE1BF3D60BBB3D8498777D7116FEFC8  src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj
CD3F9D75BA3E7B0CED5ED9314AE82130A1F3A771541E3E7ECB0A98336299AD6F  src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs
37AFE1763DD0A2B6C08DBCB23692ADB2977451DF712A31F9FCFD4C852AA3984D  src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs
BC145CC5551E5CF3F11F29876C489D85A64C3695F76259D7962B5BE352A790CE  src/EYMManagement.Infrastructure/Persistence/Migrations/20261214000000_AddIdentityRolePermissions.cs
3BF8FF9FA04FA99CE17E56B8DEA3BFB3DC46E8B11353B0DB2110CA7BBA4B4697  src/EYMManagement.Infrastructure/Persistence/Migrations/20261214000000_AddIdentityRolePermissions.Designer.cs
11222A20FF181765D44D2A3C80AE9B10487178BAEB5B6755DFFC9D0B10CF9BE9  src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs
```
