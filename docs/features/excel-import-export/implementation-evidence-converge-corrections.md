# Stage 7 implementation evidence for Converge corrections

Hard / mixed, CV-01 through CV-09. The coordinator assigned GPT-6.2 Sol at Low effort after the previous implementation run exhausted its quota before edits. Isolated worktree at HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`. The [focused Checklist](checklist-report-converge-corrections.md) and [Stage 6 QA decision](test-qa-review-converge-corrections.md) record the implementation scope and the approved Excel test baseline.

## Corrections

| Findings | Implementation |
| --- | --- |
| CV-01 and CV-02 | The workspace reserves each artifact under the quota lock before file creation and rolls back a failed creation. Recovery takes each retained charge out of the pending queue under that same lock before attempting a deletion. Successful deletion releases its charge once. Close and delete failures retain inventory for another bounded pass. API and result cleanup release admission in a finally block. |
| CV-03 | The workspace checks ancestry from the filesystem root down before provisioning the private leaf, then checks it again before acquiring the exclusive owner handle. The default derives from the service account's local application data and the application directory. Concurrent hosts within the same process reserve distinct default paths, while the first host of each process competes for the same stable path. The configured root remains available for independent deployments. Inventory enumerates lazily and fails on the first unexpected entry, quota overflow or metadata failure. Adoption happens only after the candidate inventory passes. A failed bind disposes its candidate owner handle and releases its local binding. |
| CV-04 and CV-05 | Nonblank undecodable cells carry an invalid kind into effective mapped-field validation. Key validation runs before matched non-overwrite skips. Styles expose only recognized built-in or declared custom date formats. Custom codes use outer trimming and the approved escaped-separator normalization. Typed dates must match the entire value. |
| CV-06 | Both preflight entry points use the same OPC content-type, relationship, XML depth and physical-row validation before SDK open. The request operation token passes through the handler, workbook reader, ZIP part reads and the XML loop. The XML loop checks cancellation for each node, including relationship elements before their attributes are checked. The same token reaches SDK sheet traversal and planner; cancellation propagates through preflight to lease and admission cleanup. |
| CV-07 | An omitted preview mode uses the template default. An explicitly empty mode goes through token validation and returns an error before a token can be issued. |
| CV-08 | Startup and confirmation each submit one delete capped at 512 receipts after the grace cutoff, ordered by expiry and then nonce hash. The existing database transaction governs confirmation. |
| CV-09 | The application uses the normal Kestrel body limit for existing endpoints. Both workbook upload handlers enforce the accepted-media 5 MiB cap through declared size and capped staging. Workbook transport errors map in that upload path. Ordinary rejected request binding retains its generic problem code. |

## Scope and locks

The reviewed after-state manifest SHA-256 is `B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718`. The 67-path comparison contains 13 authorized source/runbook changes and the eight already-approved Stage 6 test changes. The test inputs match the Stage 6 runner inventory. Comparing the 260-path Stage 6 input inventory with Stage 7 also isolates the Excel lock and workflow records updated before implementation. The implementation did not edit either record. [Reviewed baseline delta](../../../.artifacts/excel-converge-corrections-stage7/reviewed-manifest-delta.sha256) · [Stage 6 to Stage 7 input delta](../../../.artifacts/excel-converge-corrections-stage7/stage6-to-stage7.sha256)

Portable PowerShell 7.6.11 verified the Excel approvals and test lock before and after edits. The reviewed test digest is `54323F3DAAC6DD3F47BBD03C097C7807D858B809C47FB35C40B1442CB4746D77`. The staged JWT approvals pass. Its saved test lock reports the expected shared Acceptance input change and requires its owning QA's successor decision. [Excel approvals](../../../.artifacts/excel-converge-corrections-stage7/excel-import-export-CheckApprovals.log) · [Excel lock](../../../.artifacts/excel-converge-corrections-stage7/excel-import-export-CheckTestLock.log) · [JWT lock](../../../.artifacts/excel-converge-corrections-stage7/jwt-identity-CheckTestLock.log)

The first implementation run exposed two integration issues. Concurrent in-process hosts competed for the same default binding, and ordinary empty-body 413 responses used the generic status fallback instead of the existing binding problem code. The final candidate uses independent in-process default paths and the binding problem code. [Initial focused capture](../../../.artifacts/excel-converge-corrections-stage7/initial-focused-results.log)

## Process-boundary workspace observation

A standalone .NET 10 process probe used the Stage 7 Debug Infrastructure binary, SHA-256 `DC30B26E821BD9193A6F7261F25FD66A774F399D1FABA931269D72DD3FEC812C`, in a disposable application directory with the configured workbook root unset. The first process reported an empty default root and held a 24-byte synthetic stage. An overlapping process returned `storage_busy`. After terminating the first process, a third process reported the identical default path and adopted the retained 24-byte charge. With its injected clock advanced beyond the abandonment window, creating a fresh lease recovered the old stage. Usage was one zero-byte live lease and returned to zero on disposal. The Windows ACL showed protected inheritance and a single full-control access rule for the current account. [Probe source](../../../.artifacts/excel-converge-corrections-stage7/root-probe/Program.cs) · [Original owner](../../../.artifacts/excel-converge-corrections-stage7/root-owner.log) · [Overlap](../../../.artifacts/excel-converge-corrections-stage7/root-overlap.log) · [Restart](../../../.artifacts/excel-converge-corrections-stage7/root-recovery.log) · [ACL](../../../.artifacts/excel-converge-corrections-stage7/root-acl.log)

This measures the production workspace code in separate processes. The published Release process and desktop controls are assigned separately.

## Final verification

SDK 10.0.405 and VSTest ran the focused suite, exact locked suite, pagination suite and EF parity check sequentially. The focused and full runners started with zero other test hosts.

| Check | Exit | Result |
| --- | ---: | --- |
| [Focused Excel corrections](../../../.artifacts/excel-converge-corrections-stage7/focused-results.log) | 0 | 179 passed, 0 failed, 0 skipped |
| [Exact locked API suite](../../../.artifacts/excel-converge-corrections-stage7/full-results.log) | 0 | 682 passed, 0 failed, 0 skipped |
| [Pagination suite](../../../.artifacts/excel-converge-corrections-stage7/pagination-results.log) | 0 | 18 passed, 0 failed, 0 skipped |
| [EF model parity](../../../.artifacts/excel-converge-corrections-stage7/ef-results.log) | 0 | No changes since the last migration |

The exact locked command was `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`. The four focused and full before/after inventories of 260 files and recorded absences all have SHA-256 `E45E2290983783D24356FB67BB716318C65D91BE1FC923C8836A9CD877AA9633`. The same inventory matched the live worktree after pagination and EF completed. The comparison against the reviewed after-state also passed the whitespace check. [Runner](../../../.artifacts/excel-converge-corrections-stage7/verify-final.ps1) · [Exact commands and run contexts](../../../.artifacts/excel-converge-corrections-stage7/full-context.txt) · [Final inventory](../../../.artifacts/excel-converge-corrections-stage7/full-after.sha256) · [Result hashes](../../../.artifacts/excel-converge-corrections-stage7/results.sha256)

The prior green run is retained under the pre-copyedit filenames. Only the runbook wording changed between that run and the final capture. Stage 7 evidence supports handoff to the coordinator for owning JWT QA, the separately assigned published Release check and independent Converge.

