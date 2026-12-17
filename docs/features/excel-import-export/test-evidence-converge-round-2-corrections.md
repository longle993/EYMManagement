# Stage 6 test candidate for Converge round 2 corrections

Hard mode, mixed profile. Codex test author. Independent Excel QA replacement decision pending. Owning JWT QA consented to isolated candidate preparation and requires the full green successor after Stage 7.

## Verified starting point

- Isolated worktree at HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`. All 67 canonical Tasks paths matched the staged round 2 manifest in both the live worktree and the protected copy before editing. Manifest SHA-256 `58368AAD9498146DAD502118D5549E6EA0E48EA1A7B1D07E2B94E8BF95EAEEEE`. [Round 2 manifest](after-state-converge-round-2.manifest.json)
- Correction Tasks, archived Converge round 2, approved English specs and Plan matched the fingerprints in independent Checklist PASS. Both owning QA consents cover candidate preparation. [Correction Tasks](converge-round-2-correction-tasks.md) · [Checklist PASS and owning preconditions](checklist-report-converge-round-2-corrections.md) · [Converge round 2](converge-round-2.md)
- Portable PowerShell 7.6.11 ran the read-only `CheckApprovals` and `CheckTestLock` for each staged feature before editing. All four commands exited 0. `CheckMode` reported `hard`, `test`. The staged Excel lock SHA-256 is `257FAA9FA3CB02D4EDB67FDFF2710116D18CBCE394A388827D76A7F9B5B52BE1`. Staged JWT is `7588D1E1732C88C93DB91A220808CADFD17CCAF03214687D9A984B52E3717791`. The shared JWT predecessor is `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9`. [Excel lock](test-lock.json) · [Staged JWT lock](../jwt-identity/test-lock.json)
- Both staged locks pinned the prior test SHA-256 `6A0BF8E2160F69A9F9DEE110619E0C9E2EFA33139F6B6A298B2447D0786C0D3A`. Its exact bytes and the run artifacts are in the ignored Stage 6 artifact directory within the isolated worktree. [Prior file bytes](../../../.artifacts/excel-converge-round-2-stage6/ChildExcelTransportTests.prior.cs)

## Replacement reason and observed results

The candidate changes one locked test file to cover a failure during inventory adoption and to restore the shared Access and Catalog empty-response 413 expectation. The shared predecessor source has SHA-256 `0FB65589EFB0936A00ADC52D83986D0AF3B2297804698A73DFDA059FB1ED87ED`. Its status pages use generic `http_error` for empty 413 responses. Its exception handler maps a thrown framework 413 to `binding_failed`. The candidate keeps the existing startup inventory overflow, ancestry, ownership, recovery, and workbook transport tests. [Changed test file](../../../tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs)

| Finding and coverage | Exact test and evidence |
| --- | --- |
| CV-03 · TC-03, TC-09 · E04, E08, R03 | `Failed_inventory_adoption_releases_ownership_and_allows_same_workspace_retry` compiled and failed on the expected `CatalogException` assertion. The frozen baseline admits the ordinary file because it has no adoption checkpoint for the controlled I/O failure. The executable assertions require sanitized `storage_busy`, zero bytes and artifacts, preservation of the file, independent exclusive reopening of the ownership file, and both admission slots available. The same host and workspace then retry with corrected bytes at the same path, restore exactly eight bytes and one artifact, and enforce the one-artifact quota. Reusing the path exercises detection of a residual entry that the usage counters alone could miss. |
| CV-09 · TC-03 · E08, R03 | Both small-host cases of `Ordinary_Kestrel_JSON_uses_existing_body_limit_and_problem_contract` returned 413 with `binding_failed` where the shared predecessor uses `http_error`. The candidate also checks the exact generic problem type and title. Each case first accepted an eligible workbook inside that host's limit. |

The already-green controls include `Thrown_framework_413_uses_the_existing_binding_problem_contract` against the actual middleware with a test-only downstream throw. It verifies 413, the `binding_failed` code and type, and omission of the synthetic exception text. Both ordinary JSON cases above 5 MiB on the default Kestrel host passed. All four existing cases in `Real_Kestrel_enforces_the_5_MiB_limit_for_fixed_and_chunked_requests` passed for preview and confirm. The existing `Failed_inventory_bind_leaves_no_charge_and_can_retry_after_inventory_is_reduced` also passed at its earlier overflow boundary.

## Stage 7 binding for the inventory test

Reuse the existing internal workspace observation callback. After one validated inventory entry has been inserted into the provisional charge and restart collections, invoke the `inventory-adoption-checkpoint` observation with the entry length and null stream and digest. Keep the checkpoint before publishing any provisional state. The test throws an `IOException` only through its host-local probe. Prepare and validate the complete candidate inventory in local collections and publish its dictionaries, counters, and ownership only after all preparation succeeds, under the existing workspace synchronization. Use the existing sanitized binding failure and candidate-handle cleanup path. The fixture uses one ordinary file and the normal filesystem APIs.

The CV-03 red on the frozen baseline establishes that admission currently succeeds without reaching the fault observation. Direct rollback evidence requires the Stage 7 checkpoint to reach the zero-state, released-handle and same-workspace retry assertions. CV-09 already has direct behavior red. Independent Excel QA must decide whether this candidate is sufficient before Stage 7.

## Commands and fingerprints

Ran sequentially from the isolated root using .NET SDK 10.0.405, .NET 10.0, VSTest and xUnit.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~ChildExcelTransportTests'
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

| Run | Exit | Passed | Failed | Skipped | Result log SHA-256 |
| --- | ---: | ---: | ---: | ---: | --- |
| [Targeted](../../../.artifacts/excel-converge-round-2-stage6/targeted-results.log) | 1 | 42 | 3 | 0 | `2371BD2607603F3AF479D76CF801E0B918B6178E93A48EDFD58102E19A50505B` |
| [Exact locked command](../../../.artifacts/excel-converge-round-2-stage6/full-results.log) | 1 | 681 | 3 | 0 | `8A802DD7845490BC505ABDEBEA935220FFC5624778E5D47EE6D278CC9F455027` |

The full run reported the same three failures as the targeted run. All other executed cases passed.

The targeted and full runs used the same 260-entry inventory before and after execution. All four inventory files hash to `FE763D39486AD965B4A22B9575E8E7F448711AE498CC6FDE9469C7D1733CE6AE`. The round 2 run inventory differs from the candidate only in the authorized test, the already-recorded staged JWT successor lock and the coordinator's existing Excel phase state. [Targeted context](../../../.artifacts/excel-converge-round-2-stage6/targeted-context.txt) · [Targeted exit](../../../.artifacts/excel-converge-round-2-stage6/targeted-exit.txt) · [Full context](../../../.artifacts/excel-converge-round-2-stage6/full-context.txt) · [Full exit](../../../.artifacts/excel-converge-round-2-stage6/full-exit.txt) · [Full inventory](../../../.artifacts/excel-converge-round-2-stage6/full-after.sha256)

| Input | SHA-256 |
| --- | --- |
| Candidate `ChildExcelTransportTests.cs` | `698EF7DD8678CF3F40162B5B5ACF10BA9826F966A0D88BD015690A228FC2BE3E` |
| Frozen `WorkbookWorkspace.cs` | `272BFB63A61E5BFCC7C7809DBA2EEC90547735189ACB18794CBBFE0480EA0A04` |
| Frozen `CatalogProblemHandler.cs` | `5B4870AAE29B7980B03471274113813902285E34BA56FF9AEF293B5F8FFC6FB3` |
| `global.json` | `03F3CF557E31930EDED970CB9DB2562C493970255CA800D8C9AA4630F7027BDD` |
| `Directory.Build.props` | `D7B7433B674F8D21EBD6B2ED619701EEC401B34ED081DBF3DE43B2DFFBBCE7ED` |
| `EYMManagement.Api.Tests.csproj` | `6DF2DCC0011B61FF9ECB5A1DD09493991415894F4161E479F23D94ADBFCE885E` |
| Workflow verifier | `49A8DC54DA699C97AEC776ACC55E64FEA3286BB1C10FC2DBDE3BEEA2BAAD3776` |
| [Private run script](../../../.artifacts/excel-converge-round-2-stage6/run.ps1) | `1B9A1A3B423A6D558768F2516FD0752B01FDCA6AAD5A251E3047AA24F0ABA48E` |

The candidate digest is emitted after writing this file by the read-only command below. Use `excel-import-export` for the Excel approval request. The staged JWT preview is informational until the exact final successor has full green evidence.

```powershell
& "$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe" -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action PreviewTests -FeatureId excel-import-export -Evidence docs/features/excel-import-export/test-evidence-converge-round-2-corrections.md
```

The private runner fingerprints also record the exact .NET host and portable PowerShell executable. [Runner binaries](../../../.artifacts/excel-converge-round-2-stage6/runner-binaries.sha256)
