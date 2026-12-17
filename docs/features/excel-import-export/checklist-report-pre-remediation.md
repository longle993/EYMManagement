Status: PASS

# Excel Import and Export Checklist recheck

Hard mode, mixed profile, Stage 5, round 3. Independent `qa-test-engineer` in a fresh Codex GPT-6.2 Sol Medium project chat. This context received the frozen handoff and had no role in authoring or approving its inputs.

- QA [Excel QA verify refreshed Checklist evidence](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:d22defe73cc811995ca5a2814239e10c0e73ad612715e51ff262de523f76f86d)
- Coordinator and Stage 3–4 correction owner [Configurable Excel Import and Export](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/21bc8cb0-47be-4370-bb5b-117f3110dbb3)
- Author contexts and independent Plan approval are recorded in the [round 1 report](checklist-report-round-1.md), [routing record](routing.md), and [Plan approval](approval-plan.json).

## Verdict and next stage

- **EXCEL-CL-02 resolved.** The refreshed handoff pins the exact Analyze and Tasks bytes reviewed in round 2. Those hashes match in shared and staging. All 24 handoff inputs matched, including both independent reports. [Round 2 findings](checklist-report-round-2.md)
- **EXCEL-CL-01 resolved for isolated authoring.** The verified staging worktree has the same scoped pre-Excel source and locked test-input baseline as shared. The live JWT lock remains operative for the recursive Acceptance directory, API test project, and `global.json`. The previous JWT Converge PASS remains bound to its archived snapshot. [Analysis](analysis.md#stage-5-return--operative-jwt-lock-and-isolated-staging) · [Tasks](tasks.md#gates-and-verification-order) · [JWT lock](../jwt-identity/test-lock.json)

The coordinator can advance to Stage 6 and authorize test authoring in the verified staging worktree. Excel QA must review the exact executable candidate, command, scope, and observed red or already-correct results, then approve its lock before staged implementation. Candidate execution and lock approval belong to Stage 6.

Shared promotion requires owning JWT QA approval of the exact successor digest from `PreviewTests`, the locked command and scope, green evidence for the protected JWT suite, and the replacement rationale. Keep the shared locked inputs frozen pending that approval. Preserve the previous JWT snapshot, closure, and evidence. After explicit approval, record the successor using `LockTests`, which archives its predecessor. Require Excel Converge, reconcile shared drift, and revalidate both locks against the exact candidate and promoted inputs. [Hard test lock rules](../../../workflow/modes/HARD.en.md#test-lock)

## Verification

- Both checkouts resolved to `4a45370bc2c23119a6cf62f9993ad8bc84384794`. The review root was `D:/LongLe/Code/EYMManagement`. The detached staging root was `C:/Users/Admin/AppData/Local/EYMManagement/excel-import-export-worktree`.
- All 67 distinct Tasks paths match the before-state manifest. Shared, staging, and the protected archive matched 17 original file hashes and 50 expected absences. The archive contained exactly the 17 originals. All 13 JWT round 2 manifest entries matched in shared, staging, and the archived JWT snapshot. [Excel baseline](before-state.manifest.json) · [JWT snapshot](../jwt-identity/after-state-round-2.manifest.json)
- PowerShell 7.6.11 ran `workflow/scripts/Verify-Workflow.ps1` in both checkouts. `CheckApprovals -FeatureId excel-import-export` exited 0, binding the recorded user and independent Tech Lead decisions to the frozen English inputs. `CheckMode -FeatureId excel-import-export` exited 0 and reported Hard, Checklist, nonlegacy. `CheckTestLock -FeatureId jwt-identity` exited 0 in both checkouts. `CheckClosure -FeatureId jwt-identity` exited 0 in shared.
- The older lock drift dispositions carry forward from the independent reports. Executable test runs and candidate results were outside this evidence-only recheck.

## Criterion coverage

The 25 planned proof assessments carry forward from round 1. The archived report contains the migration-targeting, expected red behavior, CLI and fixture feasibility, Excel compatibility, and file ownership evidence. Round 2 confirmed the isolation correction on its merits. [Round 1 assessment](checklist-report-round-1.md#criterion-coverage) · [Round 2 assessment](checklist-report-round-2.md#excel-cl-01-and-stage-5-decision)

| Source | Plan / task coverage | Behavior to verify | Result |
| --- | --- | --- | --- |
| AC-01 | 2, 5 / E03, E06, E08 | Enumerate and successfully use both distinct templates per direction, with separate code and bundle ownership. | Covered |
| AC-02 | 1, 2, 5 / E01, E03, E06, E08 | Wrong-direction and unpublished IDs fail with a generic response, and no application route allows publication. | Covered |
| AC-03 | 1, 4, 5 / E01, E06–E08 | All six operations deny callers missing the exact grant, including Administrators. Check protected response and persisted state, positive grant and live revocation controls. | Covered |
| AC-04 | 2 / E03–E06 | Inspect both blank files for full configured layout and no Child data, then populate each and preview via its own mapping. | Covered |
| AC-05 | 2 / E04, E06 | Exercise wrong media, malformed workbook, wrong sheet and misplaced or absent mapped headers with report shape checks, no token and unchanged DB. | Covered |
| AC-06 | 2 / E03, E05, E06 | Omitted and alternate modes resolve correctly; a recognized disallowed mode and invalid syntax fail. Vary reporting independently. | Covered |
| AC-07 | 3, 4 / E02, E05, E07 | A populated blank-key row creates a distinct generated ID in each mode despite duplicate personal details. Fully blank rows produce no write. | Covered |
| AC-08 | 3, 4 / E02, E05, E07 | Unknown and normalized repeated keys in both modes block every write in a mixed batch. | Covered |
| AC-09 | 3, 4 / E04, E05, E07 | Invalid ignored non-key values in a matched skip leave the entity and audit unchanged while a valid new record saves. | Covered |
| AC-10 | 3, 4 / E03, E05, E07 | Persist an overwrite with changed, blank-preserved, blank-cleared and unmapped fields plus stable ID. Use a synthetic configuration for a single batch with all branches, since the shipped clear-capable layout maps every writable field. | Covered |
| AC-11 | 2–4 / E03–E05, E07 | Reject illegal required-field clear and invalid create or merged update, including the Vietnam date boundary and bad phone. Validate optional absence. | Covered |
| AC-12 | 2, 3 / E04–E06 | Compare both response levels for identical totals, absence of detail in summary, and exact coordinates only for attributable issues. | Covered |
| AC-13 | 3, 4 / E02, E05, E07 | Show proposed outcomes and compare Child and receipt state before and after preview. | Covered |
| AC-14 | 4 / E05–E07 | Check missing or unsuccessful preview and each independent byte, template, revision, mode, actor and expiry mismatch against an exact-input positive control. | Covered |
| AC-15 | 4 / E02, E07 | Confirm mixed eligible writes atomically. Use a real provider failure after earlier SQL success, then verify rollback of rows and receipt. | Covered |
| AC-16 | 2, 5 / E03, E04, E08, E09 | Read both complete exports independently beyond one page. Compare order, types, selected layout and absence of fields excluded by the template. | Covered |
| TC-01 | 1, 2, 5 / E01, E03, E06, E08, E09 | Confirm direction-specific publication and use from the published artifact with an unrelated working directory. | Covered |
| TC-02 | 1, 4, 5 / E01, E06–E08 | Exercise exact grants per route, including the post-gate revocation path, denial response and no write. | Covered |
| TC-03 | 2 / E03–E06, E09 | Inspect independent workbook structure, types, styles and mapped columns, then preview actual edited blanks and validate incompatible inputs. | Covered |
| TC-04 | 2, 3 / E03, E05, E06 | Use a restricted synthetic template for the recognized-but-disallowed case because both shipped Import bundles allow both modes. | Covered |
| TC-05 | 3, 4 / E02, E04, E05, E07 | Verify real keyed decisions, stored values and audit, all duplicate locations and unchanged state after a rejected batch. | Covered |
| TC-06 | 2–4 / E03–E05, E07 | Compare effective values after merge against domain rules for required data, date, valid optionality, ID and unmapped fields. | Covered |
| TC-07 | 3, 4 / E02, E04–E07 | Compare issue counts, ordering, locations, preview-token gating and persisted state across reporting levels. | Covered |
| TC-08 | 4 / E02, E05–E07 | Verify shared and isolated keys, token binding, real two-host concurrent retry, stale and unrelated-row controls, expiry/revocation order, and real transactional rollback. | Covered |
| TC-09 | 2, 5 / E03, E04, E08, E09 | Independently inspect all workbook parts for literal values, full order and no data outside the chosen mappings, including the names-only default. | Covered |

## Frozen inputs

The [round 3 handoff](handoff-checklist.md) matched SHA-256 `506097171D5BA268C605C2D26CF0D863F213E5C5E561573FE84A9E354BC461FF`. Each table row was verified in the shared review checkout.

| Input | Expected SHA-256 | Verification |
| --- | --- | --- |
| `docs/features/excel-import-export/spec.business.en.md` | `641173BD507F553CBAED396FB7E52BF4448633253B21B5A95C90F96B001A94CA` | Match |
| `docs/features/excel-import-export/spec.technical.en.md` | `AF664BC3CCF607794E753B85D9A3CAFC518622449DBA95098E3ABC0810B07AEC` | Match |
| `docs/features/excel-import-export/plan.en.md` | `EFD2600BC71760C724750CDF05F64CE39369C8173990B17EF40D2731F9288BAF` | Match |
| `docs/features/excel-import-export/approval-business.json` | `D5AC8D7DBCD12DA6B22F1665253BDEABDD69472713BE3376FCD9F8CB1643BD20` | Match |
| `docs/features/excel-import-export/approval-plan.json` | `DD0EECDD3AAFC875291E7F680B8C22F1B46124766C938E72CD95234E96155137` | Match |
| `docs/features/excel-import-export/analysis.md` | `F8D39D42D4D03B75A7FDD38F9F2852687175B9481C44E7DEC2A9B4F1ECD765D6` | Match |
| `docs/features/excel-import-export/tasks.md` | `6149F5DF0E1011734A524E5E2C57420178692AFB7B36B1F9A97C8C0A60518913` | Match |
| `docs/features/excel-import-export/before-state.manifest.json` | `AEBF805A481F9EA45991BDF6F8A44E790996D0C9ECBDE623BD6A15FBF7C23466` | Match |
| `docs/features/excel-import-export/routing.md` | `E4ADD03E21C84809690F9AB83E1AD08DB0BE30C32FA41B8302B4B3C117906DAD` | Match |
| `AGENTS.md` | `221B957665EDA1147AC56E907CA52244AC1205A9C5B84007ACEAE5497139E1FA` | Match |
| `workflow.project.json` | `4B2B269BEFF249CA724DB8C79840B6D3111B5D253AF0FB10EA9E75510061FE76` | Match |
| `workflow/modes/HARD.en.md` | `BAF0B82F82B6D8242B6CDC07327B922F6B73A0893B60182CCCD05508FC58C9ED` | Match |
| `workflow/PROFILES.md` | `F76CCEE73B03B9D29B52F512DB91CDD27232D519E6E11C5EAC35E1EF215E741C` | Match |
| `workflow/SKILLS.md` | `2D9CF4C332CB0D671FC3B6DEDAAFB06F7C5C0AF145A4C99141648044A70D649F` | Match |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` | Match |
| `docs/context/technical/README.md` | `AC9D55FD7C892129BEDD5B2748B3A89BEB7EC76B5766BFEB8D58FC46A496ED9D` | Match |
| `.agents/skills/spec-driven-workflow-mixed/SKILL.md` | `1D51D1324E4BDC16DA880AE4A3F3F2ED32FB24086E262DC1B3AF8A84FF9E3DF0` | Match |
| `.agents/skills/csharp-api-template/SKILL.md` | `B3777DC85FB6FE4B6532B5C0395CDE0234811A9FADB93ADCEB910C85290EB2DA` | Match |
| `.codex/agents/qa-test-engineer.toml` | `BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689` | Match |
| `docs/features/jwt-identity/workflow.json` | `B59E21C7C0603CA3EA13EDFDF062B60A450AB6B4E26900BC21C503ED02B84824` | Match |
| `docs/features/jwt-identity/test-lock.json` | `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9` | Match |
| `docs/features/jwt-identity/converge-report.md` | `424E77AAD3970D9D0BE2F3B4AE4D15E6D648F413733D34DBE714017E947F85BB` | Match |
| `docs/features/excel-import-export/checklist-report-round-1.md` | `F76F80F7D666A47F96CEBE0A6D50F1E67BEB52589B71E28C4F2380BA42060A18` | Match |
| `docs/features/excel-import-export/checklist-report-round-2.md` | `D3402084807FA7E0F496320255D272F0678AD245F7326D5A54BFACC643216935` | Match |
