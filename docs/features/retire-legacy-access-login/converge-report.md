Status: PASS

# Hard Converge round 1 for retiring legacy Access login

Checkout `D:/LongLe/Code/EYMManagement`, Codex profile, base `e4b8d417b74778b0c67fbac58f2aec84cd73a613`. Independent Converge context `mcp:launch:2e0dd4d23213a71cde7f8f25cc6c022d9f23157d5c6e7ff1c391f8540d5099d7` and Codex context `01a2bfbc-54c0-7a92-bbbe-35a6397c2aa1`. The closure block records the separate coordinator, Checklist, and implementation contexts. This reviewer did not author the implementation or approve its tests.

## Review target and gates

Applied spec-driven-workflow and the project-local Pstack blast-radius and principle-prove-it-works skills. Compared the protected `.artifacts/retire-legacy-access-login/before` and `.artifacts/retire-legacy-access-login/after-final` trees using file hashes, file comparisons and parsed OpenAPI. Both manifests match the 35 unique paths authorized by Tasks. Verified bytes and explicit absences on both sides, including six generated additions and the deleted standalone response model. Verified the after entries against the checkout before and after the independent test run. The closure block lists the reviewed paths and verified hashes, including all 16 frozen input fingerprints. Scoped whitespace validation passed with CRLF accepted.

PowerShell 7.6.9 returned exit 0 for CheckMode, CheckApprovals and CheckTestLock. The independent Checklist recorded PASS for the same specs, Plan, Tasks and before manifest. The business record binds the user's decision to the English spec. The Plan and replacement lock record decisions from the independent Tech Lead and QA respectively. The revised QA lock retains the exact lifecycle command and points to the fixture correction evidence. All nine overlapping locks independently passed CheckTestLock. Approval references were verified against the frozen records. Confirmation in the originating discussions belongs to the coordinator.

## Criteria

| Criteria | Result and evidence |
|---|---|
| AC-01 / TC-01 | PASS. The route, anonymous startup exception and standalone issuance are removed. The lifecycle suite posts valid fixture credentials with renewal enabled and disabled, verifies 404 and checks that no token, cookie or session row is issued. |
| AC-02 / TC-02 | PASS. Compared both canonical documents semantically. The old route is the only removed path, existing operations retain their definitions, and the added contract entries are the approved Catechist Attendance regeneration. The generated standalone operation and model are gone. Lifecycle and cutover tests inspect live OpenAPI. Final local HTTPS evidence confirms live snapshot parity, 93 generated files and a successful protected Children call using the generated client. Hosted Ubuntu and Docker execution remain unverified. |
| AC-03 / TC-03 | PASS. `AccessJwtSettings.BindCurrentSession` delegates after JWT validation to `AccessSessionStore.FindCurrentAccountAsync`. The lookup requires the bearer digest, active unexpired session and account, current account stamp, a family owned by that account, current epoch, and a live family. The migration test presents a still-valid historical signed bearer and gets 401 on the protected endpoint. The same account signs in over the renewable route and gets 200 from that endpoint. |
| AC-04 / TC-04 | PASS. Prepared and fixed-cookie issuance, refresh and replacement retain their routes and authorization. Bearer logout consumes the verified session feature and locks the selected renewable family. A missing or familyless row returns not found at the store before mutation. The lifecycle, cutover, replacement and JWT evidence covers targeted revocation, surviving unrelated credentials, permission checks, and no credential on a failed write. |
| AC-05 / TC-05 | PASS. Missing renewal settings preserve startup and return 403 with no token or cookie on current sign-in. Startup still validates the configuration pair. The API runbook explains canonical HTTPS Origin, renewal epoch and migration prerequisites. |
| AC-06 / TC-06 | PASS. No schema, mapping or migration changes in the authorized diff. Migration tests confirm that denial of protected access and logout leaves the historical familyless record active in storage and that rollback behavior is preserved. |

## Executed evidence

Workflow-Snapshot-SHA256: BE9D9DD2CFA50382CDFE0A6550AAB845F086B25491A4DA8E966B78EBEEE6BE2C

PreviewSnapshot reproduced this digest from the implementation draft. The exact command in the closure block exited 0 with 30 passed, zero failed and zero skipped in the frozen implementation log. An independent rerun of the same command with `DOTNET_PROCESSOR_COUNT=4` exited 0 with 30 passed, zero failed and zero skipped. CheckTestLock passed after the rerun and the checkout still matched the final manifest.

Compared the final per-command logs under `.artifacts/retire-legacy-access-login/final-checks` with the implementation summary. They record successful runs on the same snapshot, including 803 full API tests, 176 JWT/Access tests, 279 Excel tests, 17 cutover tests, 17 replacement tests, 99 web unit tests and 47 Playwright tests. The HTTPS log records successful snapshot verification and the generated client smoke test with loopback certificate trust.

## Findings

No blocking findings or Security RED FLAG findings. No previous Converge findings apply to round 1.

```json workflow-closure
{
    "status":  "pass",
    "blockers":  [

                 ],
    "round":  1,
    "checklistChat":  "mcp:launch:ea7c73ae2e730e3ae47f590258a2ed8ec4f00221f0944d086a0ece7df7a8494d",
    "convergeChat":  "mcp:launch:2e0dd4d23213a71cde7f8f25cc6c022d9f23157d5c6e7ff1c391f8540d5099d7",
    "coordinatorChat":  "6c87fa47-2716-43af-a2df-caf5ae99c9d9",
    "authorChat":  "/root/legacy_login_dev",
    "reviewTarget":  {
                         "kind":  "snapshot",
                         "before":  {
                                        "path":  "docs/features/retire-legacy-access-login/review-before.json",
                                        "sha256":  "9D5C5EE8C3E52ED45FFB7D9587842EC0C7C84A39039BB73E0459423CA6BEFC22"
                                    },
                         "after":  {
                                       "path":  "docs/features/retire-legacy-access-login/review-after.json",
                                       "sha256":  "69FC2DD19B9E4EDD42EBFA5300D6B36694C719D5966681C1DE3F1EDC076EF5A1"
                                   }
                     },
    "snapshot":  [
                     {
                         "path":  "workflow.project.json",
                         "sha256":  "80E412F7EDE72CC723CDC15444DEB39FA2E57F372154DE90B02B03664CE60741"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
                         "sha256":  "8297DD6DBC304C1EBC1609C9E3DF7CDC4F0BEB20ABA2FB6BBE7730E267345CE4"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Security/AccessAuthorization.cs",
                         "sha256":  "9F301B6505489CD618C7C9A96084984CD12FD3B9007D85090113B44E6A5A23D6"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Security/SessionTokenIssuer.cs",
                         "sha256":  "A907AF554BF98FF362CC04D356A66B05B06E3DE3AC686C5DEE8FE802809D8693"
                     },
                     {
                         "path":  "src/EYMManagement.Api/README.md",
                         "sha256":  "E295C76FCA7B32E74CA3F309A8E4F01C0273A0FBB55225D9ECB251222FEFA567"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Access/AccessContracts.cs",
                         "sha256":  "2C4E5122E9D3E67240B1437DB5845350847EE3A01CAD4AFB8511B04DD86ACF5C"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs",
                         "sha256":  "07F8329D71BA681D7E85D76537C8AC902D109360536FE60E3C42306FB92C66E5"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs",
                         "sha256":  "624F0AFD4F0900C15405A40F415D71AE11A011B7C0519D9CAF7743E90F32C758"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
                         "sha256":  "FCEE99C650924C64E8A867D8297734644C67E1E932CC75EBC86711F563AFAFF4"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs",
                         "sha256":  "B361911B39D38326DED58619D49F0AAC1F3BEE2CE535DB40040A6C3DB07D8E00"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs",
                         "sha256":  "BA0F28306D28871D9DAC8AE435DACA055E6BF56652134F23D4D932F1F1A70A50"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs",
                         "sha256":  "47D973B484D1542A89BC2F9EA76F21F869FE35BA6C354566942917FA049AA321"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs",
                         "sha256":  "94D639E7BD013679B5FDA178BFCB61A9B960666A0E65A09C52001FB6F5009A76"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportWorkbookFixture.cs",
                         "sha256":  "DA5029449FAD56668B2F129985DABEBCF4F95BB39B034F53CA5D271B706B8B3F"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/WorkbookFixture.cs",
                         "sha256":  "CBBC96D3AEC7942C245FF54A6FDBD273BA381FF423C0FEF3B639CF65DF3FAFCF"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.SessionLifecycle.Tests/SessionLifecycleFixture.cs",
                         "sha256":  "344732D48352CF14C01BA2FB02368811B25001007D0BEA12EF45A3C594EEC093"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.SessionLifecycle.Tests/SessionLifecycleHttpTests.cs",
                         "sha256":  "151C82AFDBD433614C146930368C00D788FC4009AC7CFA508C75B2237D09E2B6"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.SessionLifecycle.Tests/SessionLifecycleMigrationTests.cs",
                         "sha256":  "912DCC5B222D274556456FCF3D7E35F32874DDCF543C9E91D71F28E429025056"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.SessionReplacement.Tests/SessionReplacementHttpTests.cs",
                         "sha256":  "BAC1F0FECA2AD94196DC3BCE0C0167363EF4088646101361819013159CDDEC8B"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Cutover.Tests/CutoverFixture.cs",
                         "sha256":  "9DE4130FB5E693EB7173005F40B7277793F7335A5C931AE486A9DBFB3D5360EE"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Cutover.Tests/CutoverSessionTests.cs",
                         "sha256":  "F2C6031F9FDB5F33D518539C927E007B7A765BBF491F22EF5D4E3D9E85A0BC4F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/openapi/v1.json",
                         "sha256":  "AC3F8813100A9147DC7DFFC7D2A9FD02270B222008821D7E83B3C4FF74F01C30"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/access/access.ts",
                         "sha256":  "6181CAF5A6E12E5B0EA930F25C46BD377669F1F2EB905B658DF345E420789170"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/index.ts",
                         "sha256":  "A000176A27EEED4CB80ACA654DB89F17A977D061FB276B2823A0CD1C87757696"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/postApiAccessLogin200.ts",
                         "sha256":  null
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-cutover/access-session.test.ts",
                         "sha256":  "EA15826ADE34C3649BD94CED6AE8983A09E389936D979F10C6967D7B2BA1B44B"
                     },
                     {
                         "path":  ".github/workflows/frontend-foundation.yml",
                         "sha256":  "C9C282CDE6B50F0CAB2C8383487A85709483AF53C8AB97C3EB42A48F4C4185CA"
                     },
                     {
                         "path":  ".agents/skills/csharp-api-template/references/eymmanagement.md",
                         "sha256":  "D10A0EC9F998DC5B140B9D97DF3B099499C82380E2406F542815047DB8D5C0A9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/catechist-attendance/catechist-attendance.ts",
                         "sha256":  "9F5C3AF8508D0ABE3CA8963ABF2B980AA94642F19376E92BB050DE5783848751"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/index.ts",
                         "sha256":  "FF078D8C62B09DA66CC2D9C12EDDD5F585478182D38B3BB2A90DA82FD623715E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistAttendanceCreateBody.ts",
                         "sha256":  "71802FB6F0E59F7C9E69008919461186C0CDE82D341CB95D906BA6347249EC5C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistAttendanceDto.ts",
                         "sha256":  "0AFB6952745148BF4FFDE2C992AD8B8CB7FE2686004C003ACB2C57A74AC78F58"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistAttendanceUpdateBody.ts",
                         "sha256":  "D446F127D4BFC8D86C40C6DFB995E306961C5F7A6807A8DC799F7B7117059EB8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogCatechistAttendanceByMonthParams.ts",
                         "sha256":  "365AE57F1750F7711DF0D3E82D222E557A2515343FE24F60494CD40FA9C717E1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfCatechistAttendanceDto.ts",
                         "sha256":  "F601B534FB094DC46301CE03A9108B8A0E74B3BC09342E433C6AC366974A3B6A"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/retire-legacy-access-login/spec.business.en.md",
                          "sha256":  "02AA828CE6EBA4366A11DE23935BE9095365F11D40E280DCFBC4D93C9183CDAE"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/spec.technical.en.md",
                          "sha256":  "6C9F1592A6E05A29A95DCE40A15623F0E5D13E058D0F9800CEC7D456BD98327A"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/plan.en.md",
                          "sha256":  "BC5620B9CEB426F8FF85D0BDFD1407FFDAD9A22B64BE567A3C6414129408C0C2"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/analysis.md",
                          "sha256":  "C04573C1642293EEDD4495F5F0A317555E4F46FDCA80A56DCB1F0E181E0ABA3C"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/tasks.md",
                          "sha256":  "D4FDFD0FE973169C84165C6D68AFFD2DF26BC6446051867FF22AEECB49C433C9"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/approval-business.json",
                          "sha256":  "56664772F7B5681824CB1882010CEFC318B2B932B1888CF71D6BF69E158973CF"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/approval-plan.json",
                          "sha256":  "67E39162BE811A4FA0E5B7E1502AA988B184F1D8B95FCB2DBE94C6E703A48147"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/handoff-checklist.md",
                          "sha256":  "1D875811085380CFC3BB46BB988E10E45186F699A4E67032FA1303B958AD8A7D"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/checklist-report.md",
                          "sha256":  "90FF0194908EAAB1B2C8D9BAC3DE739D470401A759D975E5627912765495C457"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/test-lock.json",
                          "sha256":  "C2076B77E7D24E726ECE74314156F889C64FB2F91C889360636243F30734FD8E"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/test-evidence.md",
                          "sha256":  "221D06EDFB8005E16AFBB53B2E8402EA9C8EDF8C76CF135A97BEAFB788A2B6C8"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/test-fixture-replacement-evidence.en.md",
                          "sha256":  "3777266A2FF3C23C64C14EF291BE9736467246EA35413930EA98E4BC4E140768"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/implementation-evidence.md",
                          "sha256":  "2344142BE721E49BF2D2B31D190FC6DA1E732774E002202EF9A6E72129299EFA"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/test-output.log",
                          "sha256":  "5DDC088F858FFE7DE7A0A6F9704769E832741AFA76E5CC7283107A71C878D8C1"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/review-before.json",
                          "sha256":  "9D5C5EE8C3E52ED45FFB7D9587842EC0C7C84A39039BB73E0459423CA6BEFC22"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/review-after.json",
                          "sha256":  "69FC2DD19B9E4EDD42EBFA5300D6B36694C719D5966681C1DE3F1EDC076EF5A1"
                      },
                      {
                          "path":  "docs/features/retire-legacy-access-login/handoff-converge.md",
                          "sha256":  "EFB77FBFE0FFF492ECE8CB67F8454FA93028837C8031103EE619125FCF6F56EC"
                      }
                  ],
    "test":  {
                 "command":  "dotnet test tests/EYMManagement.Api.SessionLifecycle.Tests/EYMManagement.Api.SessionLifecycle.Tests.csproj --artifacts-path .artifacts",
                 "exitCode":  0,
                 "evidence":  {
                                  "path":  "docs/features/retire-legacy-access-login/test-output.log",
                                  "sha256":  "5DDC088F858FFE7DE7A0A6F9704769E832741AFA76E5CC7283107A71C878D8C1"
                              }
             }
}
```
