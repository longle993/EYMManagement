# Excel Import and Export Stage 6 replacement candidate

Hard mode, mixed profile. This fixture repair uses the implemented Excel candidate in the isolated `excel-import-export-worktree` at Git base `4a45370bc2c23119a6cf62f9993ad8bc84384794`. Independent QA review is pending. The approved English specs, plan, acceptance criteria, prior red evidence, and lock records retain their original bytes. `CheckApprovals` and `CheckTestLock` for Excel passed before the fixture edits. [Replacement request](test-replacement-reason.md) · [Prior red evidence](test-evidence.md) · [Implementation evidence](implementation-evidence.md)

## Fixture corrections and coverage

| Requirement | Test and verified behavior |
| --- | --- |
| AC-15 / TC-08, upgrade and generated rowversion | `Upgrade_preserves_legacy_child_and_audit_with_real_generated_version_and_receipt_indexes` failed because LocalDB did not render a direct `rowversion` to `varchar` conversion as 16 hex digits. All four reads now convert to `binary(8)` before rendering style 2. The case still checks legacy data and audit, the non-null 8-byte SQL column and shadow concurrency metadata, version changes after external and API writes, existing JSON create/delete, and receipt schema, indexes, and count. |
| AC-15 / TC-08, unexpected storage fault and rollback | `SQL_error_after_the_first_insert_rolls_back_Child_and_receipt` originally returned 409 because `SqlServerUnitOfWork` maps 51001 to `duplicate_name`. The staged SQL error mappings and throws had no use of 51997. The interceptor now throws that number and the test asserts the exact observed SQL error. The same transaction probe still observes exactly one earlier write before injection. The test verifies a sanitized HTTP 500 `server_error`, zero committed Child rows and receipts, and exactly one Child and receipt after retrying with the same token. |
| AC-03 / TC-02, restart reconciliation | `Seeded_restart_repairs_only_missing_definitions_without_credentials_or_resetting_inactive_rows` failed on a collation conflict in `CONCAT` between `Code` and the other text columns. Both `SystemAction` snapshots now explicitly use `Latin1_General_BIN` for the four text columns. The ordered equality check still includes IDs, status, and audit fields. The checks for repaired definitions, inactive vocabulary, unchanged identity and credential state, and the existing 23 grants still execute. |

## Executed verification

The runner used PowerShell 7.6.11, .NET SDK 10.0.405, xUnit/VSTest, and disposable SQL Server LocalDB. It resolved `C:\Program Files\dotnet\dotnet.exe` on PATH. Each runner context records the exact command, UTC start, SDK, and PATH fingerprint. The matching PATH value is saved in the ignored local artifacts for replay.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

The baseline and focused runs append a `FullyQualifiedName` filter matching exactly the three methods in the coverage table.

| Run | Observed result | Records |
| --- | --- | --- |
| Original fixtures on the staged implementation | Exit 1. Passed: 0, Failed: 3, Skipped: 0. The same three fixture errors reported by implementation reproduced. | [Context](../../../.artifacts/excel-stage6-replacement-baseline-context.txt) · [Results](../../../.artifacts/excel-stage6-replacement-baseline-results.log) · [Exit](../../../.artifacts/excel-stage6-replacement-baseline-exit.txt) |
| Replacement fixtures, focused | Exit 0. Passed: 3, Failed: 0, Skipped: 0. | [Context](../../../.artifacts/excel-stage6-replacement-focused-context.txt) · [Results](../../../.artifacts/excel-stage6-replacement-focused-results.log) · [Exit](../../../.artifacts/excel-stage6-replacement-focused-exit.txt) |
| Replacement fixtures, exact full locked command | Exit 0. Passed: 568, Failed: 0, Skipped: 0. VSTest duration 4 m 30 s. | [Context](../../../.artifacts/excel-stage6-replacement-full-context.txt) · [Results](../../../.artifacts/excel-stage6-replacement-full-results.log) · [Exit](../../../.artifacts/excel-stage6-replacement-full-exit.txt) |

## Input fingerprints

The runner captured 204 input paths or absence records for each before/after pair, including `Directory.Build.props` SHA-256 `D7B7433B674F8D21EBD6B2ED619701EEC401B34ED081DBF3DE43B2DFFBBCE7ED`. Baseline snapshots match each other. All four focused and full replacement snapshots match each other. The original and replacement snapshots differ in exactly the three test files below.

| Fixture | Original SHA-256 | Replacement SHA-256 |
| --- | --- | --- |
| `ChildExcelMigrationTests.cs` | `73BF5440C1DA47377E8B701EEAC1FFC7D07CCFEAF20C9E696998D1018A3DA00B` | `0D1E64BB2F1E380F58378AB1D0D37DF7248601CCA8AA8F813F7D19E6401789F5` |
| `ChildExcelPermissionTests.cs` | `66FB83C4C4E2A7ADCBBF3DF18B3D330BBC7FB2BC600858339AE2B7BC14110BF8` | `B973E296BA8CE8C497B1296AD192D02D5C67B2E3C736D3DAD8D8AA1EACFEA390` |
| `ChildImportConfirmationTests.cs` | `F19C9B92D0B83DB8F17988CFB6F90315C2787410FCB5599C85EEAAC1F7C60D70` | `06A8A56DBDCBDD9CCD4D483E750A923644C561A383451BEF8CB69BA88FD8BCBD` |

- Before editing, the three original fixture files, earlier test evidence, and visible lock records were copied byte for byte into the ignored local archive. Each archived file was checked against its manifest, and the live evidence and lock records were checked against the archived hashes after testing. The prior Excel digest is `078715FF6D11BAA5C8B9F7BD3334B89350A1871AF6DEC1A56C5F9144A2144224`. [Archive manifest](../../../.artifacts/excel-stage6-replacement-original/original.sha256) · [Prior lock](test-lock.json)
- The baseline snapshot SHA-256 is `4CEBE14D502E8A02EF1C9605708071EA44063048F785A7DAA77B6640E2521772`. The tested replacement snapshot SHA-256 is `131741449923FD34684E78A120C6966AE39C060F47DA9B825D62D58D7279F52E`. [Baseline before](../../../.artifacts/excel-stage6-replacement-baseline-before.sha256) · [Baseline after](../../../.artifacts/excel-stage6-replacement-baseline-after.sha256) · [Focused before](../../../.artifacts/excel-stage6-replacement-focused-before.sha256) · [Focused after](../../../.artifacts/excel-stage6-replacement-focused-after.sha256) · [Full before](../../../.artifacts/excel-stage6-replacement-full-before.sha256) · [Full after](../../../.artifacts/excel-stage6-replacement-full-after.sha256) · [Runner](../../../.artifacts/excel-stage6-replacement-run.ps1)

The full suite surfaced no additional implementation failures. Outstanding E09 release checks include the 100,000-row memory and temporary storage proof, desktop Excel open/edit/save of each blank, and the previous JWT binary against the migrated disposable database. [Plan](plan.en.md) · [Tasks](tasks.md)
