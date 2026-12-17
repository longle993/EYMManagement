# Stage 6 test evidence for Converge corrections

Hard / mixed. Excel test-author candidate for independent QA review. The correction scope is CV-01 through CV-09. The Checklist PASS and both owning applicability consents authorize candidate preparation in the isolated worktree. Exact replacement approval remains pending for each owning QA. [Checklist](checklist-report-converge-corrections.md) Â· [Correction Tasks](converge-correction-tasks.md) Â· [Archived Converge round 1](converge-round-1.md)

## Baseline and scope

- Worktree `C:/Users/Admin/AppData/Local/EYMManagement/excel-import-export-worktree`, HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`. Before the edits, all 67 paths matched the reviewed manifest in both the checkout and its protected snapshot. The manifest SHA-256 is `B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718`. The Correction Tasks and archived Converge report matched the fingerprints recorded by Checklist. [After-state manifest](after-state-remediation.manifest.json)
- Portable PowerShell 7.6.11 returned exit 0 for staged Excel and JWT `CheckApprovals` and `CheckTestLock`. The read-only shared JWT `CheckApprovals`, `CheckTestLock`, and `CheckClosure` checks also returned 0. The exact baseline run passed before test authoring. After the edits, both staged approvals still passed and both saved lock checks detected the candidate test-input change. [Post-edit gates](../../../.artifacts/excel-converge-corrections-stage6/post-edit-gates.txt)
- The before/after inventory comparison contains only the eight authorized test inputs. The delta lists both SHA-256 fingerprints for every input. The archive and approval preservation inventory covers 222 files in the isolated checkout and prior private evidence. [Eight-path delta](../../../.artifacts/excel-converge-corrections-stage6/candidate-delta.sha256) Â· [Preservation inventory](../../../.artifacts/excel-converge-corrections-stage6/protected-before.sha256)

## Execution

.NET SDK 10.0.405, PowerShell 7.6.11 and the existing VSTest/xUnit runner. Each run started with zero active test hosts. The runs were sequential.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~ChildExcelTransportTests|FullyQualifiedName~ChildExportHttpTests|FullyQualifiedName~ChildImportWorkbookTests|FullyQualifiedName~ChildImportConfirmationTests|FullyQualifiedName~ChildImportHttpTests|FullyQualifiedName~ChildImportPreviewTests|FullyQualifiedName~ChildImportConcurrencyTests'
```

| Run | Exit | Passed | Failed | Skipped | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Exact unfiltered baseline | 0 | 656 | 0 | 0 | 656 |
| Focused candidate | 1 | 156 | 23 | 0 | 179 |
| Exact unfiltered candidate | 1 | 659 | 23 | 0 | 682 |

The baseline input inventory SHA-256 is `23E33295B3C9F67637BFBFF3C4456D856D355E644CAE08331557701EF12AA43C`. The focused and unfiltered candidate before/after inventories share SHA-256 `FA0A627C004AC5B868D2B23BD3AFD75F1EA156F38D502A745920D750DBF133F7`. The full failure list exactly matched the focused failure list. [Runner and context files](../../../.artifacts/excel-converge-corrections-stage6/run.ps1) Â· [Baseline log](../../../.artifacts/excel-converge-corrections-stage6/baseline-results.log) Â· [Focused log](../../../.artifacts/excel-converge-corrections-stage6/focused-results.log) Â· [Unfiltered log](../../../.artifacts/excel-converge-corrections-stage6/full-results.log)

## Findings and controls

| Finding | Executed result on the unchanged implementation |
| --- | --- |
| CV-01 Â· TC-03, TC-09 | Two reds. With one staged creation paused, the reserved count was 0 before file creation, where the test expects 1. During overlapping recovery, both passes selected the retained charge. The exact test then requires one owner and reconciles inventory, live bytes, and freed capacity. Existing live-lease and bounded recovery controls passed. |
| CV-02 Â· TC-03, TC-08, TC-09 and AC-15 | Two reds. Confirmation committed one Child and one receipt and returned both admission slots, then sent 500 after the synthetic access denial. Export returned a valid attachment and held a slot after response completion. The post-fix assertions require retained charges, healthy export, successful confirmation replay and unchanged commit counts. The existing held-file deletion and recovery control passed. |
| CV-03 Â· TC-03, TC-09 | One behavior red and one missing binding. Bind rejected the overflowing two-file inventory with zero charge and left its files intact. After reducing inventory to one file, the retry still returned `storage_busy`. The ancestry test stops at the missing metadata binding described below. The fixture uses ordinary test-owned directories. |
| CV-04 Â· AC-07â€“11 / TC-05, TC-06 | One red. An undecodable nonblank numeric cell in a mapped preserve field yielded HTTP 200 and a preview instead of an error at C4. Invalid key and clear-field cases with an out-of-range shared-string reference passed their coordinate, token and no-write checks. Existing blank-key creation, blank preserve/clear, matched skip with unchanged data and audit, and valid siblings passed. |
| CV-05 Â· AC-11 / TC-06 | Five reds. Two unsupported numeric date declarations were accepted, outer whitespace around an approved custom format was rejected, and typed date-only and midnight values with a trailing newline were accepted. The approved typed forms, built-in serial formats in both epochs, and existing custom date persistence controls passed. |
| CV-06 Â· AC-05 / TC-03 | One behavior red and one missing binding. Preflight accepted an ordinary worksheet with mismatched declared content type. The same fixture already gives a sanitized HTTP 422 with no token or database changes. The valid workbook and already-cancelled validator controls reached their expected outcomes. The genuine Excel-saved calculation-chain control passed. The independent row/depth case stops at the missing small-limit binding below. |
| CV-07 Â· AC-06 / TC-04 | Three reds. Both reporting levels returned 200 for an explicitly empty mode. The combined test had already verified omission uses the published default, both report layouts behave as before, and explicit overwrite changes the proposed counts. |
| CV-08 Â· TC-08 | Two reds. Both startup and confirmation deleted all 1,025 seeded, expired receipts at once. A bounded pass must remove a proper oldest-first prefix, retain the receipt one second inside grace, and make predictable progress on a later confirmation. The fixture uses 1,025 entries to exercise the batch bound and accepts a batch from 1 to 1,024. Existing controlled-clock replay within grace, expiry after waiting and transaction controls passed. |
| CV-09 Â· TC-03 and existing HTTP contract | Four reds. Real Kestrel rejected ordinary Access and Catalog JSON just above 5 MiB. Under the small test host cap, both ordinary routes exposed the workbook-specific problem code instead of the generic binding error. An eligible small workbook passed on each host. Both workbook routes passed fixed-length and chunked cap controls. |

## Remaining proof and test bindings

- CV-03 needs an internal `WorkbookWorkspace.ProbeOptions.ReadAttributes` property of type `Func<string, FileAttributes>?`. The candidate sets it only for the owned ancestry fixture. The metadata lookup reports an unsafe classification for a normal parent, then the test requires a sanitized storage rejection before leaf creation, zero charge, and free admission. The normal provider supplies actual filesystem metadata. Stable default-path selection across independent processes and early termination of directory enumeration at overflow still require source or Release evidence.
- CV-06 needs the internal validator binding `ChildImportPackagePreflight.TryAcceptWithLimits(Stream, int maxXmlDepth, int maxRowRecords, CancellationToken)`. The ordinary entry point should use the same validation with the approved defaults. The candidate uses an ordinary three-row workbook with one empty record. It checks acceptance at the limit and independent rejection with either the row allowance or XML depth lowered. Cancellation after entry into XML and relationship traversal still requires source verification or a controlled observation.
- This Stage 6 candidate is intentionally red. Only owning QA can authorize an exact replacement lock. Staged JWT successor approval requires complete green evidence from the final candidate and owning JWT QA review.
