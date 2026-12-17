# Excel remediation test replacement evidence

Hard / mixed, Stage 6 candidate. The coordinator returned the feature to Test after the historical Stage 7 run exposed a fault in T01's response-reading fixture. The work took place in the isolated Excel checkout at Git base `4a45370bc2c23119a6cf62f9993ad8bc84384794`. GPT-6.2 Sol Medium authored the candidate for independent QA. [Routing](routing.md) · [Tasks](tasks.md) · [Prior evidence](test-evidence-remediation.md)

## Change and acceptance

The locked `pre-start` case uses real Kestrel and `ResponseHeadersRead`. The JSON assertion consumes the transport stream through `ReadFromJsonAsync`. The subsequent raw string read then throws `InvalidOperationException` with “The stream was already consumed. It cannot be read again.” T01 now calls `LoadIntoBufferAsync()` before the existing assertions, so the JSON, string and byte checks inspect the same received body. The archived source and candidate differ by one inserted line. [T01](../../../tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs#L637)

| Existing coverage | Preserved checks |
| --- | --- |
| `Export_deadline_and_copy_fault_release_without_an_appended_problem` | Pre-start `503 excel_busy`, problem media type, status, code, trace ID, absence of tokens and private values, no attachment, no private stage root and no ZIP prefix. The two started-copy cases still require interruption with zero appended bytes and check the original deadline token. The theory still checks stage and admission cleanup and a successful workbook retry. |
| `Late_export_failure_precedes_attachment_and_releases_stage`, `Export_output_quota_can_fail_on_the_final_ZIP_write`, and `Held_import_counts_toward_export_aggregate_quota_and_capacity_recovers` | These callers keep their existing sanitized status and code checks, attachment and ZIP absence checks, workspace accounting, cleanup and retry assertions. |

## Execution

All accepted runs used portable PowerShell 7.6.11, .NET SDK 10.0.405 and the existing xUnit/VSTest project. The red run exercised the exact locked T01 bytes against the current implementation. The full and focused candidate runs were sequential. Each command, exit code and source snapshot is captured separately. [Runner](../../../.artifacts/excel-remediation-replacement-candidate/run.ps1)

```powershell
# Locked fixture reproduction before the edit
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~Export_deadline_and_copy_fault_release_without_an_appended_problem'
# Exact locked full runner on the candidate
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
# Focused candidate run covering T01 and the other four historical failures
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~ChildExportHttpTests|FullyQualifiedName~Invalid_person_writes_return_safe_problems_and_leave_state_unchanged|FullyQualifiedName~Add_rejects_missing_null_and_nil_body_identifiers_as_field_errors|FullyQualifiedName~InclusiveOverlapIsRejectedWithoutWrites|FullyQualifiedName~Real_Kestrel_enforces_the_5_MiB_limit'
```

| Run | Outcome | Captures |
| --- | --- | --- |
| Locked T01 reproduction | Exit 1. Passed 2, failed 1, skipped 0. The pre-start case reproduced the consumed stream error. | [Command](../../../.artifacts/excel-remediation-replacement-candidate/red-context.txt) · [Output](../../../.artifacts/excel-remediation-replacement-candidate/red-results.log) · [Exit](../../../.artifacts/excel-remediation-replacement-candidate/red-exit.txt) · [Before](../../../.artifacts/excel-remediation-replacement-candidate/red-before.sha256) · [After](../../../.artifacts/excel-remediation-replacement-candidate/red-after.sha256) |
| Exact full candidate | Exit 0. Passed 656, failed 0, skipped 0. VSTest duration 5 m 2 s. | [Command](../../../.artifacts/excel-remediation-replacement-candidate/full-context.txt) · [Output](../../../.artifacts/excel-remediation-replacement-candidate/full-results.log) · [Exit](../../../.artifacts/excel-remediation-replacement-candidate/full-exit.txt) · [Before](../../../.artifacts/excel-remediation-replacement-candidate/full-before.sha256) · [After](../../../.artifacts/excel-remediation-replacement-candidate/full-after.sha256) |
| Focused candidate | Exit 0. Passed 148, failed 0, skipped 0. VSTest duration 1 m 41 s. | [Command](../../../.artifacts/excel-remediation-replacement-candidate/focused-context.txt) · [Output](../../../.artifacts/excel-remediation-replacement-candidate/focused-results.log) · [Exit](../../../.artifacts/excel-remediation-replacement-candidate/focused-exit.txt) · [Before](../../../.artifacts/excel-remediation-replacement-candidate/focused-before.sha256) · [After](../../../.artifacts/excel-remediation-replacement-candidate/focused-after.sha256) |

The first focused attempt reported 148 passes, but T01 reverted to the original bytes before the after-run hash capture. That output is excluded from candidate verification. The subsequent full invocation started on original bytes and was stopped. The accepted candidate runs began after reapplying the byte-verified patch. [Initial focused manifest before](../../../.artifacts/excel-remediation-replacement-candidate/initial-focused-before.sha256) · [Initial focused manifest after](../../../.artifacts/excel-remediation-replacement-candidate/initial-focused-after.sha256)

## Historical failures

The archived Stage 7 full command reported exit 1 with 651 passed, five failed and zero skipped. Besides the reproduced T01 fixture failure, the four cases below failed at setup or initial data preparation. Windows recorded a session transition at 18:10:40 UTC and a Modern Standby exit at 18:14:39 UTC on December 16. The interval was 3 minutes 59 seconds, matching the order of magnitude of all four failed test durations. This supports host interruption as a shared contributor. The original log has no server exception for the Academic Year HTTP 500. [Original full log](../../../.artifacts/excel-remediation-replacement-candidate/prior/.artifacts/excel-remediation-stage7-full.log) · [System events](../../../.artifacts/excel-remediation-replacement-candidate/prior-stage7-system-events.txt)

| Historical case | Failure location and symptom |
| --- | --- |
| `Invalid_person_writes_return_safe_problems_and_leave_state_unchanged`, catechists PUT, dob-null | TestServer had no started application when the fixture created the client. |
| `Add_rejects_missing_null_and_nil_body_identifiers_as_field_errors`, catechist-missing | The same TestServer client-creation failure. |
| `InclusiveOverlapIsRejectedWithoutWrites`, update, right partial | The seed create expected 201 and received 500 before the overlap assertion. |
| `Real_Kestrel_enforces_the_5_MiB_limit_for_fixed_and_chunked_requests`, fixed-length | Login hit a refused connection on localhost:80 before sending the workbook. |

All four cases were covered by the passing focused and full candidate runs together with their existing controls. The runner recorded zero other test hosts at the start of each accepted candidate invocation. Windows recorded one Modern Standby exit at 18:30:35 UTC during the full candidate run. That run completed with all 656 tests passing, and the subsequent focused run completed with all 148 passing. [Candidate power event check](../../../.artifacts/excel-remediation-replacement-candidate/candidate-system-events.txt)

## Source and gate fingerprints

The 260-entry per-run inventories cover production and test source, fixtures, runner settings, protected workflow documents and a pre-existing deleted source path recorded as absent. The original snapshot matches every file and approval document in the saved Excel test lock, including its evidence. The stable comparison from original to candidate changes only T01. The prior archive records SHA-256 for the exact original T01 bytes, the prior run output, evidence, approvals and current and historical lock files. [Archive inventory](../../../.artifacts/excel-remediation-replacement-candidate/prior.sha256) · [Current Excel lock](test-lock.json)

| Input | Original SHA-256 | Candidate SHA-256 |
| --- | --- | --- |
| T01 | `F7F837F90159737B0ED62B3481F490DEFC06011EF676B096D59A45531B37F815` | `6D173540AF24D071FBC136E409E9C4AC8E70ACDDF4611B810529FEFE4B73F778` |
| `Directory.Build.props` | `D7B7433B674F8D21EBD6B2ED619701EEC401B34ED081DBF3DE43B2DFFBBCE7ED` | `D7B7433B674F8D21EBD6B2ED619701EEC401B34ED081DBF3DE43B2DFFBBCE7ED` |
| Run inventory | `F299046D4330DA37E5F5B62F86518FAAA5BF3AF5829C3B01946694681EDA3E55` | `D0468F4D655B3E19F6F11AA6A067A8872CF8B688E4576B36BA2FF123901D737C` |

The saved Excel lock records reviewed digest `58B7B7B7017D1790CFFBC7F801FEEFAF6DC0F1985DD126B04496FC6989981569`. Its current check detects the T01 input change as expected at Test. This report and its fresh preview are submitted for independent QA review. [Lock check](../../../.artifacts/excel-remediation-replacement-candidate/current-lock-check.log) · [Runner evidence manifest](../../../.artifacts/excel-remediation-replacement-candidate/runner.sha256) · [PreviewTests output](../../../.artifacts/excel-remediation-replacement-candidate/preview-tests.txt)

```powershell
& "$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe" -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action PreviewTests -FeatureId excel-import-export -Evidence docs/features/excel-import-export/test-evidence-remediation-replacement.md
```
