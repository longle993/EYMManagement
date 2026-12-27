Status: PASS

# Hard Checklist for current-academic-year

Stage 5 · Codex profile · Independent qa-test-engineer · Round 3

- Fresh project chat reference (T3 runtime) mcp:launch:273802ec3a33cfae75659498e60034473e1b89cc3d15e209f650087a18d317b7. Codex thread 01a2b5de-dbfd-7f00-8922-4392ee5a98f7.
- Checkout D:/LongLe/Code/EYMManagement-current-academic-year on codex/current-academic-year at a6de67cedb2175291df9cd06d2c9d40e0928b12f.
- The English handoff was the first project artifact opened. Its SHA-256 is 4E4500CB98AD05CA497BD81BC9D229514706517C57741DF4570DDC406A634632.

## Fingerprints and approval check

All 16 handoff fingerprints matched. The baseline manifest covers the same 22 paths as the Tasks scope. Every existing path matched its expected SHA-256, and all six planned additions were absent. The archived pre-Checklist configuration also matched its baseline fingerprint. [Handoff](handoff-checklist.md) · [Baseline](baseline.json) · [Tasks](tasks.md#authorized-scope)

The checkout's [workflow verifier](../../../workflow/scripts/Verify-Workflow.ps1) (7F8DBB9443E6AFFFC9D887EF6D2609249457ECC7BC1971D1F27E12305E364911) ran CheckApprovals for current-academic-year under PowerShell 7 and returned exit 0 with “CheckApprovals passed for current-academic-year.” The recorded business candidate digest is 2FFA308F09636D047E3CB13D437BEFC8EA260504268C7F2ACB889CBCAD66D37A. The recorded Plan candidate digest is 11D24F312DF1BCB70646AAB14A9C741E2D01C9B7DD2461196D081F1CABB38976. [Business approval](approval-business.json) · [Plan approval](approval-plan.json)

| Frozen input | SHA-256 |
| --- | --- |
| docs/features/current-academic-year/spec.business.en.md | FE00747B3CD4A867FC43E388FC2AC9CF6FDC3D2C9A0FD96C5CD346C68E93BF70 |
| docs/features/current-academic-year/spec.technical.en.md | 9193D14BEC4F284232F4A8B75618D80D1BE4F573C7051BB0BF42B1BE936561BC |
| docs/features/current-academic-year/plan.en.md | 01836D8117FFEFCE90B303B4BA691F4A80C729519AB512A02D75CABDD2FE6A08 |
| docs/features/current-academic-year/approval-business.json | 16CB42D8147E4BD9660E70C014997BDB4652DE0367142B6AFA4E01FD134F075C |
| docs/features/current-academic-year/approval-plan.json | F1550B141D226084CA2B118E8AAAE980E9D05AB24DE3F344937531F911F59783 |
| docs/features/current-academic-year/analysis.md | F457177F9FB54EE5381D2BC1732FD60BF50C9616F944DAA5AC39449CDE1AB755 |
| docs/features/current-academic-year/tasks.md | F2DC169E78EF4D1A321063F043BE42C7ABAE60ECF0815FBDE5DDCF840B08DA67 |
| docs/features/current-academic-year/baseline.json | C9C24BCA45D1BE904E38D53DF79DA286A1D163312E6AB2BDEA7474B6C2E6F5FF |
| AGENTS.md | 035E373B113678569A2FB2CB3C5FD3250239BB4AC6865243B698D4601D88608A |
| workflow/modes/HARD.en.md | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| workflow/templates/handoff-checklist.md | 098ECCBD4F5295349A2EB6BF7A4B0EAB6A0134815A5D5FFD4587AE99550953AA |
| workflow.project.json | 51F181F523AFF2B8E58B5385A7D361E737197835D2A46DD3F9EB1A6C5A02514E |
| docs/context/technical/README.md | 20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B |
| .agents/skills/csharp-api-template/references/eymmanagement.md | 83DBAF9B03298E32751C474D2F63FAEAA561223D951D989E60033427FE1B1FC8 |
| docs/features/current-academic-year/checklist-round-1/checklist-report.md | 92B40A02188D7DEECD4326B40DE29F04C622D329EF6B3F72706506AAE9AB78E1 |
| docs/features/current-academic-year/checklist-round-2/checklist-report.md | 9727B9F65C364D207A7912E1BD100EE79522DF0E7BC044B77891903CE08F11E4 |


## Prior findings

| Finding | Disposition | Verified evidence |
| --- | --- | --- |
| QA-01 | Resolved | The verifier selects the approved unfiltered API command and fingerprints both supplemental test projects, the linked API fixture, Directory.Build.props, and global.json. Units 1 and 4 require separate lesson and pagination runs against the same snapshot and lock checks around implementation. |
| QA-02 | Resolved | I inspected the five saved lock scopes. The four recursive Acceptance locks for jwt-identity, excel-import-export, catechist-classroom-excel, and catalog-excel-openapi-followup cover each of the three planned additions and the PersistenceTests.cs edit. The lesson-scheduling project scope covers the LessonSchedulePersistenceTests.cs edit. Tasks names every affected path and requires pre-write QA authorization and later approval of the exact replacement candidates. |
| QA-03 | Resolved | A read-only invocation of the checkout verifier's Get-TestInputs returned 50 fingerprinted files. These include the API project file, Acceptance/CatalogApiFactory.cs, WebAccess/AccessAdminReadTests.cs, and WebAccess/AccessMeTests.cs. The API project uses SDK default compile inputs, and the command has no test filter. The current override covers the full API project directory. |

## Criterion coverage and test intent

Criterion sources are the frozen [business spec](spec.business.en.md#acceptance-criteria) and [technical spec](spec.technical.en.md). The [test strategy](plan.en.md#test-strategy) and [Tasks](tasks.md) provide the scenarios and units. Covered means the planned test can observe the contract using the existing fixtures.

| Criterion | Plan evidence and units | Observable result | Checklist |
| --- | --- | --- | --- |
| AC-01 | Fresh and predecessor startup, 1, 2, 4 | Compare seeded years, relationships, and audit fields after upgrade and read all flags as false. | Covered |
| AC-02 | Create, update, and projections, 1–4 | Make a selection through POST and PUT. Check the sole persisted flag and the selected ID and flag in saves, both lists, detail, and lookup. | Covered |
| AC-03 | Ordinary writes and rollover, 1–4 | Create with false, null, and omission. Update with null or omission and reselect the current year. Advance the fixture clock across rollover and verify selection after restart. | Covered |
| AC-04 | Switch and rollback, 1, 2, 4 | Switch to new and existing targets. Order competing writers and check the sole committed flag. Inject failures and compare both years with their prior committed state. | Covered |
| AC-05 | Clear and deletion, 1, 2, 4 | Assert replacement conflicts and surviving selection. Exercise both select/delete orders and deletion of former current years with and without dependents. | Covered |
| AC-06 | Classroom scope, 1, 3, 4 | Use the lookup ID and compare row IDs, filtered page totals, workbook rows, and empty results. | Covered |
| AC-07 | Assignment scope, 1, 3, 4 | Check both route years and page totals with classroom and catechist filters applied together. | Covered |
| AC-08 | Existing ID behavior, 1, 3, 4 | Check explicit and omitted classroom reads with and without a designation, plus established invalid and unknown ID outcomes. | Covered |
| AC-09 | Initial lookup, 1, 3, 4 | Confirm the missing-selection problem and continued access to the year catalog. | Covered |
| AC-10 | Permission matrix, 1–4 | Check anonymous and forbidden outcomes, CREATE-only ordinary POST, both grants for true POST, UPDATE for PUT, DELETE enforcement, and independent read/export grants. Compare persisted state after denial. | Covered |
| AC-11 | Ownership and existing scopes, 1–4 | Compare earlier-year ownership and representative global and date-scoped reads after switching. Reuse existing write, import, and deletion regressions. | Covered |
| AC-12 | Previously retrieved ID, 1, 3, 4 | Read A, select B, check classroom and assignment rows for A, then confirm a fresh lookup returns B. | Covered |
| TC-01 | Lookup HTTP contract, 1, 3, 4 | Check the 200 DTO and the 404 problem code and title, authorization, and declared OpenAPI responses including 503. | Covered |
| TC-02 | POST HTTP contract, 1–4 | Check nullable and malformed inputs, grant combinations, preserved state after rejection, and 201 with the DTO and existing Location. | Covered |
| TC-03 | PUT HTTP contract, 1–4 | Check keep, select, and require-noncurrent behavior, invalid input, replacement conflict, and missing targets. Compare the returned and stored values. | Covered |
| TC-04 | DELETE HTTP contract, 1, 2, 4 | Check the delete grant, replacement code and title, dependency conflict, and eligible deletion. | Covered |
| TC-05 | Related API contracts, 1, 3, 4 | Verify records, totals, workbook contents, independent grants, and route-specific errors for explicit, omitted, and previously retrieved IDs. | Covered |
| TC-06 | SQL Server migration, 1, 2, 4 | Verify the bit/default and filtered unique index on real SQL Server. Require an attempted second true row to fail on the named index. Exercise normal app writes and verify upgrade, fresh startup, and downgrade with relationships preserved. | Covered |
| TC-07 | Grant recheck under the writer lock, 1–4 | Pause after route authorization and before lock acquisition, commit grant revocation via Access, then assert 403 and unchanged persisted state and audit. Cover both required POST grants and PUT UPDATE. | Covered |
| TC-08 | Transactional switch and audit, 1, 2, 4 | Read the old committed selection between flushes and the new selection after commit. Inject failures before the final flush and before commit. Compare target fields, both flags, and audit after rollback, and verify both rows' audit after a successful switch. | Covered |

## Source and fixture review

- I inspected source directly because this checkout has no Graphify graph. The academic-year DTO and command callers are within the named scope. Existing related entry points filter by the caller's year ID. The assignment predicates apply before paging. The proposed behavior can reuse these routes and grants. [Academic-year endpoints](../../../src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs) · [Classroom list](../../../src/EYMManagement.Application/Catalog/Classrooms/ListClassrooms.cs) · [Workbook reader](../../../src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/ClassroomWorkbookExportReader.cs) · [Assignment list](../../../src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs)
- The existing catalog gate takes a transaction-owned SQL Server application lock with a five-second wait and ReadCommitted isolation. Startup checks RCSI. The permission handler expects one declaration, and Access grant updates use the same catalog gate. Scoped fixture interceptors already support controlled acquisition and commit failure. The tracked audit interceptor supplies the actor and UTC timestamp. These seams support the planned bounded races, independent reads, revocation, and rollback observations. [Writer gate](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs) · [Permission handler](../../../src/EYMManagement.Api/Security/CatalogPermissionHandler.cs) · [Grant writer](../../../src/EYMManagement.Infrastructure/Access/AccessRoleStore.cs) · [Audit interceptor](../../../src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs) · [Concurrency fixture precedent](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs)
- The migration tip is 20261221000000_AddLessonSchedules. The LocalDB fixture can migrate an isolated database to a predecessor, seed it, and start the real app. Validate SQL Server filtered-index session settings through normal connections and distinguish duplicate-index rejection from connection or trigger errors. Preserve the ordered migration history and lesson migration adjacency with its schema and grant checks. [Startup migration](../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs) · [Migration fixture precedent](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/MigrationTests.cs) · [Catalog history assertion](../../../tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs) · [Lesson history assertion](../../../tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs)

## Blocking findings and next gate

No blocking Checklist findings. The coordinator reports that all five historical lock checks passed on a separate recovered exact-byte archive. This review independently verified their saved scope and received the recovery as intake evidence. At Stage 6, the coordinator and the approval owners must reconcile the historical records against that evidence, and QA must authorize the exact paths and reasons before any protected test addition or edit. Independent QA approval of successor locks follows review of the resulting inputs and run evidence. Existing records and their histories must be preserved. [Historical recovery](analysis.md#second-checklist-resolution) · [Test authorization sequence](tasks.md#test-lock-scope-and-write-authorization)

This result records static Checklist review. Executable feature tests and SQL Server migration outcomes belong to the Test and Implement gates.

