# Implementation evidence — Children and catechists (Stage 7)

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Implementation plan](plan.en.md) · [Tasks](tasks.md) · [Test lock](test-lock.json)

**Status: implementation complete for T2–T5, but the exact full command is NOT green (460 passed, 1 failed). The single failure is a defect in a locked assertion that no contractual implementation can satisfy. A QA request is below. Do not send this state to Converge until QA resolves it.**

## Tested state

- Source revision: `f19b34d2f78e91a850139d29157770e8a71e81cd` plus the uncommitted changed paths below. No commit, push, dependency, workflow, config, original-migration or test change was made.
- Approvals and lock: `CheckApprovals passed for children-and-catechists.` (exit 0) and `CheckTestLock passed for children-and-catechists.` (exit 0) before the first source edit, immediately before the final full run, and again after it. Lock inputs SHA `AC90EF503B31B06DB789431CEF0D030C101CF88051F43E8C6325C58E9DCFD92E` unchanged. Run through `\C:\Users\Admin\AppData\Local\Temp/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe`.
- Hash comparison: SHA-256 of every file under `src` and `tests` (excluding `bin`/`obj`) taken before the final run and after it was identical (0 differences). No file under `tests` changed from the locked state.

## Exact full command

`dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`

Result: exit `1`; `Failed!  - Failed:     1, Passed:   460, Skipped:     0, Total:   461, Duration: 1 m 42 s`. No compiler warnings or errors. Baseline before implementation: 267 red / 194 passed of 461. Pre-feature baseline of 197 tests remains green.

## The one failing test and why it is a locked-test defect (QA request)

`ChildrenAndCatechistsPersistenceTests.Fresh_database_records_both_migrations_in_order_and_creates_the_feature_schema` fails at `ChildrenAndCatechistsPersistenceTests.cs` lines 238–250 with `SqlException 451: Cannot resolve collation conflict between "Latin1_General_CI_AS_KS_WS" and "SQL_Latin1_General_CP1_CI_AS" in add operator`.

The failing statement is the foreign-key metadata query that concatenates `fk.name` and `pc.name` (database default collation) with `OBJECT_NAME(...)` and `fk.delete_referential_action_desc` (catalog collation `Latin1_General_CI_AS_KS_WS`). It is invalid before any feature code is involved: the same expression run on an empty default-collation LocalDB database containing one two-table foreign key raises the same error 451. The fixture creates databases with `CREATE DATABASE` and no collation, and the feature spec offers no contractual way to change the database collation, so no production change can make this assertion run. Earlier assertions in the test (migration history order, columns, types, nullability, audit columns, `PK_CatechistAssignments` key order, reverse index) pass; the statement at 238 aborts the test before the FK, unique-index, trigger and snapshot-mode assertions that follow it run.

Requested QA action: replace that query with a collation-neutral expression (for example add `COLLATE DATABASE_DEFAULT` to each term) and re-lock. I did not edit the test or lock. To show the contract is met, the same checks were run outside the test suite against a scratch LocalDB database (created with snapshot mode on, migrated with `dotnet ef database update`, then dropped), using the identical predicates with `COLLATE DATABASE_DEFAULT`:

- `__EFMigrationsHistory`: `20261211000000_InitialSqlServerCatalog`, `20261213000000_AddChildrenAndCatechists`.
- 28 feature columns with the expected types (`Children`/`Catechists` `DateOfBirth` is `date` not null, optional strings `nvarchar(max)` null, `ParentPhone` only on `Children`, no `AcademicYearId` on `CatechistAssignments`; `Status`, `CreatedAt`, `UpdatedAt`, `CreatedBy`, `UpdatedBy` on all three).
- `PK_CatechistAssignments` on `ClassroomId, CatechistId`; `IX_CatechistAssignments_CatechistId` non-unique on `CatechistId`.
- `FK_CatechistAssignments_Catechists_CatechistId:Catechists:CatechistId:NO_ACTION` and `FK_CatechistAssignments_Classrooms_ClassroomId:Classrooms:ClassroomId:NO_ACTION`.
- No unique non-primary index on `Children` or `Catechists`; triggers unchanged (`TR_AcademicYears_NameKey`, `TR_Classrooms_ClassCodeKey`, `TR_Divisions_NameKey`).

## Task and criterion evidence

| Task | Result |
| --- | --- |
| T2 relational model and migration | Three audited entities and `CatalogModel` mapping, additive migration `20261213000000_AddChildrenAndCatechists` generated with the pinned repo-local `dotnet-ef` 10.0.16 and renamed consistently (file names, designer `Migration` id, history row), snapshot updated; `dotnet ef migrations has-pending-model-changes` reports none. The initial migration is untouched. `Down` drops assignments, children, then catechists. Fresh, predecessor-upgrade and restart/second-host tests pass (`Predecessor_database_upgrade...`, `Upgraded_predecessor_database...`, `Committed_feature_records_are_read_back_unchanged_by_a_second_host`, `Feature_rows_carry_creation_and_update_audit...`, the two migration-history checks in `PersistenceTests` and `SqlServerConfigurationTests`). |
| T3 person CRUD | `PersonCatalogTests` all pass: both CRUD flows, `Location`, accents/trimming, optional clears, phone and date boundaries (Vietnam midnight with frozen clock), binding vs validation, nil and missing routes, distinct duplicates, canonical-UUID tiebreak. |
| T4 staffing, restrictive deletes, provider mappings | `CatechistAssignmentTests` all pass; `ChildrenAndCatechistsPersistenceTests` provider tests pass: pair key `2627` to `duplicate_assignment`, insert `547` to field `400`, parent delete `547` to `resource_in_use`, vanished rows to `404`, CL-01 cancellation, CL-02 unrelated `2627` stays safe `500`, rollback after save, simultaneous duplicate adds (one `204`, one `409`), and both orders for each parent through the writer gate. |
| T5 privacy, audit, restart | `HttpContractTests` pass for all 10 request-log targets (structured `Path` is the canonical static route template or exactly `unmatched`), the safe-envelope cases and the Development OpenAPI contracts; `AuthorizationTests` pass. |

Criterion to evidence: AC-01 / TC-01 `AuthorizationTests` and log targets; AC-02–AC-08 / TC-02–04 `PersonCatalogTests`; AC-09–AC-15 / TC-05–07 `CatechistAssignmentTests` and the persistence mapping/concurrency tests; TC-08 `HttpContractTests`, `PersistenceTests`, `SqlServerConfigurationTests` and the migration tests (one assertion group blocked as above).

## Implementation notes and caveats

- Request logs: `Program.cs` logs `RouteEndpoint.RoutePattern.RawText` with a terminal `/` trimmed (route-group empty routes can end in `/`) while keeping placeholders and constraints; no matched endpoint yields exactly `unmatched`. The `Path` property name is unchanged.
- `Catechists` is mapped with `UseSqlOutputClause(false)` (EF otherwise issues `DELETE ... OUTPUT`, which surfaces the restrictive foreign-key error while results are read instead of while the command executes, so the locked provider test `Pair_added_by_another_session_after_the_check_maps_a_parent_delete_to_resource_in_use(catechist)` observed no `547` signal). This only changes the generated delete command, not the schema; `Classrooms` already behaves this way through its trigger metadata.
- `resource_in_use` problem title changed from "still used by a classroom" to the generic "The resource is still in use." because it now also covers assignments. `duplicate_assignment` has its own safe title.
- Phone rule is implemented as a single-pass state machine in `PersonCatalogValues.IsValidPhone`; birth-date rule converts the injected `TimeProvider` to `Asia/Ho_Chi_Minh` (with the Windows `SE Asia Standard Time` id as lookup fallback).
- Generated upgrade script (initial to feature): one transaction creating `Catechists`, `Children`, `CatechistAssignments` (pair PK, two `NO ACTION` FKs), `IX_CatechistAssignments_CatechistId` and the history row; no change to existing tables, triggers or snapshot mode. Rollback is database backup (`Down` drops the three tables and their data).

## Changed paths (SHA-256 before and after; `absent` = new file)

Only authorized `src` paths from Tasks changed (38). Only the paths listed here and this file were written.

| Path | Before | After |
| --- | --- | --- |
| `src/EYMManagement.Api/Program.cs` | `6C956694A619E7F06FE1769EFA5830715DE500BA8AAF7A010C1C01F281AE0F9C` | `EEABD72B6FA7D868EF5DA6D94355C25D3450CEF36D4323F17A19C13B8553D70F` |
| `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs` | `6D0594D7486D2C28B2B6D121AFBAA35B093DFF7EFDA994676B42C4962024193A` | `4D31CF1F0161F269E5DCDCD386814B24FE414268F9D390B047170F56388E3E9F` |
| `src/EYMManagement.Api/Catalog/CatalogOpenApi.cs` | `19599A7903CA5450F9D18D9FE5C51D39B1D197E2E5F80B3CE64B54A70FCDD933` | `336332A5F1AF4DC4680DB4494D50A9137744113279CC1F590771DF479D045933` |
| `src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentEndpoints.cs` | absent | `27FEDAE344A30E74D12225AF226CC565AE5A292495EF43DB769B274BFF678C96` |
| `src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentRequests.cs` | absent | `10E78920B5B34CA2183A90BDC85E1150D9A429F923C0493F9B4E2A11400F24BD` |
| `src/EYMManagement.Api/Catalog/Catechists/CatechistEndpoints.cs` | absent | `54C27077CC73DE9ED9FA3014088D34B4E9D30385F57EF7C375CE0B08DFD5242F` |
| `src/EYMManagement.Api/Catalog/Catechists/CatechistRequests.cs` | absent | `DF9921C3FD8C3C89C325EF2FE033BC3B15F36768248FABA0C43410223AC29996` |
| `src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs` | absent | `4AFFBBEFFF813C827D08EC045F08F8F79A9514AAECE39D425A30FD76C1103CAC` |
| `src/EYMManagement.Api/Catalog/Children/ChildRequests.cs` | absent | `4F5AA4F627A46DB2EFCFE0B0B84F53A58FBD58A2554A3C161611F24E88B7B0F6` |
| `src/EYMManagement.Api/Catalog/Classrooms/ClassroomEndpoints.cs` | `12FC6BDF2CCACBD2975E54B44BDF0538CFD97C8F0C2B88CAF30FFF25CEBB9181` | `25C20291CCC59985FE3FF55E36D4E97A374485323672B5ED32591ABD1CB6872E` |
| `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` | `BE08D2FDFAB2D9FED38F174B27FE947901471E2AE90BB3C6954AE85CBD74DEFD` | `B2EA055F7625085E4B093634B079092EA513E2D3019752E7175384F8A58D91D3` |
| `src/EYMManagement.Application/Catalog/PersonValidationRules.cs` | absent | `517612F151950E4356CE486A2AE5E63B0F4E1F15D6F5D64C198EFF3CD6A5E62D` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/CatechistAssignmentDto.cs` | absent | `42E65F91ECFA60CEE063F5995808DA73EDFB6D397E8B2E96C23A9AC9B750C130` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/CreateCatechistAssignment.cs` | absent | `990A4A735CD300202D6F71270D231B40DD3CD64018B70BEDCA1095DB6FCE8A10` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/DeleteCatechistAssignment.cs` | absent | `D5E9C6B9B93BEF7E4431E3B128C1E6C7BA435871E73AA5FB67EDEA2162925061` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs` | absent | `366520C63FF75903DF5942F2362506D1AAA7DC5F41348223B6EF487A488F4613` |
| `src/EYMManagement.Application/Catalog/Catechists/CatechistDto.cs` | absent | `D60A9ABBEB14AD9BECBA130BAEED5CF95DB9D95FA96BC993FA8EF1040478DF25` |
| `src/EYMManagement.Application/Catalog/Catechists/CreateCatechist.cs` | absent | `7C486906AD1E583405B7A15254AC4959CF93A2B7A56E6048920EA798E8FCC5FC` |
| `src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs` | absent | `7ADC5F5B7C76413C0CCC405C7221EE583E7D256A4FC5248D7310EA9F9571988B` |
| `src/EYMManagement.Application/Catalog/Catechists/GetCatechist.cs` | absent | `BB0F238C43DE7413249151753B5D37D24BD822FC3FEDFB62B49E787DAE43BE6E` |
| `src/EYMManagement.Application/Catalog/Catechists/ListCatechists.cs` | absent | `425384E01CECBAD331511F96D643558CEF6FCFD04A6234BC6D16E5D8C65A74E9` |
| `src/EYMManagement.Application/Catalog/Catechists/UpdateCatechist.cs` | absent | `770820158766AA41335BF784679A6838E33875542B5F16C02DB14596CC94C47B` |
| `src/EYMManagement.Application/Catalog/Children/ChildDto.cs` | absent | `1039B92636053DC7F222685C4811C4B29C79220940A416F100E0B500895044AD` |
| `src/EYMManagement.Application/Catalog/Children/CreateChild.cs` | absent | `951A348F425C54C0C899C4170CA6AC2B1D24D76744A112F54587B9F6861F8181` |
| `src/EYMManagement.Application/Catalog/Children/DeleteChild.cs` | absent | `C4207027B3BB702F460307985BB69FCF5BED90B450BC689D2DC0F6C703C49ED9` |
| `src/EYMManagement.Application/Catalog/Children/GetChild.cs` | absent | `77C9696ECB9319851EEC348C071C5DCE211F57A68EF0B76CE283EBC6784E25C8` |
| `src/EYMManagement.Application/Catalog/Children/ListChildren.cs` | absent | `E038F12C280D7C90BD0F53655C0ADB8A1255B0769913F425E17A9BC969C14CD7` |
| `src/EYMManagement.Application/Catalog/Children/UpdateChild.cs` | absent | `332F1196EFC3643CF91C77362647A185D46AF0D0A6764F67F69174BEFA49048D` |
| `src/EYMManagement.Application/Catalog/Classrooms/DeleteClassroom.cs` | `3F48DCDCA247C7C074356860702A7F60A04CEDDF044D37184B801D1211A7BDCE` | `A2E8C0D35FCA3C5BCEB2453D6B61A749EC7E93D753F5063E39B2D82DACC619A9` |
| `src/EYMManagement.Domain/Catalog/PersonCatalogValues.cs` | absent | `0B38C8E20BF6C33F854382C30459C9CF0C9AFF106185D5BC5D11E5687FA9211B` |
| `src/EYMManagement.Domain/Catalog/CatechistAssignments/CatechistAssignment.cs` | absent | `314954C55A6B8FC9A603562634CD31332315E09DA4B0E60188C5E3A456DBDBD9` |
| `src/EYMManagement.Domain/Catalog/Catechists/Catechist.cs` | absent | `7AB456170B9AE5A68CF6144DB3A01FCEDE2895E279F4B70BC222A3ECF84EEE04` |
| `src/EYMManagement.Domain/Catalog/Children/Child.cs` | absent | `B00E2C90CAAA4808A3FCF51CAF5F0896DF2B61BD57E1356A380BD1F303343203` |
| `src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs` | `14EF85B94BB532E1028AD5F60753711826863CC54C5196A31BFACBDB1442E6CB` | `CA567A2DE6B5497DFCEBB3BFECC7B5BC0C8046F6021FCC2876CB2F99AC1FAA40` |
| `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs` | `819E053812E7874DFBA188ABA7618D1530D485D18BA39F08A5FA23FB442B880A` | `F4A8B0E5A975291A027ED929901B52CBAF55CBFE63D3B0A5208760806F425868` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261213000000_AddChildrenAndCatechists.cs` | absent | `A4F4E08B88270663E092D9382E3238780AB1C5BE36FF77205789769374A391CB` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261213000000_AddChildrenAndCatechists.Designer.cs` | absent | `EFCC4181BE01BF7AA3850A4FD41DCBD907FC606C368ADACDD378DE36129EEF40` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs` | `C64D64FC7D2394074F203AA474C8F8BD081CFD776FBC265089B1DA32246A6445` | `D36D891A087A0275BCC1D67A5BFDC0A5E78190ABD71A0BBB283814E3057131CC` |
