Status: FAIL

# Excel Import and Export Checklist recheck

Stage 5, Hard mode, mixed profile, round 2. Independent `qa-test-engineer`, Codex GPT-6.2 Sol Medium. This fresh project chat received the round 2 handoff and had no role in authoring or approving its inputs.

- QA [Excel QA Checklist recheck](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:495c0619d27fb046052b919aeebe79a881fe5685eedd62cdab8c8579c6a08315)
- Coordinator and Stage 3–4 correction owner [Configurable Excel Import and Export](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/21bc8cb0-47be-4370-bb5b-117f3110dbb3)
- Round 1 records the independent QA context, original author contexts and Plan approval provenance. [Archived Checklist](checklist-report-round-1.md) · [Plan approval](approval-plan.json) · [Routing](routing.md)

## EXCEL-CL-01 and Stage 5 decision

The isolation correction addresses EXCEL-CL-01 on its merits. The revised Analyze decision and Tasks gate confine Excel Test authoring to the detached staging worktree after a passing Checklist. The existing JWT lock still governs the shared Acceptance tree recursively, the test project, and `global.json`. Changes and additions inside those inputs would invalidate it. The prior JWT Converge result applies to its archived snapshot, and the current lock check confirms the lock is still operative. [Analyze](analysis.md#stage-5-return--operative-jwt-lock-and-isolated-staging) · [Tasks](tasks.md#gates-and-verification-order) · [JWT lock](../jwt-identity/test-lock.json)

**Blocking evidence finding EXCEL-CL-02. Return to the coordinator for the Stage 3–4 handoff refresh.** The round 2 handoff itself matches the supplied SHA-256. Its `analysis.md` and `tasks.md` entries still use the round 1 digests. The correction files in shared and staging have identical bytes to each other and different SHA-256 values from the frozen references shown below. The Checklist template requires FAIL for stale evidence. Isolated Stage 6 authoring remains pending until a refreshed English handoff pins both corrected versions and independent Checklist verifies them and passes.

After that PASS, the coordinator can authorize isolated test authoring against the verified staging baseline. Excel QA must independently review and lock its exact executable Test candidate before staged implementation. Keep the shared JWT inputs and lock frozen. Before shared promotion, the owning JWT QA/Test gate must review the exact successor digest from `PreviewTests`, the locked command and scope, updated green evidence for the protected JWT suite, and the replacement rationale. Only after explicit owning QA approval may the coordinator record the successor with `LockTests`, which archives its predecessor. Preserve the prior JWT snapshot, evidence, and closure record. Require Excel Converge, reconcile shared drift, and revalidate both locks on the exact candidate and promoted inputs. This report records Stage 5 evidence only.

## Independent verification

- Both Git worktrees resolved to `4a45370bc2c23119a6cf62f9993ad8bc84384794`. The shared root is `D:/LongLe/Code/EYMManagement`. The detached staging root is `C:/Users/Admin/AppData/Local/EYMManagement/excel-import-export-worktree`.
- Tasks lists the same 67 unique paths as the before-state manifest. Shared, staging, and the manifest's protected local archive each matched all 17 original hashes and all 50 expected absences. The archive contained exactly the 17 originals. The shared checkout, staging, and the archived JWT Round 2 snapshot also matched all 13 entries in the JWT Round 2 manifest.
- Ran each checkout's `workflow/scripts/Verify-Workflow.ps1` with PowerShell 7.6.11. In both checkouts, `-Action CheckTestLock -FeatureId jwt-identity`, `-Action CheckApprovals -FeatureId excel-import-export`, and `-Action CheckMode -FeatureId excel-import-export` exited 0. The mode check reported Hard, Checklist, nonlegacy. Shared `-Action CheckClosure -FeatureId jwt-identity` also exited 0.
- The earlier report records pre-existing drift in the academic-years-classrooms, children-and-catechists, and identity-role-permissions lock checks. This focused recheck leaves the prior dispositions in place. It executed workflow checks and byte comparisons. Candidate test execution belongs to Stage 6.

## Prior criterion coverage

The archived round 1 report is the source of the criterion assessment below and retains the migration-targeting, red-intent, CLI and fixture feasibility, Excel compatibility, and ownership evidence. This round reviewed the isolation correction and baseline. The carried-forward entries describe planned proof. [Archived Checklist](checklist-report-round-1.md#criterion-coverage)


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

The round 2 handoff SHA-256 is `D9854B7FFC4D936C7523BB4F5B0121F25DA11826E19BC5430AB08BDF88CFBFC0`. The round 1 handoff SHA-256 is `03E1D62E7B41F6870B897AB285D5426180453A1C2EAE1FB7779CD73C5357660C`. The shared checkout is the frozen review source. Staging carries the same handoff, revised Analyze and Tasks, approval records, JWT lock, and scoped bytes. Some staging workflow support files are older or absent. The staging verifier and the shared verifier have the same SHA-256 `49A8DC54DA699C97AEC776ACC55E64FEA3286BB1C10FC2DBDE3BEEA2BAAD3776`.

| Input | Expected SHA-256 | Shared verification |
| --- | --- | --- |
| `docs/features/excel-import-export/spec.business.en.md` | `641173BD507F553CBAED396FB7E52BF4448633253B21B5A95C90F96B001A94CA` | Match |
| `docs/features/excel-import-export/spec.technical.en.md` | `AF664BC3CCF607794E753B85D9A3CAFC518622449DBA95098E3ABC0810B07AEC` | Match |
| `docs/features/excel-import-export/plan.en.md` | `EFD2600BC71760C724750CDF05F64CE39369C8173990B17EF40D2731F9288BAF` | Match |
| `docs/features/excel-import-export/approval-business.json` | `D5AC8D7DBCD12DA6B22F1665253BDEABDD69472713BE3376FCD9F8CB1643BD20` | Match |
| `docs/features/excel-import-export/approval-plan.json` | `DD0EECDD3AAFC875291E7F680B8C22F1B46124766C938E72CD95234E96155137` | Match |
| `docs/features/excel-import-export/analysis.md` | `9AFEDAD63770F1A4347A56DCEA88457FE7504ACC6503148708CFDFC765288B8A` | Mismatch. Observed in both checkouts: `F8D39D42D4D03B75A7FDD38F9F2852687175B9481C44E7DEC2A9B4F1ECD765D6` |
| `docs/features/excel-import-export/tasks.md` | `45CBFD1238A4D202EADD960BBF11BE7109F18D2F61E9F35A9AD00348A8BE5FE4` | Mismatch. Observed in both checkouts: `6149F5DF0E1011734A524E5E2C57420178692AFB7B36B1F9A97C8C0A60518913` |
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
