# Checklist report — Children and catechists

**Status: FAIL**  
**Stage:** 5 · **Profile:** `spec-driven-workflow-mixed` · **Role:** `qa-test-engineer`

Reviewer context [EYMManagement independent Checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:1c33a177da6226c0829acc0ca13d73f82f8a1a60b28d75257c5ce05e011f2338), a fresh T3 Code project chat applying `.codex/agents/qa-test-engineer.toml` on GPT-6.2 Sol Medium. The frozen handoff identifies the authors as `/root/specification_high`, `/root/plan_author`, and `/root/analyze_tasks`, with Plan approval from `/root/plan_recheck`.

## Input and baseline verification

- The handoff matched its supplied SHA-256. All 20 frozen input hashes matched.
- The canonical `workflow/scripts/Verify-Workflow.ps1 -Action CheckApprovals -FeatureId children-and-catechists` passed with exit 0 in the supplied PowerShell 7.6.11. It validated the recorded User business digest `E90DD2B38AB7216E2CCD52AA7DB4E464C1475E1FA46694540CE0E2C701298154` and independent Tech Lead Plan digest `DFEE9FB16E466D5ED0D530A64F83446A181770D6F9D52FA4CD9F8F41B8C98DD5`.
- HEAD was `f19b34d2f78e91a850139d29157770e8a71e81cd`. Git status was empty within `src`, `tests`, and `global.json`. The Tasks table matched the baseline manifest exactly across 45 path and operation pairs. All 13 original file hashes matched and all 32 planned additions were absent. Workflow coordination files are tracked separately in the handoff.
- The frozen baseline evidence records exit 0 with 197 passed, 0 failed and 0 skipped on Windows LocalDB and .NET SDK 10.0.405 at this revision. That is pre-feature regression evidence. The criterion results below assess proposed verification.
- The scoped Graphify query against the baseline located the repository, writer gate, Classroom delete handler, and fixture ownership paths. Source inspection confirmed the shared gate, authorized test client, independently hosted database sharing, per-host EF configuration, and SQL wait observer. The Plan and Analyze evidence records the Windows time-zone and DateOnly feasibility probes. The configured test command targets the acceptance project, and all seven authorized test paths fall within the configured test scope.
- T1 precedes production changes. T2 separates schema and predecessor row checks from later HTTP checks. T3 precedes the assignment-dependent cases in T4. T5 completes privacy, audit, restart and full-run evidence. The planned red checks distinguish a route miss from a resource miss. The two migration-history updates retain distinct existing coverage for constraints and restart behavior. The planned raw SQL and cross-host checks use observable outcomes and durable state.

### Verified handoff inputs

| Project-relative path | SHA-256 |
| --- | --- |
| `docs/features/children-and-catechists/handoff-checklist.md` | `BF79DBDB62439AF5FD9373BC78A8D005A906F6D2A455703551EE19D46818B7C2` |
| `docs/features/children-and-catechists/spec.business.en.md` | `3145410EEB1E2718A62BA491BF2FDB127908C7F7FEFFEC56A566D0B401841C65` |
| `docs/features/children-and-catechists/spec.technical.en.md` | `14169FBF5BCCF6EBA90E891C2E94D5779E22349503BE07F87DE00990868EAD01` |
| `docs/features/children-and-catechists/plan.en.md` | `923BE6DF0BD14EC4C02813D91852F37A7121631DB3AEBC094A9E52D3370CC878` |
| `docs/features/children-and-catechists/approval-business.json` | `F67B881C9951B4AEF50672308065A25F4B5809CAC91E995044F87B32F78FD0AD` |
| `docs/features/children-and-catechists/approval-plan.json` | `272B31A53B7E0C87D4EC27FC1EA4AFD21F50F253353EC2D5D703169C64AB67AD` |
| `docs/features/children-and-catechists/analysis.md` | `9DDA21326585B7DF60E961AA3D7C18541E0BC2796386A647857276A63CD2EAB9` |
| `docs/features/children-and-catechists/tasks.md` | `D54A1FC2FC9DF1C835D7938AEC5716BFB528B16EEADE50D00DC19C8F1E655561` |
| `docs/features/children-and-catechists/pre-feature-test-evidence.md` | `8E918F7E3BB8824FD71DBA3D8B1D13F41F96D25206719680BADBC57C2485FDF6` |
| `docs/features/children-and-catechists/before-state.manifest.json` | `5B4AD9DCE981C2A5E2DD1B465F3905E9916617BDC986E34AC12B4B0AAFBB4EF3` |
| `AGENTS.md` | `A16C4A3CD2C7EF5313ABA97D09175C06D9C6904B269096D1CCE6941A7AD419BB` |
| `workflow/WORKFLOW.en.md` | `0206F4ACD47A83F52E25499A97AD52560970F5005F2E354C33CFA0DABC63C45A` |
| `workflow/PROFILES.md` | `A888F963C2A9297C461D6A52420C141AFE98AD97DC7D1F481D0730E5F36E09D3` |
| `workflow/SKILLS.md` | `72EAAE2805797E78C5A08EA9A097CC4AEA846FF61EA07C81621E465A0621A19A` |
| `workflow.project.json` | `464A290E128B0B08658CBA394B80EB11FE45D7C26B82B1B206F6706FD4E37B99` |
| `docs/context/business/README.md` | `EC02AFA91F3D863599271CD9E6F32328C298C3ABB481BE50BC8438A7AF32F48C` |
| `docs/context/technical/README.md` | `AC9D55FD7C892129BEDD5B2748B3A89BEB7EC76B5766BFEB8D58FC46A496ED9D` |
| `.agents/skills/spec-driven-workflow-mixed/SKILL.md` | `495FA1045B1F2F8CBC9E3707B5AE9CB66208838B064966BAAF4E2FD190612F91` |
| `.agents/skills/csharp-api-template/SKILL.md` | `2A05C8D97FE707A81AC03682262FC0B79D266296CC16B1031A5D2FD37834EEC0` |
| `.agents/skills/writing-plans/SKILL.md` | `90056BAD3D5F196FA7C9FEC0FFE592E6D9C86BC983E406642A51D1A4198B7024` |
| `.codex/agents/qa-test-engineer.toml` | `57150E89985B35629EBAAD87907CCD02614D61BF5BA22D2DA917230B9A05D88B` |

### Supplemental workflow file fingerprints

| Project-relative path | SHA-256 |
| --- | --- |
| `MAP.md` | `3DC198472E8C12B875F408D8D0515FCF4C2B246BDDAA8CA8A6EB9D4665473909` |
| `workflow/templates/handoff-checklist.md` | `C867CBCF9D2771536FCA65CCDA1907BA128809C66DE03F730E4E945637B4FACB` |
| `workflow/scripts/Verify-Workflow.ps1` | `2271B70A9DA64A9139211B761E7927CFAAFDF5656A109342AD0EA634AA74D718` |

## Criterion review

The AC rows refer to the acceptance table in `spec.business.en.md`. The TC rows refer to the verification table and contracts in `spec.technical.en.md`. Paths in the proposed evidence column are acceptance files named in Tasks T1.

| Criterion and expected behavior | Proposed evidence from Plan, Analyze and Tasks | Result |
| --- | --- | --- |
| AC-01 · Require both grants and preserve data on denial | T1/T3/T4 `AuthorizationTests.cs` exercises each of the 13 operations and Classroom DELETE with missing, invalid, role-only and permission-only bearer. Check challenge, denied data, binding precedence and authorized readback. | PASS |
| AC-02 · Create Child and retrieve all entered fields by stable ID | T1/T3 `PersonCatalogTests.cs` checks POST representation, followable Location, list/detail identity and phone readback. | PASS |
| AC-03 · Create and retrieve Catechist independently of staffing | T1/T3 `PersonCatalogTests.cs` checks the full representation, absence of a phone property, stable ID and readback before creating any assignment. | PASS |
| AC-04 · Apply corrections with stable identity and retained pairings | T1/T3/T4 `PersonCatalogTests.cs` and `CatechistAssignmentTests.cs` compare fields and ID after PUT and verify the existing pair still identifies the same Catechist. | PASS |
| AC-05 · Reject invalid person writes without changing records | T1/T3 `PersonCatalogTests.cs` exercises both verbs for both resources, required fields, invalid date and phone, and the frozen Vietnam date boundary. Compare list or detail state after failed creates and updates. | PASS |
| AC-06 · Accept optional omissions, surname alone and repeated details | T1/T3 `PersonCatalogTests.cs` round-trips null/clear behavior, surname alone, shared values and distinct independently editable records. | PASS |
| AC-07 · Report a missing person without affecting other records | T1/T3 `PersonCatalogTests.cs` sends GET, valid PUT and DELETE for absent UUIDs, distinguishes `resource_not_found` from baseline route misses, and verifies unchanged existing state. | PASS |
| AC-08 · Permanently remove Child or unassigned Catechist | T1/T3 `PersonCatalogTests.cs` checks empty `204`, missing detail, list exclusion and physical row absence with provider evidence. | PASS |
| AC-09 · Add a pair and expose its identity in the selected year | T1/T4 `CatechistAssignmentTests.cs` adds a valid pair and reads the requested year, asserting all three IDs. | PASS |
| AC-10 · Keep valid staffing pairs independent | T1/T4 `CatechistAssignmentTests.cs` staffs a classroom with two catechists and one catechist across classrooms and years, including a reused class code with a distinct classroom ID. | PASS |
| AC-11 · Refuse invalid adds and preserve valid pairs | T1/T4 `CatechistAssignmentTests.cs` asserts duplicate, missing references, wrong-year class and write precedence with scoped reads. Provider verification gaps are recorded under TC-05/TC-07. | PASS |
| AC-12 · Intersect year and optional staffing filters | T1/T4 `CatechistAssignmentTests.cs` checks unfiltered, individual and intersected filters on mixed rosters. Unknown and wrong-year selections return an empty result for an existing year. | PASS |
| AC-13 · Remove only the requested pair | T1/T4 `CatechistAssignmentTests.cs` removes one pair, checks repeated removal, and reads both parents and other pairings afterward. | PASS |
| AC-14 · Refuse deletion of serving parents, then permit deletion after last removal | T1/T4 `CatechistAssignmentTests.cs` checks both parent types, historical/future staffing, preservation on refusal and successful deletion after removing the last pair. | PASS |
| AC-15 · Permit explicit past and future staffing | T1/T4 `CatechistAssignmentTests.cs` adds and reads pairings independently in past and future years. | PASS |
| TC-01 · Enforce catalog authentication and authorization before binding | T1/T3/T4 `AuthorizationTests.cs` checks status, bearer challenge, both individual grants, a denied malformed matched request and unchanged authorized readback. | PASS |
| TC-02 · Preserve person shapes, identity and relationships | T1/T3/T4 `PersonCatalogTests.cs` and `CatechistAssignmentTests.cs` cover create, Location, list/detail, replacement, unchanged ID and retained assignment. | PASS |
| TC-03 · Validate and normalize person values | T1/T3 `PersonCatalogTests.cs` checks both sides of Vietnam midnight for both verbs and catalogs, binding vs field failures, phone boundaries, Unicode trimming, explicit nulls, optional clears and stored state. | PASS |
| TC-04 · Distinguish missing resources and verify durable deletes | T1/T3 `PersonCatalogTests.cs` checks missing GET/valid PUT/DELETE with problem code and successful absence in API and SQL after delete. | PASS |
| TC-05 · Reject invalid staffing adds and persist one winner for concurrent duplicates | T1/T4 `CatechistAssignmentTests.cs` covers year checks, pairs and missing references. `ChildrenAndCatechistsPersistenceTests.cs` proposes one `204`, one duplicate `409`, one durable pair and matching provider cases. Provider error discrimination is incomplete (CL-02). | FAIL |
| TC-06 · Return deterministic year-filtered rosters and remove precisely | T1/T4 `CatechistAssignmentTests.cs` covers filters, cardinality, nil and wrong-year semantics, canonical tie ordering, exact assignment identity and state after scoped deletion. | PASS |
| TC-07 · Protect both parents and preserve SQL write guarantees | T1/T4 `CatechistAssignmentTests.cs` and `ChildrenAndCatechistsPersistenceTests.cs` cover raw FK backstops and both serialization orders for each parent with independent readback. The task lacks a feature-write cancellation probe and a discriminating negative provider case (CL-01, CL-02). | FAIL |
| TC-08 · Keep HTTP metadata and privacy, audit and durable upgrade behavior | T1/T2/T5 `HttpContractTests.cs` parses contract metadata and captures safe structured logs and problems. The persistence and configuration files verify fresh/upgrade history, prior state and snapshot mode, audit/SQL date and committed restart readback. The provider failure path remains incomplete (CL-02). | FAIL |

## Blocking findings

| ID | Evidence and required outcome | Return stage |
| --- | --- | --- |
| CL-01 | The technical transaction contract (§ Data and transaction contracts, line 63) requires cancellation before commit to leave no change. Analyze identifies cancellation rollback explicitly. Tasks T1/T4 names cross-host success/conflict races and preservation of cancellation, but supplies no feature-write scenario that cancels after saving and before commit. The existing `WaitingWriterRequestCanBeCancelledWithoutPersistence` in `PersistenceTests.cs` cancels an AcademicYear POST still waiting for the gate. A feature handler that drops cancellation after admission could pass it. Specify one representative feature write that is cancelled at a controlled pre-commit point, with independent SQL readback proving rollback and a subsequent writer proving gate release. Keep the probe within the authorized acceptance scope. | 4 · Tasks |
| CL-02 | The technical provider contract (§ Data and transaction contracts, line 64) limits the mappings to specific SQL numbers, constraint names and entry states. T1/T4 and the Plan propose matching provider failures and a generic forced failure. An arbitrary exception does not distinguish the required narrow mapper from one that treats every `2627` on an added assignment as `duplicate_assignment`, or every `547` as a feature conflict. Require the provider case matrix to include a same-number nonmatching constraint or entry case on a feature write, with safe `500 server_error` and preserved state, while retaining the positive mappings and existing year/division behavior. | 4 · Tasks |

Update the Stage 4 evidence for both findings and refresh the frozen handoff for an independent Checklist rerun before Test.

## Verified baseline manifest entries

| Project-relative path | Observed SHA-256 or absence |
| --- | --- |
| `src/EYMManagement.Domain/Catalog/Children/Child.cs` | `ABSENT` |
| `src/EYMManagement.Domain/Catalog/Catechists/Catechist.cs` | `ABSENT` |
| `src/EYMManagement.Domain/Catalog/CatechistAssignments/CatechistAssignment.cs` | `ABSENT` |
| `src/EYMManagement.Domain/Catalog/PersonCatalogValues.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Children/ChildDto.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Children/CreateChild.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Children/UpdateChild.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Children/GetChild.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Children/ListChildren.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Children/DeleteChild.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Catechists/CatechistDto.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Catechists/CreateCatechist.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Catechists/UpdateCatechist.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Catechists/GetCatechist.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Catechists/ListCatechists.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/PersonValidationRules.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/CatechistAssignmentDto.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/CreateCatechistAssignment.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/DeleteCatechistAssignment.cs` | `ABSENT` |
| `src/EYMManagement.Application/Catalog/Classrooms/DeleteClassroom.cs` | `3F48DCDCA247C7C074356860702A7F60A04CEDDF044D37184B801D1211A7BDCE` |
| `src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs` | `14EF85B94BB532E1028AD5F60753711826863CC54C5196A31BFACBDB1442E6CB` |
| `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs` | `819E053812E7874DFBA188ABA7618D1530D485D18BA39F08A5FA23FB442B880A` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261213000000_AddChildrenAndCatechists.cs` | `ABSENT` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261213000000_AddChildrenAndCatechists.Designer.cs` | `ABSENT` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs` | `C64D64FC7D2394074F203AA474C8F8BD081CFD776FBC265089B1DA32246A6445` |
| `src/EYMManagement.Api/Catalog/Children/ChildRequests.cs` | `ABSENT` |
| `src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs` | `ABSENT` |
| `src/EYMManagement.Api/Catalog/Catechists/CatechistRequests.cs` | `ABSENT` |
| `src/EYMManagement.Api/Catalog/Catechists/CatechistEndpoints.cs` | `ABSENT` |
| `src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentRequests.cs` | `ABSENT` |
| `src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentEndpoints.cs` | `ABSENT` |
| `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs` | `6D0594D7486D2C28B2B6D121AFBAA35B093DFF7EFDA994676B42C4962024193A` |
| `src/EYMManagement.Api/Catalog/CatalogOpenApi.cs` | `19599A7903CA5450F9D18D9FE5C51D39B1D197E2E5F80B3CE64B54A70FCDD933` |
| `src/EYMManagement.Api/Catalog/Classrooms/ClassroomEndpoints.cs` | `12FC6BDF2CCACBD2975E54B44BDF0538CFD97C8F0C2B88CAF30FFF25CEBB9181` |
| `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` | `BE08D2FDFAB2D9FED38F174B27FE947901471E2AE90BB3C6954AE85CBD74DEFD` |
| `src/EYMManagement.Api/Program.cs` | `6C956694A619E7F06FE1769EFA5830715DE500BA8AAF7A010C1C01F281AE0F9C` |
| `tests/EYMManagement.Api.Tests/Acceptance/PersonCatalogTests.cs` | `ABSENT` |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistAssignmentTests.cs` | `ABSENT` |
| `tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs` | `ABSENT` |
| `tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs` | `F073110553F02F8679637DDAB78BBAFA77BDDFBFFBAAFE4A2ECEEECD2FD797B3` |
| `tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs` | `161576671FB1156542146775F967991B739B4E12254B87B0B12EDFD45999B8C9` |
| `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` | `6041C4D4FC972969BA07B6A69464065F368AFFDA2BFE4ECF97406EFFB62221B1` |
| `tests/EYMManagement.Api.Tests/Acceptance/SqlServerConfigurationTests.cs` | `0DE5E976CA504C753582DE02EF911182D15AE17E6CBB19B19643BE8DD920AA2D` |
