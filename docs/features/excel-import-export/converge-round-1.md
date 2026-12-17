# Hard Converge report — Excel Import and Export

Status: FAIL

Round 1 · Stage 8 · Hard / mixed · Independent thermo-nuclear defensive review

## Exact review target

- Checkout `C:/Users/Admin/AppData/Local/EYMManagement/excel-import-export-worktree`. Git base and checkout HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`. Compared the protected pre-feature and tested after snapshots because the Git working-tree diff also contains JWT predecessor changes.
- [Before manifest](before-state.manifest.json) SHA-256 `AEBF805A481F9EA45991BDF6F8A44E790996D0C9ECBDE623BD6A15FBF7C23466`. [Reviewed after manifest](after-state-remediation.manifest.json) SHA-256 `B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718`. The 67 distinct paths matched Tasks, with 50 additions, 15 modifications, two identical files and zero deletions. Confirmed every file's hash or recorded absence in both protected stores, and every current scoped file's hash against the after manifest. The 67 after entries also matched the full-run inventory.
- [Historical failed Release after-state](after-state-round-1.manifest.json) SHA-256 `E65D41A8BB68395056322FA346ECB22204CBAD47D0A35AA4BA7DAE795D38DAFA`. Verified its protected store as historical evidence. There are 25 path differences between that state and the reviewed after-state. This is the first Converge verdict.
- Coordinator context `21bc8cb0-47be-4370-bb5b-117f3110dbb3`. Checklist context `mcp:launch:dc452a8d32ec13c82af51d939e47f513d2fe2cb30fd0cf314e8fa2d4d3a93824`. Initial and remediation production author contexts `05dabe99-6dbe-4bf6-a01a-a34cb26550b1` and `2932272b-cba7-416a-9602-e62ebb3ba3d1`. Independent reviewer in this fresh GPT-6.2 Sol Medium context `mcp:launch:3a51ba86d124fcc2e3f6071acdc84640c8e6cbbb19c2d477404f2a3dd21a1163`.

## Blocking findings

### Storage and concurrency

- **CV-01 · High · Workspace quota accounting races.** In `WorkbookWorkspace.cs:208`, the artifact-cap check and the later increment are separated by file creation. Both admitted requests can pass the same check and exceed the cap. At lines 296–338, concurrent recovery passes can select the same pending entry. The second deletion can succeed as a no-op and decrement the global artifact count again, since decrementing does not depend on removing a tracked charge. This can undercount files still present. A per-artifact reservation and exclusive recovery ownership are required to enforce the approved cap. **Return to Stage 7 with Stage 6 concurrency coverage.** TC-03, TC-09.
- **CV-02 · High · A cleanup failure can strand an admission slot and override the operation outcome.** `WorkbookWorkspace.cs:257` catches only `IOException` from close or delete. A filesystem access-denial exception escapes without marking the lease pending. The upload/export handlers and `WorkbookRelease` dispose the operation only after stage disposal completes, with no inner `finally`. The failed disposal therefore leaves a slot held, and the result wrapper marks itself released before cleanup, so response completion cannot recover it. The staged path can affect a successful confirmation response after commit. The published sharing-violation recovery result exercises a different exception path. **Return to Stage 7 with Stage 6 cleanup-failure coverage.** TC-03, TC-08, TC-09.
- **CV-03 · High · Workbook root does not establish the approved private, stable storage boundary.** `WorkbookWorkspace.cs:342–443` checks the final directory for a reparse point, while creation and enumeration already use the configured path and the ancestry is unchecked. The fallback creates a different random root each process start, so subsequent starts cannot recover files that an abruptly terminated process left in that root. Startup inventory also enumerates entire sets before checking the declared artifact cap and can leave an owner handle/partial charges after a failed bind. The release proof exercised configured roots and a direct junction, which does not establish these guarantees. This is a fail-closed storage and privacy boundary finding based on source. No disclosure was observed. **Return to Stage 7 with Stage 6 provisioning and restart coverage.** TC-03, TC-09.

### Workbook and request correctness

- **CV-04 · High · Some malformed nonblank cells are treated as blank.** `ChildImportWorkbookReader.cs:107–134` falls through to Blank when a nonempty value cannot be decoded. The planner treats Blank in the key as permission to create a new Child, and as preserve/clear in writable mapped fields. The reader therefore changes malformed data into a persistence decision instead of supplying an error value. Keep an explicit invalid kind for malformed nonblank cells through effective field validation, including the key, while preserving matched non-overwrite semantics. **Return to Stage 7 with Stage 6 coverage.** AC-07, AC-08, AC-10, AC-11; TC-05, TC-06.
- **CV-05 · High · Date recognition diverges from the approved import contract.** `ChildImportWorkbookReader.cs:144–179` forwards unresolved raw number-format IDs and uses the same integer sentinel that `ChildImportPlanner.cs:328` trusts as an approved custom date format. Normalization also omits the required outer trim. In `ChildImportPlanner.cs:315–325`, the typed-date pattern uses a line-tolerant end anchor, then parses only the date prefix. These paths can accept unsupported values or reject supported formatting and change which DOB is persisted. Use resolved format classification and an absolute full-value match. **Return to Stage 7 with Stage 6 coverage.** AC-11, TC-06.
- **CV-06 · High · Package validation does not enforce all approved bounds and preflight requirements.** `ChildImportPackagePreflight.cs:16–40,75–128` checks ZIP inventory and XML well-formedness but does not validate the OPC content-type declarations against the approved part profile before SDK open. Its XML traversal and relationship pass lack depth enforcement and cancellation checkpoints. `ChildImportWorkbookReader.cs:58–104` caps cells and populated rows but does not count physical row records, leaving the independent row-record bound unenforced. The package-byte cap and successful normal Excel saves do not establish these checks. Strengthen these validations before SDK consumption and throughout workbook traversal. **Return to Stage 7 with Stage 6 defensive boundary coverage.** AC-05, TC-03.
- **CV-07 · Medium · Preview accepts an explicitly empty mode.** `ChildImportPreview.cs:74–84` uses the default for null and empty mode values, while `ImportEndpoints.cs:135–143` distinguishes an omitted query key from a single present value. The HTTP contract allows omission and rejects malformed tokens. This path can issue confirmation data for an invalid preview request. **Return to Stage 7 with Stage 6 option coverage.** AC-06, TC-04.

### Database and existing endpoints

- **CV-08 · Medium · Receipt pruning lacks the required batch bound.** `ChildImportStore.cs:67–70` sends one unbounded delete for the entire expired backlog. `Program.cs:75–80` runs it on startup, and `ChildImportConfirm.cs:49–53` runs it inside the catalog writer transaction. The migration adds the correct expiry index and the predicate preserves the five-minute grace window. The missing batch bound can prolong startup and unrelated writes after accumulated receipts. **Return to Stage 7 with Stage 6 retention coverage.** TC-08.
- **CV-09 · Medium · The workbook transport cap and error code apply outside Excel.** `Program.cs:25` replaces the server-wide request body limit and `CatalogProblemHandler.cs:29,50` maps any HTTP 413 to the workbook-specific code. This changes existing Access and Catalog HTTP behavior outside the approved workbook routes. Restrict the limit and mapping to the two workbook uploads. **Return to Stage 7 with Stage 6 regression coverage.** TC-03 and the existing HTTP contract.

Blocking IDs going forward are CV-01 through CV-09. There were no earlier Converge finding IDs. Preserve the failed Release, historical lock changes and invalid/stopped candidate runs as provenance. The approved replacement capture below is the evidence for the current runner result.

## Criterion reconciliation

“Supported” describes the listed behavior on the reviewed delta and captured evidence. The gate fails on the blocking findings above.

| Criterion | Source and verification | Result |
| --- | --- | --- |
| AC-01 | Import/Export endpoints, embedded direction bundles, both template-list suites and HTTP workbook suites | Supported. Two selectable usable layouts in each direction. |
| AC-02 | Direction-specific template catalogs and route maps; `ChildImportHttpTests`, export template inventory and OpenAPI checks | Supported. Fixed publication and directional lookup. |
| AC-03 | Six exact grant attributes and vocabulary bootstrap; `ChildExcelPermissionTests` deny matrix and grant/revoke | Supported. No automatic Excel grant, including Administrator. |
| AC-04 | Import blank writer/reader and workbook HTTP tests; both published desktop round trips | Supported. Different configured layouts opened, edited, saved, reopened and imported. |
| AC-05 | Transport, package preflight and workbook reader; `ChildExcelTransportTests` and `ChildImportWorkbookTests` | Partial. Media and common layout errors verified. CV-06 blocks package/row limit conformance. |
| AC-06 | Preview option parser and `ChildImportPreviewTests` | Partial. Default, allowed/disallowed modes and reporting levels exercised. CV-07. |
| AC-07 | Planner blank-key handling and confirmation persistence tests | Partial. Valid blank-key create and blank-row omission are covered. CV-04 compromises the distinction from malformed keys. |
| AC-08 | Planner key classification and duplicate/unknown-ID preview tests | Partial. Repeated or unknown validly decoded IDs block as expected. CV-04. |
| AC-09 | Planner skip precedes write validation; confirmation tests preserve existing row/audit and apply the valid sibling | Supported. |
| AC-10 | Planner merge, entity update and `ChildImportConfirmationTests` | Partial. Normal preserve/clear/unmapped behavior covered. CV-04 can misclassify a nonblank mapped value. |
| AC-11 | Effective domain checks and date reader/planner; workbook and preview tests | Partial. Confirmed required, future-date and phone checks on covered paths. CV-04, CV-05. |
| AC-12 | Fixed-text preview issues, null omission, order and physical coordinates; preview/transport tests | Supported for verified error cases. CV-04 and CV-06 leave cases outside those results. |
| AC-13 | Preview handler reads without staging DB mutations; test coverage and both published previews with unchanged SQL rows and receipts | Supported. |
| AC-14 | Purpose-isolated protected binding and exact staged digest before parser; binding and concurrency tests | Supported for covered bindings, including wrong bytes and stale revision. |
| AC-15 | Writer gate, live grant recheck, locked versions and receipt/Child save in one transaction; concurrency, rollback and replay tests | Atomicity supported by captured cases. CV-02 can mask a committed outcome and CV-08 leaves transaction maintenance unbounded. |
| AC-16 | Selected fields and canonical SQL order, streamed writer, literal cell assertions and benchmark | Published layouts and complete ordered export verified. TC-09 storage conformance remains blocked by CV-01–03. |
| TC-01 | API route groups and embedded XSD/XML resources; template/HTTP inventories | Supported. |
| TC-02 | Exact permission metadata, vocabulary setup without Excel grants, six-route matrix, recheck on confirm | Supported. |
| TC-03 | Import API admission and staging, private workspace, parser, real Kestrel controls and published Excel | Blocked by CV-01–03, CV-06 and CV-09. |
| TC-04 | Preview default/allowed options and independent summary/detail settings | Blocked by CV-07. |
| TC-05 | Shared key planner and SQL-backed confirmation tests | Blocked by CV-04. |
| TC-06 | Shared merge, type/date decoding and existing Child validation | Blocked by CV-04 and CV-05. |
| TC-07 | Read-only plan, equal totals and safe error fields | Supported for verified normal and invalid cases. CV-04 and CV-06 reduce which inputs reach the required report. |
| TC-08 | Protected binding, SQL locking and replay, migration/receipt maintenance | Binding and transactional tests supported. Blocked by CV-02 and CV-08. |
| TC-09 | One field-selected ordered SQL stream, private completion before copy, literal/name-only output, quota/failure/cancellation controls and published E09 | Measured streaming and isolation controls supported. Blocked by CV-01–03. |

## Verification and provenance

- Ran portable PowerShell 7.6.11 against `workflow/scripts/Verify-Workflow.ps1`. `CheckApprovals` for Excel verified both English approval records, with reviewed digests `47F85E74582A5A4669E1593806F96BA41014002E15086A38DEA711FDEC8A9705` and `90A400ECE48F3D6902AE405F84F222BDA547A09BDAB21AA0BD6ECF12620E3F8B`. `CheckApprovals` for staged JWT and `CheckTestLock` for each feature also returned exit 0. Staged lock digests Excel `7450DD1DDCCCC65BB0688F32BE893DCE248972AAD5CAC538DCF6C925826F5185`, JWT `8BD58DED2FD21B9F884263CADDE010939D77B3B20689068B25D1E9B7D67F99E3`. The shared checkout still uses its JWT predecessor lock. Revalidate it when promotion is reconsidered.
- Independently inspected the exact captured runner, context, exit record, output and before/after inventories under `.artifacts/excel-remediation-replacement-candidate`. Exact command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`, SDK 10.0.405, exit 0, 656 passed, 0 failed, 0 skipped. Both inventories have SHA-256 `D0468F4D655B3E19F6F11AA6A067A8872CF8B688E4576B36BA2FF123901D737C` and include all 67 manifest paths. Of 260 inventory entries, the current bytes differ for five workflow records updated after the candidate run (the two staged locks, Excel Checklist handoff and report, and Excel workflow state). All other captured inventory entries match current bytes. The runner output and [release copy](implementation-test-output-remediation.log) both hash to `9242E995FB4F23430F5DC2CF7EF64934A4CE51847AC3393AF159D89F167FAD9E`. The captured focused run returned 148 passed, zero failures/skips, with the same inventory digest. This review independently verified the captures without launching a second test run.
- Inspected the [published-host and desktop follow-up](release-verification-remediation-followup.md) and both private results files. The desktop run completed for both layouts with exit 0, normal open/save/reopen, HTTP 200 preview and confirm from the same saved bytes, unchanged SQL state on preview and independently checked field persistence after confirm. Rehashed the four workbooks against the records. Confirmed the published host executable digest, unchanged source aggregate before/after and identical 67-path manifest binding. The real held-file probe retained its file while the handle was held and reclaimed it next request after release. The direct junction, overlapping owner, inventory overflow, bounded serial recovery and restart probes were on configured roots.
- Rehashed the measured published workbook against the benchmark report. The exact published roster result had 100,001 ordered data rows, no SQL-to-workbook mismatches, a 46,272,512-byte working-set increase against the 134,217,728-byte threshold, 343 samples, maximum gap 11.771 ms, and zero leftover stages. The published previous-JWT round trip and migration history checks support upgrade compatibility. The supplemental pagination 18/18, EF model check and dependency advisory results are captured Stage 7 results in [implementation evidence](implementation-evidence-remediation.md) and the [release supplement](release-verification-remediation.md).
- The staged Checklist is PASS. This round supplies no PASS closure block. The coordinator should archive this exact report as `converge-round-1.md` and use the saved reviewed after-state as the baseline for the next focused review after corrective evidence.

## Verified handoff inputs

Handoff SHA-256 `5802D0C2D37B7ED1C843DFDA21A28A7CC03C1B8F727448A58D8E0684CD9AB638`. All 27 named inputs matched their recorded SHA-256.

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
| docs/features/excel-import-export/handoff-checklist-remediation.md | D12CAC082D6B63B45AA74E0E0F691A447A592AB92316E077CE21A6D597402F58 |
| docs/features/excel-import-export/checklist-report-remediation.md | 553A3A338CDB270563C9C5CD384B96F3611FD2674304796F28AF750828DF71AC |
| docs/features/excel-import-export/before-state.manifest.json | AEBF805A481F9EA45991BDF6F8A44E790996D0C9ECBDE623BD6A15FBF7C23466 |
| docs/features/excel-import-export/after-state-round-1.manifest.json | E65D41A8BB68395056322FA346ECB22204CBAD47D0A35AA4BA7DAE795D38DAFA |
| docs/features/excel-import-export/after-state-remediation.manifest.json | B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718 |
| docs/features/excel-import-export/test-lock.json | 9DF517844E92BF2F4CA90C46B13A34A525B01DE30219A31EE5EAAA0D532B4DA1 |
| docs/features/excel-import-export/test-evidence-remediation-replacement.md | E144492318951C9F39FEF5FBD82441A155EE50BE89A3A493C77543AC9782E301 |
| docs/features/excel-import-export/test-qa-review-remediation-replacement.md | 6C4748EB83DAF0CC5A4A93680428D0E43699EBDFF6C19460DED893E0D62057E9 |
| docs/features/excel-import-export/implementation-evidence.md | 59F08EB2DE37835D6992A88898C3F4F2BF690B694286D55E6A7998C0A482AECE |
| docs/features/excel-import-export/implementation-evidence-remediation.md | C2D14A984FB3ADA411F5109239045D718B6FEF814FDD47686A27C0AF961ED9DE |
| docs/features/excel-import-export/implementation-test-output-remediation.log | 9242E995FB4F23430F5DC2CF7EF64934A4CE51847AC3393AF159D89F167FAD9E |
| docs/features/excel-import-export/release-verification-remediation-followup.md | FAB81E8B4BF5296E4FBDE9171DD78DEE1C2D71B9743C762E213A81251014AE10 |
| docs/features/jwt-identity/test-lock.json | 105310720C17777CD6F38C4DFC9FD5F06369CB3D24C67B34033D16A0F07C8590 |
| docs/features/jwt-identity/test-evidence-excel-remediation-successor.md | 5CA9B014B78DCD531F232CDA7AAAB88A7CC6ACF61263AAE7DCB22683AF87593D |
| docs/features/jwt-identity/test-qa-review-excel-remediation-successor.md | 91FDB71FBCEBADD0763CBCE2B6E468DA9E8081ED5CB410B69DC6400D1F9F1F32 |
| workflow.project.json | 4B2B269BEFF249CA724DB8C79840B6D3111B5D253AF0FB10EA9E75510061FE76 |
| workflow/modes/HARD.en.md | BAF0B82F82B6D8242B6CDC07327B922F6B73A0893B60182CCCD05508FC58C9ED |
| workflow/templates/handoff-converge.md | ABA75263B6E106F714005031FFE54AFEFCA590117F61FA0C49AACDDC7ABB1DF8 |
