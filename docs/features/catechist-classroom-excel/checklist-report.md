Status: PASS

# Hard Stage 5 Checklist | Catechist and Classroom Excel

Feature `catechist-classroom-excel` · Codex profile · Independent `qa-test-engineer`  
Client-issued Checklist chat `01a29210-205d-7ef1-a1e9-d014f50d92a5` · GPT-6.2 Sol, Medium  
Coordinator chat `01a291f7-4bd0-7d42-8867-a2481cd9f257` · Specification `/root/specification` · Plan, Analyze and Tasks `/root/plan_author` · Independent Plan approval `/root/plan_approver` · Workflow maintenance review `/root/workflow_design_review`

## Verified checkout and execution scope

- Git root is `D:/LongLe/Code/EYMManagement` and HEAD is `d17d2bea2b97c97ebeb03c07d05c10e688de2995`. The tracked diff and porcelain status under `src` and `tests` were clean. The 61 distinct Tasks paths match the manifest exactly. All 20 present files matched SHA-256 and all 41 additions were absent. The separate workflow maintenance diff is outside the application scope.
- `CheckApprovals` exited 0 for the frozen English business and Plan artifacts. `CheckMode` exited 0 with `hard`, `checklist` and `legacy=False`. Verified the handoff SHA-256 and all 23 frozen input fingerprints.
- Plan, Tasks and the exact feature override in `workflow.project.json` agree byte for byte on the command below. The verifier selects the override by feature ID, captures it with the test inputs and checks closure against the verified lock command. The fallback remains unchanged, and current predecessor lock results agree with the frozen baseline. The routing record attributes the 112 workflow checks to the independently reviewed maintenance work. This review inspected the command selection and repeated the integrity checks. It executed zero API tests.
- Scoped Graphify results were verified in the source. `CatalogDbContext` requires RCSI on startup. `SqlServerUnitOfWork` takes the transaction-owned writer gate, shared by `AccessRoleStore` for grant changes. The existing Child path establishes a precedent for grant-before-receipt and receipt-before-stale ordering. The Classroom trigger and `CatalogKeyEncoding` supply the binary and locking precedent. The app already registers a shared workbook workspace and starts the Child bundle/receipt maintenance. `CatalogApiFactory` supplies the LocalDB fixture and SQL interception seams. The installed SDK is 10.0.405 and the registered LocalDB instance reports version 17.0.4025.3. The new query, transaction, workbook and retry behaviors require provider-backed evidence at Test and Implement.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

## Criterion review

AC entries refer to the English business spec. TC entries refer to the English technical spec. P1–P5 refer to ordered Plan units and T1–T7 to Tasks. Analyze maps the same criteria to current production and test seams. PASS here evaluates coverage and verification intent.

| ID | Plan → Tasks | Behavior and evidence expected | Checklist |
| --- | --- | --- | --- |
| AC-01 | P1–2, P5 → T2, T6 | List and use both layouts in each of four catalogs. Reject wrong screen/direction template resolution. Keep template publication at deployment. | PASS |
| AC-02 | P1, P3, P5 → T1–2, T4–6 | Exercise each route with its exact grant and real grant/revoke. Verify denials for anonymous, Administrator without the grant, CRUD, Children, other-screen and opposite-direction callers, with no protected data or writes. | PASS |
| AC-03 | P1–2 → T2, T4–5 | Independently inspect generated blanks and preview a filled example from each layout. Check headings, mapped cells and style. Reject unsupported files and missing structures with no confirmation data. | PASS |
| AC-04 | P1–3 → T2, T4–5 | Compare default and explicitly allowed modes in both reports. Use a one-mode test bundle to reject a recognized but disallowed mode. The existing Child fixture demonstrates test-host bundle substitution. A malformed query checks a different rule. | PASS |
| AC-05 | P3–4 → T4–5 | Confirm blank-ID populated rows in both modes and both screens, observe new stable IDs, and check that empty rows contribute nothing. | PASS |
| AC-06 | P3–4 → T4–5 | Malformed, unknown and repeated nonblank IDs block the batch even alongside valid creates. Matching values on an existing record exercise the absence of fallback. | PASS |
| AC-07 | P3–4 → T4–5 | Confirm a valid create alongside a known-ID skip with invalid non-key data. Compare counts and stored skipped record. | PASS |
| AC-08 | P3–4 → T4–5 | Inspect stored rows after a sparse overwrite. Verify original ID, unmapped and preserving-blank values, changed mapped fields, and the optional saint-name clear. | PASS |
| AC-09 | P3 → T4 | Verify missing names and required dates, invalid and future dates using the business date, forbidden clears, and distinct IDs for equal names and birth dates. | PASS |
| AC-10 | P4 → T5 | Check valid creates, missing fields or references, in-workbook and persistent normalized collisions, and equal codes across years on real SQL Server. | PASS |
| AC-11 | P4 → T5 | Change name/division while retaining the Classroom ID, year/code and assignments. Reject altered immutable assertions and missing division. | PASS |
| AC-12 | P2–4 → T2, T4–5 | Compare reporting-mode totals and operation counts, distinguish cell provenance from workbook-level errors and compare persisted rows and receipt counts before and after preview. | PASS |
| AC-13 | P3–4 → T3–5 | Verify absent or failed proof, actor, screen, mode, template revision and exact byte binding, expiry on both sides of gate admission, and relevant target/reference/slot changes. Unrelated changes remain eligible. | PASS |
| AC-14 | P3–4 → T3–5 | Use real SQL rollback after a partial write attempt, then measure target rows and receipt together. Exercise lost response, parallel cross-host replay and grant revocation, checking original counts and a single committed mutation. | PASS |
| AC-15 | P2, P5 → T6 | Independently read both complete export layouts per screen. Verify order, mapped fields, absent default Catechist DOB, year filter cases including repeated input, and headings-only output. | PASS |
| TC-01 | P1–2, P5 → T2, T4–6 | Exercise invalid bundle rejection, template isolation, distinct usable layouts, and declared modes through observable startup and HTTP behavior. | PASS |
| TC-02 | P1, P3, P5 → T1–2, T4–6 | Verify 29 vocabulary pairs including six Excel pairs, 23 bootstrap grants and preservation of seeded state. Pause confirmation at the gate and revoke through the real grant API. | PASS |
| TC-03 | P1–4 → T2, T4–5 | Check raw upload/media and package/worksheet rules, typed dates, error provenance, no-store, shared admission and stage disposal. Compare the touched Children boundary inside the new feature scenarios. | PASS |
| TC-04 | P3–4 → T4–5 | Assert key classification, counts, skip behavior and stored patch results rather than comparing an internal planner structure. | PASS |
| TC-05 | P3–4 → T4–5 | Verify reusable person rules, binary normalized year/code slots including long Unicode, reference validity and preserved assignments. | PASS |
| TC-06 | P3–4 → T3–5 | Observe one bounded parameterized facts statement against the provider with maximum mixed rows and a deterministic committed interleaving. Check stale/eligible outcomes and database state. | PASS |
| TC-07 | P3–4 → T3–5 | Inspect fresh/upgrade schema, receipt uniqueness/expiry/index and bounded cleanup. Verify zero-count batches, rollback, receipt-first retry and original counts without a second mutation. | PASS |
| TC-08 | P2, P5 → T2, T6 | Verify independent workbook reading, literal cells, only selected fields, and shared quotas and cleanup before success headers on capacity failure. | PASS |

## Predecessor protection and disposition

All five saved locks declare the recursive `tests/EYMManagement.Api.Tests/Acceptance` scope. The eight planned additions affect folder membership independently of the six existing assertions in scope. The five evidence documents match their saved lock fingerprints. Their historical runs establish their recorded states only.

| Lock | Observed `CheckTestLock` | Planned overlap and required action |
| --- | --- | --- |
| [jwt-identity](../jwt-identity/test-lock.json) | PASS, exit 0 | All six existing paths are in its saved file list, and the new directory falls under its recursive scope. Obtain explicit successor approval from the owning independent JWT QA context on the exact candidate and evidence before promotion. |
| [excel-import-export](../excel-import-export/test-lock.json) | PASS, exit 0 | All six existing paths are in its saved file list, and the new directory falls under its recursive scope. The Child permission and migration assertions and touched workbook behavior make Excel QA a direct owner. Obtain a separate exact successor decision. |
| [academic-years-classrooms](../academic-years-classrooms/test-lock.json) | Pre-existing scope/content mismatch, exit 1 | One existing path in the historical file list plus recursive membership and a shared migration-history expectation. The owning QA context must resolve applicability and the prior mismatch and approve any required successor. |
| [children-and-catechists](../children-and-catechists/test-lock.json) | Pre-existing scope/content mismatch, exit 1 | Three existing paths in the historical file list plus recursive membership, migration history and shared person/assignment behavior. The owning QA context must resolve applicability and approve any required successor. |
| [identity-role-permissions](../identity-role-permissions/test-lock.json) | Pre-existing scope/content mismatch, exit 1 | Four existing paths in the historical file list plus recursive membership and grant/vocabulary behavior. The owning QA context must resolve applicability and approve any required successor. |

The coordinator should route each owner decision using the saved lock's approval reference and evidence, preserving the actual independent context where eligible and available. A stale lock stays on record. Its mismatch does not release scope or transfer ownership.

## Findings and return stages

| Finding | Disposition and return stage |
| --- | --- |
| No Stage 1–4 blocker found | The business and technical contracts, source impact, authorized paths and planned observable checks support Checklist PASS. |
| Q-01. Shared acceptance root requires predecessor decisions | Stage 6 before promotion. Readiness for an isolated candidate is separate from approval to apply protected-path changes. Attach the exact changed files, input/command fingerprints, predecessor assertion deltas and observed evidence to each owner decision. Preserve each predecessor command and lock until its owner explicitly approves any replacement. If an owner requires a run beyond the permitted filter, keep promotion blocked pending an owner-approved evidence path or explicit user authorization. |
| Q-02. New feature behavior and selected run are still unproven | Stage 6 independent candidate review. Require nonzero discovery/execution, real SQL and HTTP evidence tied to the precise filtered command, expected red failures or already-correct cases, and the proposed criterion mapping. For AC-04, use a restricted template fixture so malformed mode syntax does not substitute for an allowlist decision. For TC-06/07, capture actual SQL statements, the controlled interleaving, rollback and replay outcomes. |

After this PASS, the authorized Test author can prepare an isolated candidate rooted at the frozen baseline and use a separate database and workbook root, with shared source, tests, configuration and lock records left frozen. Coordinate owner applicability and any preconditions before undertaking protected edits. The candidate may be offered for review with the exact diff and the already-authorized feature-only evidence. Promotion requires all applicable predecessor QA decisions and successor evidence, the new feature's independent QA approval of the exact candidate and recorded Test Lock, and continued scope/baseline integrity. A path expansion returns to Tasks for a new before-state. This report approves Checklist only.

## Input fingerprints

| Input | SHA-256 |
| --- | --- |
| docs/features/catechist-classroom-excel/handoff-checklist.md | BA6966025BC8CBEAD54F3F860412DFABDA7269654AA0D9C8F1148FBC957F6ED4 |
| docs/features/catechist-classroom-excel/workflow.json | 73979AEC9BCA20304D47B2E515C68731BAA06592F48A502C1188CD9211FF2C2A |
| workflow/templates/handoff-checklist.md | AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6 |
| MAP.md | DBFB56A2C42465F7180500C26EA17FB2F77731333F78BBA29A5682F8A28C78B7 |
| AGENTS.md | 31618AE395262F9DA5A65413127D0C77217A43EF72EF6AF2C9B77AFC8A9EB536 |
| workflow/modes/HARD.en.md | 1A0DA52DCB08AAACC6506839259638A90CE882C53B881AD107F0FA6779999C73 |
| workflow/WORKFLOW.en.md | 47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E |
| workflow/PROFILES.md | 1F8C4480E3858A8F9873CD7A3542733764CBE608734E6DD54CBC2C719AAE3776 |
| workflow/SKILLS.md | 2D9CF4C332CB0D671FC3B6DEDAAFB06F7C5C0AF145A4C99141648044A70D649F |
| workflow.project.json | 8D07C3CB4CA4FECB7631D69A51D2045AE405C6D433DBB91267D6C1C1C27C3787 |
| workflow/scripts/Verify-Workflow.ps1 | ADB447D013AE56090DBDC7C8E17A3C1905F2276939BD32DCE6D8AC952D9CFF43 |
| docs/context/technical/README.md | 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7 |
| .codex/agents/qa-test-engineer.toml | BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689 |
| docs/features/jwt-identity/test-lock.json | E7C673BA9887558512F5037CC909DA826B68D60D88714498D9FE9668297E0B38 |
| docs/features/excel-import-export/test-lock.json | 1A2CF6B73B6764214C9D4A22F0B1BF00C44907212E7222FBF4655D32F13B557E |
| docs/features/academic-years-classrooms/test-lock.json | 3C88A8417962A9C4851237C54476F1FCC664BBF5A65260C7DF2EF7407DCA296A |
| docs/features/children-and-catechists/test-lock.json | 8B9E02B5FAE16C75A232AAE97B065468946D5C2041E5E19C0D68C566148F58C7 |
| docs/features/identity-role-permissions/test-lock.json | CFE295870876E78A9232F28D85222B434D2C915FE81A649FF40F72FDEE5FA431 |
| docs/features/catechist-classroom-excel/spec.business.en.md | 3BCECB72BE3389E9DCA910D985C31C9DE0D1A52B9866CB058E913EBDFD569AA3 |
| docs/features/catechist-classroom-excel/spec.technical.en.md | B4A74174EE5C6A377DCDDB89514D55FBC9B2657AC42719A265B211EAD01FD912 |
| docs/features/catechist-classroom-excel/plan.en.md | ABAA2E1240277A6952E69E726F59F83CCFA743051DDF3A693B3B468B8FA24422 |
| docs/features/catechist-classroom-excel/approval-business.json | 810F8E397CDFAE4C90F3E9960D780B1198468BE2CB036649C7F6806E254D2C93 |
| docs/features/catechist-classroom-excel/approval-plan.json | 5ACFAE0CDDB3B88654134BF51089B62E7DD0C73A60E990FD60C0586AB63B4199 |
| docs/features/catechist-classroom-excel/analysis.md | D659B0CD51B2F3E57B4888C7DE762FF0DCACDD8E6B2F26A7A60FFCC472281C13 |
| docs/features/catechist-classroom-excel/tasks.md | 3650A0DA340930A80836F8979F76E2CEA49A950ED5A8E3A377CE9AF137DA01DB |
| docs/features/catechist-classroom-excel/routing.md | E2283EDA1DD6383CD1A29EF53B3FAC3AD62A3424E351D46FD1CDD62DCE795CA8 |
| docs/features/catechist-classroom-excel/before-state.manifest.json | C43562D3DD13E2C673393B486B30BF0633360C47DFDCC6E3A703EE5E528E77DB |
