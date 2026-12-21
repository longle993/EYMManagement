Status: PASS

# Hard Checklist | Catalog Excel OpenAPI follow-up

Independent Stage 5 QA in fresh Codex project chat `01a292fa-a2f9-70f3-9c13-acee675451c4`, using the `qa-test-engineer` role and the Codex `spec-driven-workflow` profile. The desktop delegation came from coordinator chat `01a291f7-4bd0-7d42-8867-a2481cd9f257`. The gate chat is separate from plan and analysis author `/root/plan_author` (`01a291ff-0daa-7c81-ba8c-6b45a62efd7b`), plan approver `/root/plan_approver` (`01a29205-6e49-76f1-bca4-9b78e7a2a0ec`), predecessor design QA `/root/predecessor_qa` (`01a29214-a15e-7612-9bb6-97ce5d9a8ad2`), and original round-three reviewer `01a2929c-3194-7790-b59a-40e6eda4e346`.

## Integrity and scope

- Reviewed `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-worktree` at HEAD `d17d2bea2b97c97ebeb03c07d05c10e688de2995`. Handoff and all eight pinned inputs matched. The mode record selected Hard for a quality-gate scope change and identified Checklist as the current stage.
- `CheckApprovals` returned exit 0 for the follow-up, original feature and both predecessors. The follow-up approved business digest is `0014EE79BD31BB82BF65CEB54A0EE77CEFFC7ACCF507FE92FE655AAD71F8F07D` and its independent Plan digest is `0A337B327FA0C71C571617BA4BFA3B58D75F2BF6A4C95C61789FC460CF9125D1`.
- The Tasks scope and before-state manifest match exactly. All three live files and their protected baseline copies match their individual manifest hashes. The scope is `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs` for the predicate, `tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs` for one fact, and `workflow.project.json` for three feature overrides. The default command, global test paths and exclusions, verifier, production behavior and row-boundary test are outside the candidate scope.
- All 61 original round-three entries matched both the live isolate and the protected round-three copy. The current original Converge report matches the archived round-three report byte for byte, and `CheckClosure catechist-classroom-excel` validated the original recorded evidence with exit 0. The historical round-three verdict covers its exact isolated candidate and captured 43-case run. All three original review rounds remain part of that candidate's history.
- `CheckTestLock catechist-classroom-excel` returned exit 0 on the untouched isolate. `CheckTestLock jwt-identity` and `CheckTestLock excel-import-export` each returned exit 1 with the existing locked scope/content mismatch. A narrower runner still uses the shared acceptance input root. The coordinator must confirm applicable owners' protected-file authorization under T1 before edits and route any original-feature lock impact to its owner.

## Criterion review

| Criterion | Source and coverage | Verification intent | Result |
| --- | --- | --- | --- |
| AC-01 / TC-01 | Business and technical specs, Plan 2, Tasks T2/T4. The existing Development OpenAPI fact in `ChildExcelTransportTests.cs:58` compares six Children paths to every import/export path. The saved combined run shows Catechist paths in the actual collection. | Scope the ordinal predicate at the Children screen boundary. Keep the exact six-path equality, operation and method checks, 200/401/403, 413/415 on uploads, the existing binary workbook media checks, and the exact fact name. The assertion catches missing or extra Children routes while allowing the two independent groups. | PASS |
| AC-02 / TC-02 | Business and technical specs, Plan 2, Tasks T2/T4. The workbook import and export endpoint registrations supply the media metadata. `CatalogWorkbookExportEndpoints.cs:37` adds the year query metadata on the Classroom download only. Existing ordinary Classroom metadata verification stays in `HttpContractTests`. | Add one actual-document fact in the existing feature class. Check six exact paths and methods independently for each new screen, string/binary XLSX in each prescribed request or 200 response, and exactly one optional query string/UUID `academicYearId` on the Classroom workbook download. Check absence on the other covered workbook operations across all three screens. This protects the public document, complementing existing runtime transport tests. | PASS |
| AC-03 / TC-03 | Approved Plan runner block, Tasks T3/T4, independently accepted English predecessor proposal and `ChildExportHttpTests.cs:775` and `:815`. Each of the two predecessor command strings matches the prior QA design literally. All referenced predecessor fixture names exist. | JWT selects 10 fixture prefixes and Children Excel selects 15, including the Children OpenAPI fact and 422 theory. The follow-up selects two exact qualified method names with equality and the original command matches the existing namespace override literally. Stage 6 records actual selected cases, results and fingerprints using approved filters. The preserved row-limit expectation is HTTP 422 with `export_capacity_exceeded`. | PASS |
| AC-04 / TC-04 | Plan 4, Tasks T1/T5, original round-three frozen manifest and approval record, and both predecessor lock checks. | Require independent owner decisions for the exact predecessor successor commands, selected cases, exit evidence, test-domain fingerprints and candidate state. Preserve the predecessor records and original review history. Run the original feature filter on the follow-up candidate and resolve its lock impact. The follow-up has its own lock and fresh Converge. Shared promotion depends on the required verified decisions. | PASS |

The earlier QA decision accepts preparation of a separate isolated candidate once its exact scope and Checklist prerequisites are met. The earlier combined run recorded the Children path inventory failure and an HTTP 503 on the over-limit export. The pinned standalone log records 2 passing row-boundary cases in 10 seconds on the unchanged application. The 503 cause remains unresolved. If it recurs, TC-03 requires the safe problem code, elapsed time and exact run state. The follow-up plan retains the 422 expectation.

No blocking Checklist findings. This disposition covers Stage 5 for the frozen inputs. The protected-file authorizations, executable evidence, Test Locks, original-feature lock disposition, follow-up Converge and shared promotion are governed by the later or owner-specific decisions in T1 through T5. This review executed integrity checks only and wrote this report.

## Verified input fingerprints

| Input | SHA-256 |
| --- | --- |
| `docs/features/catalog-excel-openapi-followup/handoff-checklist.md` | `306BFC5CFD3760FD668030B5D686A9F912FCB52360CD81A2BB3CD3E5579463FC` |
| `docs/features/catalog-excel-openapi-followup/spec.business.en.md` | `1880FE552A1B0B8A450DC7EF90739942EAB066AFE562FC8AFD41ED859E3FD721` |
| `docs/features/catalog-excel-openapi-followup/spec.technical.en.md` | `063FE03A24363A03330FAD78BFE4AB009960B120BA54C258D08E68529199C4D7` |
| `docs/features/catalog-excel-openapi-followup/plan.en.md` | `66834690CA674438239608AC869F2240971D09EA4B012197EC8625D9952B71C3` |
| `docs/features/catalog-excel-openapi-followup/approval-business.json` | `0D658F2517FAE7DC8B3FD44555EDFDDEF9D86F51B2BF91A890170105DAC62D9E` |
| `docs/features/catalog-excel-openapi-followup/approval-plan.json` | `27C8FF2E3934AA021224FF254483F214C037E23D1A36DB40C8EB04C018DF7E47` |
| `docs/features/catalog-excel-openapi-followup/analysis.md` | `553CC545CF8D3DB0D185CB5DCC1347A3140BD62648A8D4B8BD33E2BAB9264331` |
| `docs/features/catalog-excel-openapi-followup/tasks.md` | `3A62B299473249284DB81CCEB26D4FE4C4B39939659BA7BB5BDBCBED6C235470` |
| `docs/features/catalog-excel-openapi-followup/before-state.manifest.json` | `A00D3FD6E1BD6D0ED0D4AFE66239FA599FD3CBA18453D82AF52CBEEC2BA8A3C1` |
| `docs/features/catalog-excel-openapi-followup/workflow.json` | `EB282D719099B610642CAAC11FA2A40341FEA648DBBFA206DFC6CBB7C0F6AAE5` |
| `docs/features/catechist-classroom-excel/after-state-round-3.manifest.json` | `E5E31C8BCB133FD68E59A9F7BE13D22A06F3386F352979452F80C879348B9147` |
| `docs/features/catechist-classroom-excel/converge-round-1.md` | `1643155A6C268E08AC38EE34F9A35A36E7A5614F6BFC6C88261647417A643735` |
| `docs/features/catechist-classroom-excel/converge-round-2.md` | `199776553315D3CEB2F52C7299E6F9D6FB943F39C089C8BFEAA95AB76F162029` |
| `docs/features/catechist-classroom-excel/converge-round-3.md` | `D0CC398DCA31B1CCCC5E79CB135471676EF8B4A783D056C8761D2F07721B43F9` |
| `docs/features/catechist-classroom-excel/post-converge-predecessor-followup.md` | `FE4855E0B1DE1D26EE8615DF138C577AD2148525B5E5EBEA5449501E106E0BF5` |
| `D:/LongLe/Code/EYMManagement/docs/features/catechist-classroom-excel/predecessor-scope-proposal.en.md` | `2AB12F437FCFD38958E4B5A007FE700591020B853CB1A7F85DF5BDFE390600D9` |
| `.artifacts/child-excel-row-boundary-isolated.log` | `1EF746AA359A16DCFD95E83D5F7B905CC91A5B06E37185D680C9DD0BE50CBE50` |
| `.artifacts/catechist-classroom-excel-predecessor-focused.log` | `155986BA7EF0D7DA6237E5C617020D8D13DF3C65CE8BB895C2C7AD745D28C569` |
| `AGENTS.md` | `08D8929695EC5CCF0AA9FDBAD6B9C8F5EF39582D84DD87BFCA2B0F672F415B29` |
| `MAP.md` | `522B296CD097205B7C03C3F8B3D5B969248EF0A2E61D568C909C4E36A2C2F3E2` |
| `workflow/WORKFLOW.en.md` | `389F7AEDE8481360CA526D14AC3ED5282AE3F11D976393EBDD953DF9C3FA5310` |
| `workflow/modes/HARD.en.md` | `C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A` |
| `workflow/templates/handoff-checklist.md` | `098ECCBD4F5295349A2EB6BF7A4B0EAB6A0134815A5D5FFD4587AE99550953AA` |
| `.codex/agents/qa-test-engineer.toml` | `E53F62B7706E9A94BF2AA8FD44649FFF207FA208D75AEA4D0D8C1BFEE9F9F467` |
| `.agents/skills/spec-driven-workflow/SKILL.md` | `7FF3D2096D66387E81046A37A54BF749C03FD30FF0B96B94513B38014D8C23FD` |
| `docs/context/technical/README.md` | `20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B` |
| `workflow/scripts/Verify-Workflow.ps1` | `ADB447D013AE56090DBDC7C8E17A3C1905F2276939BD32DCE6D8AC952D9CFF43` |
