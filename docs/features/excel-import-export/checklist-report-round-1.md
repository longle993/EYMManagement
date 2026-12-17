Status: FAIL

# Excel Import and Export independent Checklist

Hard, mixed profile, Stage 5. Independent `qa-test-engineer`, Codex GPT-6.2 Sol Medium. Checkout `D:/LongLe/Code/EYMManagement`, HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`. This fresh context received the Checklist handoff and had no role in writing or approving the reviewed inputs.

- QA [Excel import and export QA Checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:596fdff100f3c9d088ed2856413880401af23c02c5a2aaa458206db2edd844bb)
- Coordinator [Configurable Excel Import and Export](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/21bc8cb0-47be-4370-bb5b-117f3110dbb3)
- Authors [Write Excel business specification](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A6cdec434-3ab1-4744-9a24-ec529a618a6b%3Adelegate-task%3Af29fb535-a14b-4aba-9d80-958314ca4020) · [Plan Excel import and export](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A7bf5632a-89ca-4986-ba79-f22da9b50253%3Adelegate-task%3A7a5e5409-cb0a-4771-81bb-2b43fa142831) · [Analyze Excel change impact and draft tasks](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A83659b16-0bc9-4e06-95c5-de27cf36bbff%3Adelegate-task%3A9adfd794-8535-4a2e-9539-562e63633afb)
- Independent Plan approval provenance and exact decision are recorded in [approval-plan.json](approval-plan.json). `CheckApprovals excel-import-export` exited 0. `CheckMode excel-import-export` exited 0 and reported Hard, Checklist, nonlegacy.

## Blocking finding

**EXCEL-CL-01 · Return to Analyze (3) and Tasks (4) · JWT lock applies to the planned shared test changes.** `CheckTestLock jwt-identity` exited 0 on this checkout. The lock fingerprints `global.json`, the API test project, and the entire recursive Acceptance directory (17 input files total today). The four existing test edits, project resource change and new Acceptance files, including the binary fixture, each affect the live fingerprint. JWT's `CheckClosure` also exited 0, and all 13 entries of its archived Round 2 state matched their manifest. That completed review is historical evidence for the exact prior bytes. The same test lock is independently still valid and operative for the current shared checkout. No approved boundary change or successor is recorded, and the JWT changes still exist in the shared working tree. The verifier compares live scope and content independently of the workflow phase. [JWT lock](../jwt-identity/test-lock.json) · [JWT closure](../jwt-identity/converge-report.md) · [Verifier](../../../workflow/scripts/Verify-Workflow.ps1)

**Next step.** The coordinator records JWT ownership and applicability in Analyze and Tasks and arranges the owning JWT QA/Test replacement gate before promoting any change to the shared locked inputs. Preserve the prior lock, its accepted snapshots, closure report and test evidence. Prepare the exact candidate in an isolated equivalent baseline with the scoped dirty bytes preserved, and keep shared paths frozen. When the affected gates authorize candidate preparation, capture the locked command and candidate scope, prove the JWT regressions still pass, and have independent owning QA approve the exact candidate digest with refreshed evidence and a concrete replacement reason. Use `PreviewTests` and the fresh explicit QA decision with `LockTests` for the owning lock, which archives its predecessor. Revalidate the exact shared candidate with `CheckTestLock` on promotion. If the cross-feature candidate cannot preserve the required JWT evidence, agree a different staging or ownership arrangement with QA while the shared paths remain frozen. Refresh the Excel handoff after the Stage 3–4 correction and rerun Checklist. Excel still needs its own Stage 6 review of executable tests, observed red or already-correct results, and a QA-approved lock before implementation. [Hard test lock rules](../../../workflow/modes/HARD.en.md#test-lock) · [Lock replacement procedure](../../../workflow/README.md#checks-and-audit-records)

The pre-existing academic-years-classrooms, children-and-catechists and identity-role-permissions locks each reproduced exit 1 for scope/content drift. This matches the handoff baseline and does not establish retirement or authorize changing those records.

## Criterion coverage

“Covered” means the planned proof is meaningful and traceable. Executable tests, green results and implementation acceptance belong to later gates. [Business criteria](spec.business.en.md) · [Technical criteria](spec.technical.en.md) · [Plan](plan.en.md) · [Tasks](tasks.md)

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

## Migration targeting and ownership

- E02 correctly scopes all four test files. In `AccessMigrationTests`, update the latest histories at lines 32, 60 and 197, preserve the two-entry pre-upgrade history at line 47 and explicit Access target setup at lines 140 and 159. Keep the grant set at exactly 23 baseline grants as action and recognized pair counts grow to 6 and 25. Keep bootstrap transaction and restart assertions. [Access migration tests](../../../tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs)
- Update both latest consumers of `CurrentMigrations` in the Children persistence tests, preserve the initial-only history at line 352 and the existing deletion race. Update the startup-latest array in `PersistenceTests` and the Development host latest array in `SqlServerConfigurationTests`, keeping their unrelated foreign-key, config and restart assertions. Use exact ordered arrays and one shared new migration ID. The existing historical migration files and common factory are outside the edit list. [Children persistence](../../../tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs) · [Persistence](../../../tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs) · [SQL configuration](../../../tests/EYMManagement.Api.Tests/Acceptance/SqlServerConfigurationTests.cs)
- Source confirms the shared real LocalDB fixture and the application startup path. The new E02 proof must cover existing and new Child versions, correct history, tracked originals and a real independent-writer race under SQL Server. Existing JSON update/delete checks should identify any public behavior change induced by rowversion and return an incompatible outcome to Plan. For binary rollback use the frozen working-tree runtime, reconstructable from the base plus preserved overlays. Reviewed source/test Git dirt consists of the 13 JWT Round 2 paths, and overlapping files match both preserved states.
- The scoped Graphify query on the shared graph found no unique seed for the affected symbols. Source supplied the authoritative dependency evidence. Tasks assigns direction-specific HTTP and application behavior, composition and exception metadata to API, and workbook, SQL and Data Protection adapters to Infrastructure. Ancillary proof falls under E09.

## Red intent, feasibility and Excel evidence

- Target red outcomes on the preserved pre-Excel source include a missing-route response against the required endpoint contract, three migrations where a latest test now expects four, and missing vocabulary or schema behavior after valid fixture startup. Existing controls include old route behavior and historical migration assertions. Compare response and persisted outcomes for later wiring, parsing and transaction cases. An absent route is shared initial red evidence, so it alone cannot validate every workbook or concurrency assertion. Require positive controls, executable tests and clause-specific failures as dependencies become available. Keep production symbol references out of the initial red build until those symbols exist.
- Verified SDK 10.0.405, local EF tool 10.0.16 and presence of `MSSQLLocalDB`. The installed Mvc.Testing XML documents `UseKestrel` before initialization. Use the normal factory for most cases and owned Kestrel fixtures for transport behavior. Keep the locked main suite and separately capture pagination, EF parity, provider races, advisory, publish and load evidence on the same relevant snapshot. The Checklist executed workflow verifiers and environment checks. Test execution belongs to the candidate gate.
- Excel automation is registered on this host. No pilot blank has been generated or opened, and the named Excel-saved fixture is absent as expected at this stage. E04 should record provenance for the synthetic Excel-saved calc-chain fixture, independently check the expected part and formula cells, and embed it within the locked test scope. Use an independent package assertion path for generated cases. E09 must record actual Excel open/edit/save on both shipped layouts and successful preview after save. Registration and independent XML inspection establish different parts of feasibility. No compatibility, throughput or memory result is claimed here.

## Frozen input and baseline verification

The 67 unique task-scope paths and manifest entries match exactly. All 17 existing files matched their recorded hashes in both the checkout and the protected local archive. All 50 planned additions were absent in both locations. The archive contained exactly the 17 expected files. HEAD matched the recorded base revision. This preserves the three overlapping dirty API files by their exact working-tree bytes.

The handoff hash and all 22 frozen input hashes matched. SHA-256 values below identify the English input bytes reviewed.

| Input | SHA-256 |
| --- | --- |
| `docs/features/excel-import-export/handoff-checklist.md` | `03E1D62E7B41F6870B897AB285D5426180453A1C2EAE1FB7779CD73C5357660C` |
| `docs/features/excel-import-export/spec.business.en.md` | `641173BD507F553CBAED396FB7E52BF4448633253B21B5A95C90F96B001A94CA` |
| `docs/features/excel-import-export/spec.technical.en.md` | `AF664BC3CCF607794E753B85D9A3CAFC518622449DBA95098E3ABC0810B07AEC` |
| `docs/features/excel-import-export/plan.en.md` | `EFD2600BC71760C724750CDF05F64CE39369C8173990B17EF40D2731F9288BAF` |
| `docs/features/excel-import-export/approval-business.json` | `D5AC8D7DBCD12DA6B22F1665253BDEABDD69472713BE3376FCD9F8CB1643BD20` |
| `docs/features/excel-import-export/approval-plan.json` | `DD0EECDD3AAFC875291E7F680B8C22F1B46124766C938E72CD95234E96155137` |
| `docs/features/excel-import-export/analysis.md` | `9AFEDAD63770F1A4347A56DCEA88457FE7504ACC6503148708CFDFC765288B8A` |
| `docs/features/excel-import-export/tasks.md` | `45CBFD1238A4D202EADD960BBF11BE7109F18D2F61E9F35A9AD00348A8BE5FE4` |
| `docs/features/excel-import-export/before-state.manifest.json` | `AEBF805A481F9EA45991BDF6F8A44E790996D0C9ECBDE623BD6A15FBF7C23466` |
| `docs/features/excel-import-export/routing.md` | `E4ADD03E21C84809690F9AB83E1AD08DB0BE30C32FA41B8302B4B3C117906DAD` |
| `AGENTS.md` | `221B957665EDA1147AC56E907CA52244AC1205A9C5B84007ACEAE5497139E1FA` |
| `workflow.project.json` | `4B2B269BEFF249CA724DB8C79840B6D3111B5D253AF0FB10EA9E75510061FE76` |
| `workflow/modes/HARD.en.md` | `BAF0B82F82B6D8242B6CDC07327B922F6B73A0893B60182CCCD05508FC58C9ED` |
| `workflow/PROFILES.md` | `F76CCEE73B03B9D29B52F512DB91CDD27232D519E6E11C5EAC35E1EF215E741C` |
| `workflow/SKILLS.md` | `2D9CF4C332CB0D671FC3B6DEDAAFB06F7C5C0AF145A4C99141648044A70D649F` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `docs/context/technical/README.md` | `AC9D55FD7C892129BEDD5B2748B3A89BEB7EC76B5766BFEB8D58FC46A496ED9D` |
| `.agents/skills/spec-driven-workflow-mixed/SKILL.md` | `1D51D1324E4BDC16DA880AE4A3F3F2ED32FB24086E262DC1B3AF8A84FF9E3DF0` |
| `.agents/skills/csharp-api-template/SKILL.md` | `B3777DC85FB6FE4B6532B5C0395CDE0234811A9FADB93ADCEB910C85290EB2DA` |
| `.codex/agents/qa-test-engineer.toml` | `BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689` |
| `docs/features/jwt-identity/workflow.json` | `B59E21C7C0603CA3EA13EDFDF062B60A450AB6B4E26900BC21C503ED02B84824` |
| `docs/features/jwt-identity/test-lock.json` | `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9` |
| `docs/features/jwt-identity/converge-report.md` | `424E77AAD3970D9D0BE2F3B4AE4D15E6D648F413733D34DBE714017E947F85BB` |
| `workflow/WORKFLOW.en.md` | `AA03AD6C127B7376B610CADC62D33608BE9F1AE057976D177890228BC0F6BAEE` |
| `workflow/README.md` | `B701E66FCF7D3EF7B8469016D43C9E751C58C42180641F2D33A510095E65D860` |
| `workflow/scripts/Verify-Workflow.ps1` | `49A8DC54DA699C97AEC776ACC55E64FEA3286BB1C10FC2DBDE3BEEA2BAAD3776` |
| `MAP.md` | `DBFB56A2C42465F7180500C26EA17FB2F77731333F78BBA29A5682F8A28C78B7` |
