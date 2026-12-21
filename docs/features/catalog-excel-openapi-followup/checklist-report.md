Status: PASS

# Independent Hard Checklist | Catalog Excel OpenAPI follow-up

Stage 5 QA reviewed the revised scope in fresh Codex project chat 01a298dc-2bf8-7423-af76-a6389e29e18c, delegated by coordinator chat 01a291f7-4bd0-7d42-8867-a2481cd9f257. This review used the qa-test-engineer role and Codex spec-driven-workflow profile, separately from the coordinator, Plan author /root/plan_author, Plan approver /root/plan_approver, Test QA context /root/predecessor_qa, previous Checklist chat 01a292fa-a2f9-70f3-9c13-acee675451c4 and follow-up round-one reviewer chat 01a29305-cf54-7f73-8254-605753efa8d3.

## Integrity and scope

- The isolated checkout is catechist-classroom-excel-worktree at HEAD d17d2bea2b97c97ebeb03c07d05c10e688de2995. CheckMode reported Hard at Checklist. CheckApprovals exited 0. The English business approval digest is 0014EE79BD31BB82BF65CEB54A0EE77CEFFC7ACCF507FE92FE655AAD71F8F07D and the independent revision Plan approval digest is E3FFAF308BDB0F4A1069C1EF8F4C74D169A19A7F67B89C7435FF82A16FF4F66E. The handoff and all ten pinned inputs matched. Direct source verification was used because the isolate has no Graphify index.
- Both pinned four-path manifests match the Tasks scope. Every protected copy matched its own manifest. The four live files matched before-state-capacity-fix.manifest.json. The original expanded baseline retains the prior three pins, and the archived expanded round-one copies also matched their manifest. The new fourth path matches both baseline hashes and has no working-tree diff from HEAD. The original feature's historical round-three protected snapshot verified all 61 entries. The earlier follow-up Checklist report has an identical copy under scope-history/openapi-original.
- The authorized paths are the Children transport OpenAPI predicate in ChildExcelTransportTests.cs, the new-screen OpenAPI fact and its local coverage in TemplateTransportTests.cs, three runner overrides in workflow.project.json, and the capacity theory fixture in ChildExportHttpTests.cs. The current pre-fix target already contains the OpenAPI corrections and runner values. The newly approved work is scoped to the capacity theory fixture. Production code, the real deadline, separate deadline tests, the default command, global input paths and exclusions, and the verifier are outside scope.
- Current CheckTestLock results were exit 0 for Catechist/Classroom Excel and JWT Identity, exit 1 for the follow-up because its approved documents changed, and exit 1 for Excel Import/Export because its locked input scope or content differs. These checks describe the pre-fix candidate. A fixture edit affects overlapping input fingerprints regardless of the selected runner filter.

## Criterion review

| Criterion | Sources and tasks | Behavior to verify | Result |
| --- | --- | --- | --- |
| AC-01 / TC-01 | English specs and Plan, T2/T4, ChildExcelTransportTests.cs | Query the actual Development document. Require the six exact Children paths after applying the ordinal screen boundary. Preserve the method, 200/401/403 and upload 413/415 status checks, binary media checks and exact method name. | PASS |
| AC-02 / TC-02 | English specs and Plan, T2/T4, TemplateTransportTests.cs, round-one CEOA-001 and round-two QA | Require each new screen's six exact path/method pairs and string/binary XLSX for the designated bodies. Require one optional string/UUID academicYearId query parameter on Classroom workbook download and enforce absence on all other covered workbook operations. Retain round two's Path Item and Operation parameter checks for inherited metadata. | PASS |
| AC-03 / TC-03 | Approved Plan commands, T3/T3a/T4, ChildExportHttpTests.cs, existing UploadClock and WorkbookWorkspace | The four exact command strings match Plan, Tasks, live config and the prior round-two runner logs. The two predecessor filters also match the independently reviewed proposal literally. The JWT and Excel commands have 10 and 15 fixture selectors respectively. The follow-up selects two exact methods and the original feature retains its namespace filter. The supplemental capacity filter selects the existing two-input theory. For both inputs, exercise the one-shot workbook timer in one derived host, observe it armed, leave it unexpired, and verify disposal before recovery. Keep the valid XLSX and last physical row assertions, the 422 export_capacity_exceeded response with no rejected attachment, cleanup and recovery. Run the separate deadline scenarios through the existing Excel filter. | PASS |
| AC-04 / TC-04 | English Plan, T1/T5, protected snapshots and prior independent QA | Require applicable owner preparation authorization before protected edits. Bind later owner decisions to the exact scoped commands, selected counts, results, fingerprints and candidate. Keep original approvals, locks and all existing Converge history. Obtain refreshed independent QA decisions and a fresh eligible follow-up Converge for the resulting candidate before shared promotion. | PASS |

The round-two runner logs show 2 follow-up, 44 original-feature and 175 JWT passes. The exact Excel command exited 1 with 276 passes and two failures. The maximum valid workbook returned 503 excel_busy after about 69 seconds. The overflow case returned 503 after about 70 seconds and its problem code was not captured. The earlier standalone capacity run passed both cases. The 60-second one-shot timer and existing derived-host clock fixture make the proposed isolation feasible. The exact cause of the overflow failure remains unconfirmed. If a capacity case still fails, record the safe problem code, elapsed time and exact run state, then return the failure for scope review.

No blocking Checklist findings. This disposition covers the frozen Stage 5 scope and verification intent. T1 owner authorization, fresh Stage 6 runs and QA lock decisions, and the applicable Converge disposition remain pending. This review ran integrity checks only and wrote this report.

## Verified SHA-256 fingerprints

| Input | SHA-256 |
| --- | --- |
| docs/features/catalog-excel-openapi-followup/handoff-checklist.md | 0BDFB76309664AB8CC3B280686EB09C13EA0C5F4A45C012F3A6FB9D3D5F814C6 |
| docs/features/catalog-excel-openapi-followup/spec.business.en.md | 1880FE552A1B0B8A450DC7EF90739942EAB066AFE562FC8AFD41ED859E3FD721 |
| docs/features/catalog-excel-openapi-followup/spec.technical.en.md | 3FF845E87242AF311720BE1962AB56ACBA359853B1EBAFAAEF42B534A05D5772 |
| docs/features/catalog-excel-openapi-followup/plan.en.md | A2E0B3B5B294F2229F52FBBDC6DAD019DE31DCDB0540ADE31821527F19E7DCE7 |
| docs/features/catalog-excel-openapi-followup/approval-business.json | 0D658F2517FAE7DC8B3FD44555EDFDDEF9D86F51B2BF91A890170105DAC62D9E |
| docs/features/catalog-excel-openapi-followup/approval-plan.json | 91B8C33D6723E7087C50F5607F8FCCD65D459DC46890DD4BB24E3332AB16BD38 |
| docs/features/catalog-excel-openapi-followup/analysis.md | A054536199466312358A76EF8A10572FB04C10486385353F69E10531EE35B08B |
| docs/features/catalog-excel-openapi-followup/tasks.md | B8CD4F0F0A82C0F20A066BC87B8344BDDA0B8E5954DA36DBA10908415BCAC2B8 |
| docs/features/catalog-excel-openapi-followup/before-state-capacity-scope.manifest.json | 0085357628103A2FDFFDB8CA18DA9C7418354204567480B2732F51DF2E5B12FE |
| docs/features/catalog-excel-openapi-followup/before-state-capacity-fix.manifest.json | 509A1423B21F1CCE8709D40DBBDB9C5AFADA66ABEBC3EE2A72E549876B96D78F |
| docs/features/catalog-excel-openapi-followup/excel-deadline-investigation.md | 5B3B5DAB0054759B9E0B55ADA892C4370E9AFAE9ACB611C3CE685C4624E66CE9 |
| docs/features/catalog-excel-openapi-followup/workflow.json | EB282D719099B610642CAAC11FA2A40341FEA648DBBFA206DFC6CBB7C0F6AAE5 |
| docs/features/catalog-excel-openapi-followup/after-state-round-1-capacity-scope.manifest.json | 259CEC707C20233E60BF39991EE6049542A98460AA1C1A4C204DC4CED21FC146 |
| docs/features/catalog-excel-openapi-followup/after-state-round-2.manifest.json | 85FEAD54EFE26E10481C8B166641713D1AE7345CD2D0ABDF290914C844158959 |
| docs/features/catalog-excel-openapi-followup/test-qa-review-round-2.md | A97934E18E6C75939EF240781EB66BD99F703C3FFE1E5389CEA111B87765DB31 |
| docs/features/catalog-excel-openapi-followup/converge-report.md | 232F0313C1E74219ABEDA425C7CFEBC3786405BAA0F7AAE8AE5B7B8AE823CA9B |
| docs/features/catalog-excel-openapi-followup/scope-history/openapi-original/checklist-report.md | BC4CC86706F887A44F43321B7D57C16AA33C33C0DB1A0281474909B2766C91B2 |
| docs/features/catechist-classroom-excel/after-state-round-3.manifest.json | E5E31C8BCB133FD68E59A9F7BE13D22A06F3386F352979452F80C879348B9147 |
| D:/LongLe/Code/EYMManagement/docs/features/catechist-classroom-excel/predecessor-scope-proposal.en.md | 2AB12F437FCFD38958E4B5A007FE700591020B853CB1A7F85DF5BDFE390600D9 |
| AGENTS.md | 08D8929695EC5CCF0AA9FDBAD6B9C8F5EF39582D84DD87BFCA2B0F672F415B29 |
| MAP.md | 522B296CD097205B7C03C3F8B3D5B969248EF0A2E61D568C909C4E36A2C2F3E2 |
| workflow/WORKFLOW.en.md | 389F7AEDE8481360CA526D14AC3ED5282AE3F11D976393EBDD953DF9C3FA5310 |
| workflow/modes/HARD.en.md | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| workflow/templates/handoff-checklist.md | 098ECCBD4F5295349A2EB6BF7A4B0EAB6A0134815A5D5FFD4587AE99550953AA |
| workflow/scripts/Verify-Workflow.ps1 | ADB447D013AE56090DBDC7C8E17A3C1905F2276939BD32DCE6D8AC952D9CFF43 |
| .agents/skills/spec-driven-workflow/SKILL.md | 7FF3D2096D66387E81046A37A54BF749C03FD30FF0B96B94513B38014D8C23FD |
| .codex/agents/qa-test-engineer.toml | E53F62B7706E9A94BF2AA8FD44649FFF207FA208D75AEA4D0D8C1BFEE9F9F467 |
| docs/context/technical/README.md | 20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B |
| .artifacts/child-excel-row-boundary-isolated.log | 1EF746AA359A16DCFD95E83D5F7B905CC91A5B06E37185D680C9DD0BE50CBE50 |
| .artifacts/openapi-round-2-catalog-excel-openapi-followup.log | 2B1D4D2317539B698333A1448AAE4564D4E63B6D8172B8AB72F455A88B2BCD60 |
| .artifacts/openapi-round-2-catechist-classroom-excel.log | 55420EE3B9B57A474D0D2C655DD1D0ADE14BDDB1B87E636D5049CE3A1AD2B603 |
| .artifacts/openapi-round-2-excel-import-export.log | 958FA2886F0BC0AFBF99DFF028A71C3C2E243FF8164C5E70116D1DCFE1D0CB0E |
| .artifacts/openapi-round-2-jwt-identity.log | CE1AC9C18A16429B7524C0806AB6B4403623CD180F192A4AACCEFF6A1D5DD915 |
