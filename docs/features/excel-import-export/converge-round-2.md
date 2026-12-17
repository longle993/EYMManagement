# Hard Converge report — Excel Import and Export

Status: FAIL

Round 2 · Stage 8 · Hard / mixed · Independent defensive thermo-nuclear review

## Review target and independence

The frozen English handoff matched SHA-256 `828D9875146269780552F9E196E515B4A9EADDFACE15F33013F1A88DE3856EE5`. All 28 listed fingerprints matched. The isolated checkout HEAD was `4a45370bc2c23119a6cf62f9993ad8bc84384794`. The [immediate prior manifest](after-state-remediation.manifest.json) hashed to `B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718` and the [tested round 2 manifest](after-state-converge-round-2.manifest.json) hashed to `58368AAD9498146DAD502118D5549E6EA0E48EA1A7B1D07E2B94E8BF95EAEEEE`. Both protected snapshots and the live after-state matched every scoped hash. Both manifests cover the same 67 distinct paths in the Tasks scope. The review diff contains 21 paths, comprising 13 source and runbook paths and eight test paths.

| Role | Context |
| --- | --- |
| Independent round 2 Converge | `mcp:launch:d03c0e35d3bb0d88ab30f3ae9b438715830a248cf789b62caa86006815170548` |
| Coordinator | `21bc8cb0-47be-4370-bb5b-117f3110dbb3` |
| Approved-plan and remediation Checklist | `mcp:launch:dc452a8d32ec13c82af51d939e47f513d2fe2cb30fd0cf314e8fa2d4d3a93824` |
| Focused correction Checklist | `mcp:launch:1fbe1346dd4464109330cdf716c9eb6369e24d12858a2b663615a03528c525f7` |
| Production fixing | `1404012f-d391-4835-9f40-446b27578027` |
| Test author | `6935bb0f-82e7-47f5-a15a-f3bd6baee776` |
| Published Release verifier | `c7765e0d-9f6f-4bcc-97d4-e8044f8e61ed` |

## Round 1 finding dispositions

| ID | Round 2 disposition and evidence |
| --- | --- |
| CV-01 | **Verified fixed.** The artifact count and active reservation advance under the quota lock before creation. A creation failure rolls back the reservation. A recovery pass dequeues each retained charge under the same lock and accounting drops only when the tracked entry is removed. The locked tests check an overlapping reservation and a retained charge claimed by overlapping recovery passes. `WorkbookWorkspace.cs:207–243,290–327`. |
| CV-02 | **Verified fixed.** Expected close and delete failures retain the stage charge for retry. Import and export release admission in finally blocks. The locked tests verify a committed confirmation and a completed attachment survive an access-denied delete, followed by recovery. Published evidence separately verifies real held-handle recovery. `WorkbookWorkspace.cs:246–287,693–703`, `ImportEndpoints.cs:120–133`, `ExportEndpoints.cs:60–73,128–143`. |
| CV-03 | **Open, High, correctness and availability.** Linked ancestry rejection, private provisioning, bounded inventory, exclusive ownership and default-root restart behavior have supporting evidence. The failed-bind rollback is still incomplete. `WorkbookWorkspace.cs:22–25,422–446` validates path metadata and totals using a list, then writes directly into two live dictionaries with case-insensitive keys. On a case-sensitive filesystem a valid inventory may contain distinct paths that compare equal in those dictionaries. The second insertion throws after an earlier entry has changed live state. The catch and finally at lines 390–406 release the handle and the local binding. They leave the earlier dictionary entries behind. A subsequent bind can still fail after the filesystem inventory is corrected because it encounters the stale entry. The existing test at `ChildExcelTransportTests.cs:1154` rejects excessive inventory before dictionary insertion and therefore proves the earlier failure boundary. **Return to Stage 7 with Stage 6 coverage for atomic inventory adoption and a same-process retry after a failed bind.** TC-03, TC-09. Source inspection and captured controls supplied the evidence. |
| CV-04 | **Verified fixed for the carried behavior.** An undecodable nonblank value carries an invalid kind through key or effective mapped validation. Confirmation controls verify the issue coordinate, unchanged rows and versions, and zero receipts. Matched non-overwrite rows still skip proposed non-key values. `ChildImportWorkbookReader.cs:111–136`, `ChildImportPlanner.cs:245`, `ChildImportConfirmationTests.cs`. |
| CV-05 | **Verified fixed.** Numeric date classification uses the approved built-in list or a declared custom format with outer trimming and escaped-separator normalization. Typed dates match the complete value. Locked workbook tests cover accepted custom formatting and rejected unknown styles and trailing characters. `ChildImportWorkbookReader.cs:147–181`, `ChildImportPlanner.cs:315–330`. |
| CV-06 | **Verified fixed for the carried controls.** Both preflight entry points share the content-type, relationship/XML and row-record processing before SDK open. Cancellation checks run through part reads and XML traversal. The locked controls check incorrect content types directly in preflight and exercise independent depth and empty row-record limits. `ChildImportPackagePreflight.cs:16–64,90–173`, `ChildImportWorkbookTests.cs:224–288`. |
| CV-07 | **Verified fixed.** Only an omitted mode selects the template default. HTTP and preview tests cover explicit empty input and the absence of confirmation data in the error response. `ChildImportPreview.cs:74–84`. |
| CV-08 | **Verified fixed.** Each approved maintenance trigger uses one expiry-ordered delete capped at 512. The cutoff retains the five-minute grace. Locked LocalDB tests verify oldest-first retention and progress across startup and confirmation passes. `ChildImportStore.cs:67–69`, `ChildImportConcurrencyTests.cs`. |
| CV-09 | **Open, Medium, regression.** The global Kestrel cap is removed and workbook-specific mapping is local to the upload path. However, `CatalogProblemHandler.cs:40–53` now maps all empty 413 responses passing through status-code pages to `/problems/binding_failed`. The Git base and the operative shared JWT predecessor both mapped that empty-response path to `/problems/http_error`. Their exception path already mapped a thrown `BadHttpRequestException` of that status to `/problems/binding_failed`. Program registers the empty-response handler globally at `Program.cs:122`. The replacement Kestrel test at `ChildExcelTransportTests.cs:1221–1250` encodes the new fallback and cannot establish predecessor compatibility. **Return to Stage 7 with the affected Stage 6 expectation reviewed by QA.** TC-03 and the existing HTTP contract. |

Blocking IDs are CV-03 and CV-09. The two residual defects fall within the prior finding IDs.

## Criterion reconciliation

| Criterion | Round 2 disposition |
| --- | --- |
| AC-01 | Supported. Round 1 template inventories and both live round 2 desktop layouts. |
| AC-02 | Supported. Carry forward the direction-specific fixed catalogs, routes and lookup controls. |
| AC-03 | Supported. Carry forward the route permission matrix and grant/revoke. Release again records denied ungranted Administrator access and successful granted operations. |
| AC-04 | Supported. Both released blank layouts opened, saved and reopened in desktop Excel. Preview and confirm used each saved workbook's identical bytes. |
| AC-05 | Supported for documented package/layout rejections, route size controls and parser bounds. TC-03 storage and generic HTTP conformance remains open. |
| AC-06 | Supported. Current omitted, empty and other mode controls and both reporting levels. |
| AC-07 | Supported. Valid blank-key creates and blank-row omission retain their round 1 interpretation. The current undecodable-key control rejects the proposed write. |
| AC-08 | Supported. Duplicate and unknown key controls carry forward. Invalid nonblank keys have current physical-cell evidence. |
| AC-09 | Supported. Matched non-overwrite skips the proposed non-key changes. The confirmation controls preserve the matched row while applying valid siblings. |
| AC-10 | Supported. Effective overwrite preserves, clears and rejects invalid nonblank values through the shared planner and confirmation controls. |
| AC-11 | Supported. Typed date, style, domain validation and malformed effective input cases have current controls. |
| AC-12 | Supported. Current invalid cell/package cases and carried fixed-text ordered reporting. |
| AC-13 | Supported. Both published previews left SQL child and receipt state unchanged. |
| AC-14 | Supported. Carry forward protected binding, version and exact-byte gates. Reconfirmed the same saved bytes entered each released preview and confirm. |
| AC-15 | Supported on the reviewed atomicity and retry controls. Bounded pruning and access-denied cleanup have current test evidence. |
| AC-16 | Supported on workbook content and streaming performance. TC-09 storage recovery remains open. |
| TC-01 | Supported. Carry forward route groups and embedded resources. The published inventory lists the six expected resources. |
| TC-02 | Supported. Carry forward precise permission and live-confirmation checks with current released grant and denial evidence. |
| TC-03 | Partial. Preflight, layouts, media and workbook caps have current evidence. Failed-bind recovery and the ordinary empty 413 contract remain blocked by CV-03 and CV-09. |
| TC-04 | Supported. Default and explicit-empty behavior verified on the delta. |
| TC-05 | Supported. Shared key planning and SQL confirmation controls. |
| TC-06 | Supported. Shared merge behavior, effective field validation and the approved date rules. |
| TC-07 | Supported. Read-only planning, complete counts and safe issue coordinates. |
| TC-08 | Supported. Carry forward protected binding, atomic replay and receipt/migration evidence, with current pruning and cleanup controls. |
| TC-09 | Partial. The published ordered stream, memory budget, private staging and held-file recovery have current evidence. Failed-bind recovery remains blocked by CV-03. |

## Verification and provenance

- Portable PowerShell 7.6.11 returned exit 0 for staged Excel and JWT `CheckApprovals` and `CheckTestLock`. `CheckMode` reported Hard and Converge. The English business and technical/Plan approval digests were `47F85E74582A5A4669E1593806F96BA41014002E15086A38DEA711FDEC8A9705` and `90A400ECE48F3D6902AE405F84F222BDA547A09BDAB21AA0BD6ECF12620E3F8B`. The staged Excel lock digest `54323F3DAAC6DD3F47BBD03C097C7807D858B809C47FB35C40B1442CB4746D77` and staged JWT lock digest `01A71A8262093FC48731C45ED5DB04A19669BC73E591C012E7DC1578E358CC0F` match their independent QA decisions. Shared JWT `CheckTestLock` independently returned exit 0. Its lock file hash is `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9`. [Canonical Checklist](checklist-report.md) · [Correction Checklist](checklist-report-converge-corrections.md) · [Excel QA](test-qa-review-converge-corrections.md) · [JWT QA](../jwt-identity/test-qa-review-excel-converge-successor.md)
- Independently checked Stage 7's runner context, exit capture and results. SDK 10.0.405, VSTest, exact command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`, exit **0**, **682 passed, 0 failed, 0 skipped**. The captured result and its durable copy both hash to `92FAC38A859371F3CE3F4593817D4DEA653D0A451A5BAD97A497C164D9DB5860`. Both before and after 260-entry inventories hash to `E45E2290983783D24356FB67BB716318C65D91BE1FC923C8836A9CD877AA9633`. Rehashing that inventory against the present checkout found two workflow record updates, the staged JWT successor lock and the Excel workflow phase record. The other 258 entries match, and all 67 scoped files match their tested manifest. The focused run had 179 passes. The separate pagination run exited 0 with 18 passes and the EF model parity command exited 0 with no pending model changes. This was an independent examination of the captured runs, without launching a second suite. [Canonical implementation evidence](implementation-evidence.md) · [Correction implementation evidence](implementation-evidence-converge-corrections.md) · [Exact output](implementation-test-output-converge-corrections.log) · [Runner context](../../../.artifacts/excel-converge-corrections-stage7/full-context.txt)
- Inspected the published correction report and private evidence. Publish and advisories exited 0. Rehashed all five Release application binaries against the frozen before/after binary list, all four desktop workbook files in each recorded probe, and the measured export against its recorded digest. The corrected controls verify default-root overlap returns `503 storage_busy`, a configured independent root succeeds, and fresh, aged and held stages are retained or reclaimed at the expected points. Both Excel layouts recorded HTTP 200 for download, preview and confirmation, with unchanged preview SQL state and field persistence checked independently. The roster export recorded 100,001 ordered rows with zero mismatches, 38,064,128 bytes added working set below the 134,217,728-byte limit, 375 samples, and zero stages remaining. The separate migration recheck verified the same SQL sentinel across the old-to-new-to-old host sequence. Published log-control and owned-resource cleanup records passed. [Published Release verification](release-verification-converge-corrections.md)

The coordinator should preserve this verdict and archive the exact round 2 report before another review. No PASS closure block is present.

## Verified handoff inputs


| Input | SHA-256 |
| --- | --- |
| docs/features/excel-import-export/spec.business.en.md | 641173BD507F553CBAED396FB7E52BF4448633253B21B5A95C90F96B001A94CA |
| docs/features/excel-import-export/spec.technical.en.md | 31C3AE62FC1E52DE6E36C57F08AD0B6644046FD484202B970507DE3AD4AE428F |
| docs/features/excel-import-export/plan.en.md | C7B5BB627E57C555840F5E4FA15788A18733450F10903A7A0B4F9142625A8709 |
| docs/features/excel-import-export/approval-business.json | D5AC8D7DBCD12DA6B22F1665253BDEABDD69472713BE3376FCD9F8CB1643BD20 |
| docs/features/excel-import-export/approval-plan.json | 4D3017686D74D96888700C9370F887578396969033B7A2D336B5BAC291D51505 |
| docs/features/excel-import-export/analysis.md | 6475AD2987D919EC6E018A604A53B4C9EC239A2CAD0E9C4AE0D0CD242F0EC5FE |
| docs/features/excel-import-export/tasks.md | 56F5D14B0739AA7C970E346B2D40152D37F94B73C97D5FAE614CD23D1E09AAAD |
| docs/features/excel-import-export/handoff-checklist.md | D12CAC082D6B63B45AA74E0E0F691A447A592AB92316E077CE21A6D597402F58 |
| docs/features/excel-import-export/checklist-report.md | 553A3A338CDB270563C9C5CD384B96F3611FD2674304796F28AF750828DF71AC |
| docs/features/excel-import-export/converge-correction-tasks.md | A26056F9BEAB166034B9A6082F9CFE191F78B05BCDE41940D5A4D6531830C0A4 |
| docs/features/excel-import-export/checklist-report-converge-corrections.md | F4421FAC8EBF465FB6C14416C80A2837EA620632EC9F1229463E5F1DC7C675A7 |
| docs/features/excel-import-export/converge-round-1.md | ECC454D982F997B3CEB7F1A825ADDBBFEB95B80B14200B5A5C205972911F7B8C |
| docs/features/excel-import-export/handoff-converge-round-1.md | 5802D0C2D37B7ED1C843DFDA21A28A7CC03C1B8F727448A58D8E0684CD9AB638 |
| docs/features/excel-import-export/after-state-remediation.manifest.json | B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718 |
| docs/features/excel-import-export/after-state-converge-round-2.manifest.json | 58368AAD9498146DAD502118D5549E6EA0E48EA1A7B1D07E2B94E8BF95EAEEEE |
| docs/features/excel-import-export/test-lock.json | 257FAA9FA3CB02D4EDB67FDFF2710116D18CBCE394A388827D76A7F9B5B52BE1 |
| docs/features/excel-import-export/test-evidence-converge-corrections.md | 8A412E143CA81FB8A88CFEB295F0685E6239CE4FC91545214FE0F1E6AB54BDE5 |
| docs/features/excel-import-export/test-qa-review-converge-corrections.md | D0714C61AF427A0D1DBEE2CC2FC7B5C73EEBC00A5ED587F182FF11B9068815A5 |
| docs/features/excel-import-export/implementation-evidence.md | 59F08EB2DE37835D6992A88898C3F4F2BF690B694286D55E6A7998C0A482AECE |
| docs/features/excel-import-export/implementation-evidence-converge-corrections.md | DDD3E6E77A45B7538BF990D7BEA42D9FA3E6DCAE6A16FFDDD242CAE3266A2E85 |
| docs/features/excel-import-export/implementation-test-output-converge-corrections.log | 92FAC38A859371F3CE3F4593817D4DEA653D0A451A5BAD97A497C164D9DB5860 |
| docs/features/excel-import-export/release-verification-converge-corrections.md | 5469DF1891DA4F497BCB2557F263A9FEA5FC891676B79733B1E9F701E9CD02E4 |
| docs/features/jwt-identity/test-lock.json | 7588D1E1732C88C93DB91A220808CADFD17CCAF03214687D9A984B52E3717791 |
| docs/features/jwt-identity/test-evidence-excel-converge-successor.md | 26BE3BA3F2B79177339508921FF4BA3BCBBE24EC2699ECD0AF33ADD9A722DC60 |
| docs/features/jwt-identity/test-qa-review-excel-converge-successor.md | 50A8C0061FDE04EE5478162FDFAA142001391AE2453FCB666680B49320B7FE6C |
| workflow.project.json | 4B2B269BEFF249CA724DB8C79840B6D3111B5D253AF0FB10EA9E75510061FE76 |
| workflow/modes/HARD.en.md | BAF0B82F82B6D8242B6CDC07327B922F6B73A0893B60182CCCD05508FC58C9ED |
| workflow/templates/handoff-converge.md | ABA75263B6E106F714005031FFE54AFEFCA590117F61FA0C49AACDDC7ABB1DF8 |
