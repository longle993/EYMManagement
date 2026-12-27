Status: FAIL

# Independent Hard Checklist, round 2

- Review context — Codex, Stage 5, independent `qa-test-engineer`, GPT-6.2 Sol Medium. T3 identifies this as the first run in a separate project chat bound to the requested branch and worktree. [Current academic year · Checklist round 2](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:a2377e660e10c364a3064f804f3f21a904f18564fdbb0f7a54aaefa7f73428cb)
- Authors listed in the handoff — specification `/root/academic_year_spec`, Plan `/root/plan_flag_design`, Analysis and Tasks `/root`. Independent Plan reviewer `/root/academic_year_plan_review`.
- Checkout — `D:/LongLe/Code/EYMManagement-current-academic-year`, branch `codex/current-academic-year`, HEAD and baseline `a6de67cedb2175291df9cd06d2c9d40e0928b12f`. All 22 authorized paths match the baseline set. The 16 present paths matched their frozen checksums, including the revised workflow configuration, and the six planned new files were absent. The pre-revision configuration archive matched its separate baseline entry. The migration tip is `20261221000000_AddLessonSchedules`. Source was inspected directly because this checkout has no Graphify graph. [Baseline](baseline.json) · [Tasks](tasks.md)

## Frozen inputs and approvals

All 15 fingerprints matched the handoff. The handoff itself hashes to `50142AE7FDCE5CCA49F3CCF1A947E61167CCB613C57E55785FA872EF1BC09111`.

| Project-relative path | Verified SHA-256 |
| --- | --- |
| docs/features/current-academic-year/spec.business.en.md | FE00747B3CD4A867FC43E388FC2AC9CF6FDC3D2C9A0FD96C5CD346C68E93BF70 |
| docs/features/current-academic-year/spec.technical.en.md | 9193D14BEC4F284232F4A8B75618D80D1BE4F573C7051BB0BF42B1BE936561BC |
| docs/features/current-academic-year/plan.en.md | 01836D8117FFEFCE90B303B4BA691F4A80C729519AB512A02D75CABDD2FE6A08 |
| docs/features/current-academic-year/approval-business.json | 16CB42D8147E4BD9660E70C014997BDB4652DE0367142B6AFA4E01FD134F075C |
| docs/features/current-academic-year/approval-plan.json | F1550B141D226084CA2B118E8AAAE980E9D05AB24DE3F344937531F911F59783 |
| docs/features/current-academic-year/analysis.md | 4697BE3E0D5CF87D5AA50AA30BB1C6A18165150273D7ABEA08964B8D9416FA48 |
| docs/features/current-academic-year/tasks.md | 3C2D4A75F297B1C6859FD242302A9BA052AAE1878C4E3E8AE6C16E588A7AD7E0 |
| docs/features/current-academic-year/baseline.json | 2803A712678F5914A67150C69376749B4BF904EEED8377E8550ECD3ED508446E |
| AGENTS.md | 035E373B113678569A2FB2CB3C5FD3250239BB4AC6865243B698D4601D88608A |
| workflow/modes/HARD.en.md | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| workflow/templates/handoff-checklist.md | 098ECCBD4F5295349A2EB6BF7A4B0EAB6A0134815A5D5FFD4587AE99550953AA |
| workflow.project.json | F567E79D1C93EDF14EA249A8AD29EB19A9E963A4638A498E90C36248CCABD17B |
| docs/context/technical/README.md | 20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B |
| .agents/skills/csharp-api-template/references/eymmanagement.md | 83DBAF9B03298E32751C474D2F63FAEAA561223D951D989E60033427FE1B1FC8 |
| docs/features/current-academic-year/checklist-round-1/checklist-report.md | 92B40A02188D7DEECD4326B40DE29F04C622D329EF6B3F72706506AAE9AB78E1 |

The checkout's `Verify-Workflow.ps1 -Action CheckApprovals -FeatureId current-academic-year` returned exit 0 under PowerShell 7 and printed `CheckApprovals passed for current-academic-year.` The recorded business candidate digest is `2FFA308F09636D047E3CB13D437BEFC8EA260504268C7F2ACB889CBCAD66D37A`. The recorded Plan candidate digest is `11D24F312DF1BCB70646AAB14A9C741E2D01C9B7DD2461196D081F1CABB38976`. [Business approval](approval-business.json) · [Plan approval](approval-plan.json)

## Round 1 findings

| Finding | Result for the frozen revision |
| --- | --- |
| QA-01 | The specific omission from round 1 is resolved. The verifier's selected inputs now capture the lesson and pagination projects, the shared API fixture, the API acceptance tree and project file, `Directory.Build.props`, and `global.json`. Units 1 and 4 require separate lesson and pagination runs against the same snapshot, with lock checks before and after implementation. The full primary command has a separate scope gap recorded as QA-03 below. |
| QA-02 | Resolved at Tasks. The three proposed feature test additions and the `PersistenceTests.cs` edit each affect the four recursive API acceptance locks. The `LessonSchedulePersistenceTests.cs` edit affects the lesson-scheduling lock. Unit 1 requires documented QA authorization for the exact affected paths and reasons before any addition or edit. It then requires independent QA approval of each replacement candidate against the resulting files and run evidence. |

The historical `CheckTestLock` runs for `jwt-identity`, `excel-import-export`, `catechist-classroom-excel`, `catalog-excel-openapi-followup`, and `lesson-scheduling` each exited 1 at `Stale business approval.` I checked their saved scopes directly to confirm the overlap above. The failure occurs before test-lock integrity validation. The canonical archive results in Analysis are intake evidence. At Stage 6, reconcile the historical records with their approval owners and get QA pre-write authorization before touching the protected paths. Then submit the resulting replacement candidates and new feature candidate to QA, preserving the approval and lock histories. [Tasks](tasks.md#test-lock-scope-and-write-authorization) · [Historical intake evidence](analysis.md#checklist-findings-addressed) · [Workflow verifier](../../../workflow/scripts/Verify-Workflow.ps1)

## Blocking finding

**QA-03 · Return to Stage 4, Tasks.** The primary command runs the entire `EYMManagement.Api.Tests.csproj` project without a filter. The SDK-style project compiles its `WebAccess` directory, which contains 11 xUnit tests in `AccessAdminReadTests.cs` and `AccessMeTests.cs`. The new feature override limits this project's source scope to `Acceptance`. A read-only probe of the checkout verifier's `Get-TestInputs` confirmed the selected command and scopes and found neither WebAccess file among the fingerprinted inputs. Those tests could change while the feature lock continued to verify, despite being part of the suite used as evidence. Hard requires the command and fingerprint scope to cover the suite. Add `tests/EYMManagement.Api.Tests/WebAccess` to the feature's fingerprint scope to preserve the approved command and keep the existing lesson and pagination coverage. Align Tasks with the configuration and freeze the revised handoff for a fresh Checklist. Fingerprinting WebAccess requires no test edits there. [Project configuration](../../../workflow.project.json#L18) · [API test project](../../../tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj) · [Access admin tests](../../../tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs) · [Access me tests](../../../tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs) · [Hard test-lock contract](../../../workflow/modes/HARD.en.md#test-lock)

## Criterion coverage and test intent

The planned scenarios cover the criteria below. The verdict applies to the frozen suite configuration. Unit numbers refer to Tasks. [Business criteria](spec.business.en.md#acceptance-criteria) · [Technical contracts](spec.technical.en.md) · [Test strategy](plan.en.md#test-strategy) · [Units](tasks.md)

| Criterion | Plan evidence and units | Observable result |
| --- | --- | --- |
| AC-01 | Fresh and predecessor upgrades, 1, 2, 4 | Verify false flags after startup and compare seeded years, linked classrooms and assignments, and audit values with their prior state. |
| AC-02 | Designation and projections, 1–4 | Select through POST and PUT. Compare persisted flags and the returned identities and flags in save, detail, list, page, and lookup responses. |
| AC-03 | Ordinary writes and persistence, 1–4 | Create with false, null, and omission. Update with null and omission and reselect the same year. Move the clock across rollover and verify selection after restart. |
| AC-04 | Replacement and failure handling, 1, 2, 4 | Switch to new and existing years. Use controlled concurrent writers and compare results with the sole committed flag. Inject failures before commit and check prior state. |
| AC-05 | Clear and deletion rules, 1, 2, 4 | Verify replacement conflicts preserve selection. Exercise both select/delete orders and deletion with and without dependents after replacement. |
| AC-06 | Classroom reads and export, 1, 3, 4 | Use the resolved ID to check classroom IDs, filtered page totals, workbook rows, and an empty result for a year without classrooms. |
| AC-07 | Assignment filters, 1, 3, 4 | Use current and other route years. Check record identities and totals with classroom and catechist filters applied together before paging. |
| AC-08 | Existing ID handling, 1, 3, 4 | Compare explicit and omitted classroom reads before and after designation and retain established malformed-ID, unknown-ID, and missing-year outcomes. |
| AC-09 | Initial lookup, 1, 3, 4 | Check the 404 problem code and title and confirm the full academic-year catalog remains usable. |
| AC-10 | Auth and permissions, 1–4 | Exercise 401 and 403, ordinary create with CREATE alone, true POST with both grants, true PUT with UPDATE, delete denial and independent read/export grants. Check persisted state after a denial. |
| AC-11 | Ownership and regression scope, 1–4 | Switch with linked records present. Compare earlier-year ownership, representative global reads, date-based scheduling, and established write, import and delete behavior. |
| AC-12 | Previously resolved ID, 1, 3, 4 | Capture A from lookup, select B, check classroom and assignment results using A, and confirm a new lookup returns B. |
| TC-01 | Lookup HTTP contract, 1, 3, 4 | Assert the selected DTO and 200, missing-selection 404 body, 401 and 403, and declared OpenAPI problems including 503. |
| TC-02 | POST contract, 1–4 | Exercise nullable and malformed inputs, grant combinations, persisted state after rejection, and 201 DTO with the existing detail Location. |
| TC-03 | PUT contract, 1–4 | Exercise keep, select, and require-noncurrent behavior, malformed input, replacement conflict, missing target, and existing validation. Compare responses and persisted fields. |
| TC-04 | DELETE contract, 1, 2, 4 | Verify permission enforcement, the replacement code and title, dependency conflict, and eligible deletion. |
| TC-05 | Related read contracts, 1, 3, 4 | Check list and page identities, filtered totals, workbook contents, and route-specific errors and grants. Reuse a shared dataset to distinguish explicit, omitted, and stale IDs. |
| TC-06 | SQL Server flag and migration, 1, 2, 4 | Inspect non-null bit, default zero, and filtered unique index. Attempt a second true value and require the error to identify the index. Verify real app writes, fresh and predecessor upgrade, and the Down migration's index and column removal with relationships preserved. |
| TC-07 | Under-gate grant recheck, 1–4 | Pause after route authorization and before acquisition, revoke and commit via Access, then require 403 with unchanged selection and audit. Revoke POST CREATE and PUT UPDATE independently to exercise the recheck of outer grants. |
| TC-08 | Ordered flushes and audit, 1, 2, 4 | Read the old selection from an independent scope between flushes and the new one after commit. Fail before the final flush and after it but before commit. Compare flags, submitted fields and audit through a fresh context. Verify both changed rows' audit stamps and both select/delete orders. |

## Source and fixture review

- The catalog write gate uses a transaction-owned SQL Server application lock with a 5-second wait and ReadCommitted isolation. Startup requires RCSI. The API fixture supports independent host scopes and scoped interceptors. Existing tests show how to pause before lock acquisition and inject commit failure. Bounded barriers with cleanup can make the writer order deterministic and support an independent read between flushes. The audit interceptor supplies actor and UTC timestamps on tracked saves. [Writer gate](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L22) · [Startup](../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs#L11) · [Audit](../../../src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs#L9) · [Fixture precedent](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs#L264)
- The catalog authorization handler consumes one route permission declaration and queries current effective grants. The grant writer takes the same catalog gate, so the fixture can commit revocation before the paused write acquires the gate. Independent classroom and assignment privileges remain testable through their existing endpoints, which use the provided year ID. [Authorization handler](../../../src/EYMManagement.Api/Security/CatalogPermissionHandler.cs#L15) · [Grant reader](../../../src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs#L18) · [Grant writer](../../../src/EYMManagement.Infrastructure/Access/AccessRoleStore.cs#L64) · [Classroom predicate](../../../src/EYMManagement.Application/Catalog/Classrooms/ListClassrooms.cs#L50) · [Export predicate](../../../src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/ClassroomWorkbookExportReader.cs#L15) · [Assignment predicate](../../../src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs#L74)
- `MSSQLLocalDB` is registered. An existing migration fixture provisions an isolated database, migrates to a predecessor, seeds it, and starts the app. The existing academic-year insert/update trigger and SQL Server filtered-index session settings make normal application write connections essential to the migration proof. The duplicate-index check should distinguish actual uniqueness enforcement from a session-setting failure. Keep the shared ordered catalog migration assertion and preserve the predecessor/lesson adjacency and the lesson schema and grant assertions. [Migration precedent](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/MigrationTests.cs#L17) · [Year trigger](../../../src/EYMManagement.Infrastructure/Persistence/Migrations/20261211000000_InitialSqlServerCatalog.cs#L105) · [Catalog history](../../../tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs#L16) · [Lesson history](../../../tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs#L70)

This is a static Checklist verdict with workflow-verifier and fixture inspection evidence. The 18 passing pagination tests reported by Analysis are baseline results. Feature behavior and migration execution require Stage 6 and Stage 7 evidence.
