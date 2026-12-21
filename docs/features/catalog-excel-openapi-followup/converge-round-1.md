Status: FAIL

# Independent Hard Converge | Catalog Excel OpenAPI follow-up

Round 1 in the isolated `catechist-classroom-excel-worktree` at Git HEAD `d17d2bea2b97c97ebeb03c07d05c10e688de2995`. The Codex `spec-driven-workflow` profile records Hard mode for a quality-gate scope change. Fresh reviewer chat `01a29305-cf54-7f73-8254-605753efa8d3` applied the project reviewer role and `thermo-nuclear-review` to the public OpenAPI acceptance diff. The coordinator and runner configuration author is `01a291f7-4bd0-7d42-8867-a2481cd9f257`. The test author is `/root/test_author`, the independent Test QA context is `/root/predecessor_qa`, and the passing Checklist chat is `01a292fa-a2f9-70f3-9c13-acee675451c4`.

## Reviewed state

The English Converge handoff matched SHA-256 `8D8056F231B43F3BC8828ECE1A0A600349D33C46B6331B75945DCF326AFD7DC5`. All 15 pinned fingerprints matched. I compared the protected `baseline` and `final` directories under `C:/Users/Admin/AppData/Local/EYMManagement/catalog-excel-openapi-followup-review-snapshots` using file-by-file Git diffs. Both manifests match the Tasks scope exactly. All six protected file copies and the three corresponding live final files matched their declared hashes.

| Authorized path | Before SHA-256 | Tested SHA-256 |
| --- | --- | --- |
| `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs` | `698EF7DD8678CF3F40162B5B5ACF10BA9826F966A0D88BD015690A228FC2BE3E` | `3A6C9A12484412F5291F1C9D88A149B8CB1766A4385F3BECDE87C5526C2212A4` |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs` | `E6B05704FB1B2ED9D73F8CA18930EA4778C208C16F4C4B352B19ED34D97C3C2F` | `96A4BD9411E930DE4F565C124953685AF581F6997ED5660D6D39243E3ADCA528` |
| `workflow.project.json` | `8D07C3CB4CA4FECB7631D69A51D2045AE405C6D433DBB91267D6C1C1C27C3787` | `62557501D22268B8524B980108642E155EBB5AF189DC0579D2E24C6A7C95F486` |

## Criteria

| Criteria | Verified evidence | Result |
| --- | --- | --- |
| AC-01 / TC-01 | `ChildExcelTransportTests.cs:75` restricts the ordinal path selector to the Children workbook boundaries. Its six-path equality, existing method check, response status checks and XLSX assertions are preserved. The exact captured run passed. | PASS |
| AC-02 / TC-02 | `TemplateTransportTests.cs:20` reads the Development OpenAPI document and asserts both six-route inventories, methods, binary XLSX schemas, and the optional Classroom query UUID in the current inline operation metadata. The captured run passed. The cross-screen absence check misses inherited parameters. | FAIL — CEOA-001 |
| AC-03 / TC-03 | The three override values match the approved Plan and Tasks literally. The original override, default runner and global input settings retain their prior values. The only additional configuration diff is formatting in `supportedModes`. The 422 `export_capacity_exceeded` expectation remains at `ChildExportHttpTests.cs:815`, and that file matches HEAD. The four captured logs show the approved commands and exit 0. | PASS for isolated review |
| AC-04 / TC-04 | The captured original-feature run reports 44 passes. The frozen handoff reserves the two predecessor successor locks and original-feature lock disposition for their owners. Shared integration still requires those separately verified decisions. The supplemental regression logs alone carry no snapshot digest. | Separate owner gates pending |

## Findings

### Test coverage

- **CEOA-001 — Medium, blocking AC-02 / TC-02.** `TemplateTransportTests.cs:57`, `:75` and `:88` examine only the Operation Object's `parameters`. A valid path-level `academicYearId` on a Children or Catechist workbook route, or on another Classroom workbook route, would apply to its operation and still satisfy the test's absence assertion. The current Classroom registration emits the parameter inline, which accounts for the green run. Return to Stage 6 so the fact checks effective parameters at the path and operation levels, then obtain independent QA approval of the revised lock and capture a new exact run. [OpenAPI Path Item Object](https://spec.openapis.org/oas/v3.1.0#path-item-object)

No security red flags were found in the three-path diff. Round 1 has no prior finding IDs. Machine closure is withheld because CEOA-001 remains open.

## Test evidence and approvals

`CheckMode`, `CheckApprovals` and `CheckTestLock` each exited 0. The business and Plan approvals reference the user and independent Tech Lead contexts, respectively. `PreviewTests` reproduced the independent QA decision's digest `1468F85C9CBFC0887F5C9CA8F1BF9805BF566E44B9C97ACBDF45407A1FEF8D79`. The approved Test evidence file matched its locked hash `FF287A5F6FA014708E08FC8704005A7AC6DFB36DBDD44A930C8059E32E8FEF7D`.

The final captured command matches the locked command exactly.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'
```

`implementation-test-output.log` reports 2 passed, 0 failed, 0 skipped, and exit 0 in 3 seconds. Its command and digest distinguish this implementation run from the earlier QA evidence, whose aggregate stdout lacked individual test names. The snapshot in `closure-test-snapshot.md` (file SHA-256 `B7569314CA93386476EB63A691BDBB6E74A78D13935D2018D6ACD8881E416536`) reproduces the recorded digest with `PreviewSnapshot` and matches every protected final file and live scoped file. The captured log and implementation evidence carry the same digest.

Workflow-Snapshot-SHA256: D69AB7AC199BFB34F3E04933D857566CBB0DF2D7F4E129DFDCDDD2A892D4910B

I inspected the supplemental isolated logs for scoped commands and outcomes. Each reports exit 0 with zero failures or skips.

| Log under `.artifacts/` | Passed | SHA-256 |
| --- | ---: | --- |
| `openapi-followup-catechist-classroom-excel.log` | 44 | `F662A79D2B88FB4BE90C205F7ABA72F3572AB9CD58E3EF0CAC16FBF96A3B4012` |
| `openapi-followup-jwt-identity.log` | 175 | `8136FF1C899FF2C98BC7EF1AE9C4B4CC08AD2F3FDBD872EFD9E7CE1A18650345` |
| `openapi-followup-excel-import-export.log` | 278 | `24371B73743FDE1A9DB307828B069EA661627B034C5B4C2FE8C5AD32BA817025` |

## Verified frozen inputs

| Artifact under `docs/features/catalog-excel-openapi-followup/` | SHA-256 |
| --- | --- |
| `spec.business.en.md` | `1880FE552A1B0B8A450DC7EF90739942EAB066AFE562FC8AFD41ED859E3FD721` |
| `spec.technical.en.md` | `063FE03A24363A03330FAD78BFE4AB009960B120BA54C258D08E68529199C4D7` |
| `plan.en.md` | `66834690CA674438239608AC869F2240971D09EA4B012197EC8625D9952B71C3` |
| `analysis.md` | `553CC545CF8D3DB0D185CB5DCC1347A3140BD62648A8D4B8BD33E2BAB9264331` |
| `tasks.md` | `3A62B299473249284DB81CCEB26D4FE4C4B39939659BA7BB5BDBCBED6C235470` |
| `approval-business.json` | `0D658F2517FAE7DC8B3FD44555EDFDDEF9D86F51B2BF91A890170105DAC62D9E` |
| `approval-plan.json` | `27C8FF2E3934AA021224FF254483F214C037E23D1A36DB40C8EB04C018DF7E47` |
| `handoff-checklist.md` | `306BFC5CFD3760FD668030B5D686A9F912FCB52360CD81A2BB3CD3E5579463FC` |
| `checklist-report.md` | `BC4CC86706F887A44F43321B7D57C16AA33C33C0DB1A0281474909B2766C91B2` |
| `test-lock.json` | `CC266C2E01CAB9855D8CE325E7CB126A28898743F38129519E7DFC4B8E3FDC69` |
| `test-qa-review.md` | `47AF15D61389F8DA5D7E5361D57B26BD907CF0C8EF6D88993E313835ED29CF57` |
| `implementation-evidence.md` | `DF06F69B01013AB97D8D2CBB7B866C2A24CDEC294177B3ADAF651E7052E576B2` |
| `implementation-test-output.log` | `846C62AE9337CCD5754FD226698DF79309362305DC5B664D9FD3406BFC83120F` |
| `before-state.manifest.json` | `A00D3FD6E1BD6D0ED0D4AFE66239FA599FD3CBA18453D82AF52CBEEC2BA8A3C1` |
| `after-state.manifest.json` | `830FEB8489CEF624B2D09AE04DF3C8B7E8FD841ED764677CDE7CEBB03F8A810F` |
