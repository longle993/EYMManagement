# JWT QA decision for the Excel Converge successor

**APPROVE** the exact JWT Stage 6 successor `PreviewTests` digest `01A71A8262093FC48731C45ED5DB04A19669BC73E591C012E7DC1578E358CC0F`.

Independent owning JWT QA reviewed this Hard / mixed candidate in the isolated Excel checkout at HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`. Portable PowerShell 7.6.11 reproduced the digest with `Verify-Workflow.ps1 -Action PreviewTests -FeatureId jwt-identity -Evidence docs/features/jwt-identity/test-evidence-excel-converge-successor.md`. Staged JWT and Excel `CheckApprovals` and staged Excel `CheckTestLock` exited 0. The independently approved Excel digest is `54323F3DAAC6DD3F47BBD03C097C7807D858B809C47FB35C40B1442CB4746D77`. [Excel QA decision](../excel-import-export/test-qa-review-converge-corrections.md)

| Reviewed input | SHA-256 |
| --- | --- |
| [JWT candidate evidence](test-evidence-excel-converge-successor.md) | `26BE3BA3F2B79177339508921FF4BA3BCBBE24EC2699ECD0AF33ADD9A722DC60` |
| [Focused Checklist](../excel-import-export/checklist-report-converge-corrections.md) | `F4421FAC8EBF465FB6C14416C80A2837EA620632EC9F1229463E5F1DC7C675A7` |
| [Implementation evidence](../excel-import-export/implementation-evidence-converge-corrections.md) | `DDD3E6E77A45B7538BF990D7BEA42D9FA3E6DCAE6A16FFDDD242CAE3266A2E85` |
| [Excel round 2 manifest](../excel-import-export/after-state-converge-round-2.manifest.json) | `58368AAD9498146DAD502118D5549E6EA0E48EA1A7B1D07E2B94E8BF95EAEEEE` |
| [Full test output](../../../.artifacts/excel-converge-corrections-stage7/full-results.log) | `92FAC38A859371F3CE3F4593817D4DEA653D0A451A5BAD97A497C164D9DB5860` |

I independently verified the recorded, unfiltered command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`, SDK 10.0.405, zero other test hosts at start, exit 0, and **682 passed, 0 failed, 0 skipped**. The four full and focused before/after inventories hash to `E45E2290983783D24356FB67BB716318C65D91BE1FC923C8836A9CD877AA9633`. All 260 entries match the live staged bytes or recorded absences. I rehashed the two 67-path Excel snapshots against their manifests and matched the round 2 snapshot to the captured test inventory. [Full run context](../../../.artifacts/excel-converge-corrections-stage7/full-context.txt) · [Exit record](../../../.artifacts/excel-converge-corrections-stage7/full-exit.txt) · [Test inventory](../../../.artifacts/excel-converge-corrections-stage7/full-after.sha256)

The scopes still cover recursive Acceptance, the API test project, and `global.json`. All 31 candidate input hashes match the approved Excel lock and the green run inventory. The only eight changes against the staged JWT predecessor are the Checklist-approved paths below. The other 23 pins retain the predecessor bytes, including the migration and permission assertions. JWT authentication, Identity access, authorization, HTTP contract, token issuer, and the shared API fixture also match the operative shared JWT lock.

- `tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs`
- `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs`
- `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportConcurrencyTests.cs`
- `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportConfirmationTests.cs`
- `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportHttpTests.cs`
- `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportPreviewTests.cs`
- `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportWorkbookFixture.cs`
- `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportWorkbookTests.cs`

The staged predecessor digest `8BD58DED2FD21B9F884263CADDE010939D77B3B20689068B25D1E9B7D67F99E3` matches the prior explicit approval. Its lock SHA-256 is `105310720C17777CD6F38C4DFC9FD5F06369CB3D24C67B34033D16A0F07C8590`, matching the protected Stage 6 inventory and the Stage 7 capture. The earlier staged predecessor archive also matches its recorded SHA-256 `BC27FB20667C0C66A4E25ED9E6A25EE54617E9893C68199C50D0EAC32EA0F883`. [Staged predecessor approval](test-qa-review-excel-remediation-successor.md) · [Earlier staged archive](test-lock-history/2EAAB293B2CC786A03E3749C0BBBA70B86DF32C5B194634AB6AD2F5DD6EEB441.json)

Read-only `CheckApprovals`, `CheckTestLock`, and `CheckClosure` exited 0 in the shared JWT checkout. Its Converge report retains `PASS` with SHA-256 `424E77AAD3970D9D0BE2F3B4AE4D15E6D648F413733D34DBE714017E947F85BB`. The operative shared lock digest is `33A6E89562C63D75220A964025389023C212B77AFF421611B5361E0F6EF74578`. Its file hash `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9` matches both the isolated history copy and the original preservation archive. [Shared lock history copy](test-lock-history/E76A3D6B1F921369B267F44F1BEDEECA72B3A71E83FABDCFF3CDCF042CA80F2A.json)

The coordinator can record this exact JWT successor in the isolated checkout. Shared promotion requires verified final staged locks on identical inputs, corrected Release evidence, an independent Excel Converge PASS, and revalidation of the shared predecessor.
