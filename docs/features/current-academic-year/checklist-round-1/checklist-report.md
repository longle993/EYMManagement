Status: FAIL

# Independent Hard Stage 5 Checklist · current-academic-year

- Profile and role — Codex, independent `qa-test-engineer`.
- Fresh project chat — [Current academic year · Independent Checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:9ddb5272d23fa0c660970722cd92129530081c56a96dea7e26652cb321b34fb7). T3 reports this as run 1, bound to the supplied worktree. The initial message supplied the handoff path.
- Checkout — `D:/LongLe/Code/EYMManagement-current-academic-year`, branch `codex/current-academic-year`, HEAD and baseline revision `a6de67cedb2175291df9cd06d2c9d40e0928b12f`.
- Author context references from the handoff — specification `/root/academic_year_spec`, Plan `/root/plan_flag_design`, Analysis and Tasks `/root`. Independent Plan review `/root/academic_year_plan_review`.
- Scope — Backend designation and existing explicit-ID related reads. The 21 authorized paths match the baseline exactly. All 15 existing paths match byte-for-byte and all six proposed additions are absent. The verified migration tip is `20261221000000_AddLessonSchedules`. No Graphify graph is available in this checkout. Source evidence was inspected directly.

## Frozen inputs and approvals

All 14 handoff fingerprints matched the files in this checkout.

| Project-relative path | Verified SHA-256 |
| --- | --- |
| docs/features/current-academic-year/spec.business.en.md | FE00747B3CD4A867FC43E388FC2AC9CF6FDC3D2C9A0FD96C5CD346C68E93BF70 |
| docs/features/current-academic-year/spec.technical.en.md | 9193D14BEC4F284232F4A8B75618D80D1BE4F573C7051BB0BF42B1BE936561BC |
| docs/features/current-academic-year/plan.en.md | 01836D8117FFEFCE90B303B4BA691F4A80C729519AB512A02D75CABDD2FE6A08 |
| docs/features/current-academic-year/approval-business.json | 16CB42D8147E4BD9660E70C014997BDB4652DE0367142B6AFA4E01FD134F075C |
| docs/features/current-academic-year/approval-plan.json | F1550B141D226084CA2B118E8AAAE980E9D05AB24DE3F344937531F911F59783 |
| docs/features/current-academic-year/analysis.md | B28BE6317FD9988B7FFA8E8CF45736148EA1CF71A38EC250A05F2B1A395452FC |
| docs/features/current-academic-year/tasks.md | 6DC224FFD8C39A2B2C9B07399216A2F706867D31E21D7903D699A6C6DA4DEC62 |
| docs/features/current-academic-year/baseline.json | 1EEA4954CF40DCCCA28CA2074424D60AA993ECE35A0984D778B970CD98B5042C |
| AGENTS.md | 035E373B113678569A2FB2CB3C5FD3250239BB4AC6865243B698D4601D88608A |
| workflow/modes/HARD.en.md | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| workflow/templates/handoff-checklist.md | 098ECCBD4F5295349A2EB6BF7A4B0EAB6A0134815A5D5FFD4587AE99550953AA |
| workflow.project.json | 384368152D791257433E0CFBED8F2DF1914305A188DCFE34D88D80F4924A01A8 |
| docs/context/technical/README.md | 20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B |
| .agents/skills/csharp-api-template/references/eymmanagement.md | 83DBAF9B03298E32751C474D2F63FAEAA561223D951D989E60033427FE1B1FC8 |

The handoff itself hashes to `D6467B0571C318B05CC5AC341B2C93CCD534E0C91CDED0BE547E1874BA997B89`. With the checkout's verifier under PowerShell 7, `Verify-Workflow.ps1 -Action CheckApprovals -FeatureId current-academic-year` returned exit 0 and printed `CheckApprovals passed for current-academic-year.` Business digest `2FFA308F09636D047E3CB13D437BEFC8EA260504268C7F2ACB889CBCAD66D37A` and Plan digest `11D24F312DF1BCB70646AAB14A9C741E2D01C9B7DD2461196D081F1CABB38976` are recorded against the frozen English inputs.

## Blocking findings

1. **QA-01 · Return to Stage 4, Tasks.** The complete feature test scope has yet to be configured for the gate. The selected command runs the API acceptance project, and the default `testPaths` fingerprints `global.json`, that project file, and its `Acceptance` tree. Unit 1 also authorizes an edit to `LessonSchedulePersistenceTests.cs`, which sits outside that tree and is the only test that currently checks the affected lesson migration adjacency and accompanying schema/grant assertions. The default also omits the shared `Directory.Build.props`. The separate lesson-scheduling command and its stale historical lock do not provide verified protection for the new feature's edited assertion. The setup guide requires the actual test command and paths before Hard Checklist. Specify the exact locked command and complete stable paths covering the edited lesson test, its runner configuration and the shared fixture, or establish an explicit separately locked lesson verification with exact command, scope and before/after verification in Unit 4. Keep pagination as supplemental regression evidence if it stays outside the locked test scope. Refresh changed frozen inputs for the rerun. [Tasks](tasks.md) · [Workflow setup](../../../workflow/README.md#checks-and-audit-records) · [Project configuration](../../../workflow.project.json) · [Lesson migration assertions](../../../tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs#L70)
2. **QA-02 · Return to Stage 4, Tasks, for the lock impact and authorization sequence.** The protected-input analysis names the two existing migration test files. Four historical records scope the complete API `Acceptance` directory, so each of the three new `CurrentAcademicYear*Tests.cs` files changes all four fingerprinted inputs as soon as it is added. The verifier enumerates that directory recursively and compares the actual file set to each saved lock. Record the overlap for additions as well as edits and make the pre-write authorization requirement explicit for every affected path. At Stage 6, reconcile the historical approvals with their owners and obtain QA authorization before any affected addition or edit. QA can approve replacement locks after reviewing the resulting bytes, evidence and reason. The known stale approvals themselves are Stage 6 prerequisites under the handoff. [Impact analysis](analysis.md#existing-protected-inputs) · [Tasks](tasks.md) · [Verifier directory enumeration and comparison](../../../workflow/scripts/Verify-Workflow.ps1#L237)

### Historical record checks

Each `CheckTestLock` below exited 1 at `Stale business approval.` before checking lock file or scope integrity. An in-memory LF comparison of the English business specs produced the results below. The recorded raw byte hashes control approval validity.

| Historical feature | Recorded affected scope | Business hash after LF normalization |
| --- | --- | --- |
| `jwt-identity` | Recursive API `Acceptance` tree | Matches |
| `excel-import-export` | Recursive API `Acceptance` tree | Matches |
| `catechist-classroom-excel` | Recursive API `Acceptance` tree | Matches |
| `catalog-excel-openapi-followup` | Recursive API `Acceptance` tree | Differs |
| `lesson-scheduling` | Recursive lesson-scheduling test tree plus shared API fixture and runner paths | Matches |

The two existing migration test files match the feature baseline. Their raw hashes differ from the historical lock file entries. The verifier's early exit leaves those locks unverified. Keep the ordered catalog history assertion shared by persistence, access migration, and SQL Server configuration tests. The lesson assertion should locate the ordered predecessor/lesson pair while preserving the schema, grant, and restart checks. [Shared history assertion](../../../tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs#L16) · [Lesson assertion](../../../tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs#L70)

## Criterion coverage and test intent

“Covered” means there is a meaningful test intent in the frozen Plan and Tasks. The two findings above block freezing the suite. Unit numbers refer to [Tasks](tasks.md) and the criterion sections refer to the [business spec](spec.business.en.md) and [technical spec](spec.technical.en.md).

| Criterion | Plan coverage and task units | Observable verification and result |
| --- | --- | --- |
| AC-01 | Fresh and upgrade migration, Units 1, 2, 4 | Seed multiple years, classrooms, assignments and known audit fields at the predecessor. Start the updated host, compare IDs, relationships and audit values, and observe all flags false and no selection. Covered, lock scope blocked by QA-01 and QA-02. |
| AC-02 | Selection and projections, Units 1–4 | Select on POST and PUT. Verify returned identities and Boolean values in save, full list, paged list, detail and lookup, including the former year now false. Covered. |
| AC-03 | Nullable inputs, reselection and rollover, Units 1–4 | Create with false, null and omission. Edit with null and omission, then reselect the same year. Advance the test clock and authenticate again after expiry to verify the selection across rollover and restart. Covered. |
| AC-04 | Provider enforcement and controlled interleavings, Units 1, 2, 4 | Validate replacement into both new and existing targets. Read A between flushes and B after commit. Force failures after the old flag flush and after the target flush but before commit, then compare flags, target fields or absence, and audit. Check the two competing requests and the final sole designation. Covered. |
| AC-05 | Clear/delete guards and select/delete ordering, Units 1, 2, 4 | Assert 409 and preserved selection for clear and delete. Test both select/delete orders, then distinct dependent and eligible deletion cases after replacement. Covered. |
| AC-06 | Classroom lists and export, Units 1, 3, 4 | Use the returned ID against room list, page and actual workbook rows. Check filtered totals and a known year with zero rooms. Covered. |
| AC-07 | Assignment filters and pagination, Units 1, 3, 4 | Use current and other route years with classroom and catechist filters. Compare identities and count under both filters before slicing. Covered. |
| AC-08 | Explicit, omitted and invalid IDs, Units 1, 3, 4 | Verify explicit years and all-year classroom reads with no selection and after a change. Preserve malformed ID handling, empty results for unknown room filter years and missing-resource behavior for an unknown assignment route year. Covered. |
| AC-09 | Missing lookup and usable catalog, Units 1, 3, 4 | Verify actual 404 problem code and title and successful full catalog read with no designated year. Covered. |
| AC-10 | Authentication, effective grants and revocation, Units 1–4 | Exercise anonymous and missing grants, create-only ordinary success, create-only selection denial, update-only selection on PUT, both grants for selected POST, missing delete grant, and independent related-read grants. Check live revocation and persisted state. Covered. |
| AC-11 | Explicit ownership and unchanged global/date scope, Units 1–4 | Switch with earlier-year rows present. Compare year ownership, representative global reads, date-based schedules, and established write/import/delete outcomes. Covered, lock scope blocked by QA-01 and QA-02. |
| AC-12 | Previously retrieved ID, Units 1, 3, 4 | Capture A from lookup, select B, then use A in classroom and assignment reads and confirm a new lookup returns B. Covered. |
| TC-01 | Lookup, policy and problem contract, Units 1, 3, 4 | Assert 200 DTO, missing-selection 404 body, 401/403 and OpenAPI response metadata including 503. Covered. |
| TC-02 | POST, Units 1–4 | Exercise nullable and malformed JSON inputs, effective grant combinations, 201 DTO and existing detail Location. Verify stored state after denial and failed validation. Covered. |
| TC-03 | PUT, Units 1–4 | Exercise keep, select, require-noncurrent and malformed JSON. Check 200 DTO, 409 code/title, 404 for a missing target, existing validation, and persisted flags. Covered. |
| TC-04 | DELETE, Units 1, 2, 4 | Check the delete grant, 409 replacement code/title, existing dependency conflict and eligible success. Covered. |
| TC-05 | Existing reads, Units 1, 3, 4 | Assert rows, totals, workbook contents, route-specific errors and independent grants at the actual entry points. Use one dataset for explicit, omitted and stale IDs where it makes the effect visible. Covered. |
| TC-06 | Flag and provider migration, Units 1, 2, 4 | Verify non-null `bit`, default zero, physical filtered uniqueness and an actual second-true rejection naming the index. Exercise ordinary and designation writes over normal connections. Include downgrade verification of index/column removal and relationship preservation at Test. Covered for the planned upgrade and fresh paths, lock scope blocked by QA-01 and QA-02. |
| TC-07 | Transactional grant recheck, Units 1–4 | Use real auth and revoke via the access API after outer route authorization but before acquisition. Verify committed revocation, 403, and unchanged flag, fields and audit. Include PUT and the base CREATE grant on true POST so the test detects stale outer decisions. Covered. |
| TC-08 | Ordered transition, concurrency and audit, Units 1, 2, 4 | Check committed lookup from an independent reader while the old row is cleared inside the transaction, rollback on both failure points, both ordering outcomes, and both modified audits through a fresh scope. Covered. |

## Source and fixture review

- The transaction-owned catalog gate uses `ReadCommitted`, `sp_getapplock` and a 5-second application-lock budget. The catalog starts with RCSI and refuses startup if it is disabled. The repository offers no-tracking reads and tracked lookups. Tracked changes get UTC and actor audit stamps. A test can establish ordering with one-shot save/transaction interceptors on real SQL connections, release them in cleanup, and check responses and committed state beyond each barrier. The catalog workbook concurrency suite already demonstrates a pause before the gate and failure before commit in a fixture host. [Writer gate](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L22) · [Startup](../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs#L11) · [Audit interceptor](../../../src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs#L9) · [Concurrency fixture precedent](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs#L261)
- Catalog routes are evaluated against exactly one permission declaration and live database grants. Role grant edits use the same writer gate. Test revocation through a separate host or request paused before acquisition. Revoking POST's outer CREATE grant or PUT's outer UPDATE grant isolates the under-gate recheck from an ordinary route-level denial. [Permission handler](../../../src/EYMManagement.Api/Security/CatalogPermissionHandler.cs#L15) · [Effective grants](../../../src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs#L18) · [Grant writer](../../../src/EYMManagement.Infrastructure/Access/AccessRoleStore.cs#L64)
- Classroom lists and export filter by the optional supplied year. The assignment route checks the year exists and applies year, room and catechist filters together. The Plan uses the right existing entry points. Verify one end-to-end lookup-to-related-read flow and keep existing pagination and workbook coverage for details already tested. [Classroom predicate](../../../src/EYMManagement.Application/Catalog/Classrooms/ListClassrooms.cs#L50) · [Export predicate](../../../src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/ClassroomWorkbookExportReader.cs#L16) · [Assignment predicate](../../../src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs#L74)
- `MSSQLLocalDB` is registered locally. Existing migration tests provision an isolated database, run `IMigrator` to a predecessor, seed it, then use normal host startup. The existing academic-year trigger runs on inserts and updates. Execute the filtered index migration and real create and switch requests through the app's normal SQL Server connections to exercise provider session settings and trigger compatibility. Require the index-specific duplicate exception so a SET-option error cannot satisfy the uniqueness case. If normal connections require changes, return to scope approval before editing the connection setup. [Migration fixture precedent](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/MigrationTests.cs#L17) · [Academic-year trigger](../../../src/EYMManagement.Infrastructure/Persistence/Migrations/20261211000000_InitialSqlServerCatalog.cs#L105) · [SQL Server options](../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContextFactory.cs#L30)

This verdict reflects static Checklist review and the verifier results. The supplied Analysis reports 18 passing baseline pagination tests for the feature-absent revision. Provider and feature behavior require executable evidence at Test and Implement.
