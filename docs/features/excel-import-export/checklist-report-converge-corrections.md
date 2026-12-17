# Focused Checklist for Converge round 1 corrections

**PASS · Hard / mixed · Stage 5**

The correction scope and defensive test intent for CV-01 through CV-09 satisfy the focused Checklist. Excel QA and JWT QA each consent to preparing the Stage 6 candidate in the isolated checkout. Both replacement lock approvals are pending. Converge round 1 remains FAIL with all nine correction IDs open.

## Review context and frozen inputs

Independent QA in a fresh Codex GPT-6.2 Sol Medium context, recorded by the harness as `01a281b0-944e-7402-ae39-30f1c4602c5c`. This context received the frozen handoff and had no authoring or fixing role. The archived Converge report identifies the coordinator, earlier QA, author and reviewer contexts. [Coordinator thread](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/21bc8cb0-47be-4370-bb5b-117f3110dbb3)

| Verified input | SHA-256 |
| --- | --- |
| [Correction Tasks](converge-correction-tasks.md) | `A26056F9BEAB166034B9A6082F9CFE191F78B05BCDE41940D5A4D6531830C0A4` |
| [Archived Converge round 1](converge-round-1.md) | `ECC454D982F997B3CEB7F1A825ADDBBFEB95B80B14200B5A5C205972911F7B8C` |
| [Reviewed after-state manifest](after-state-remediation.manifest.json) | `B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718` |
| [Tasks and canonical workflow scope](tasks.md) | `56F5D14B0739AA7C970E346B2D40152D37F94B73C97D5FAE614CD23D1E09AAAD` |
| [English business specification](spec.business.en.md) | `641173BD507F553CBAED396FB7E52BF4448633253B21B5A95C90F96B001A94CA` |
| [English technical specification](spec.technical.en.md) | `31C3AE62FC1E52DE6E36C57F08AD0B6644046FD484202B970507DE3AD4AE428F` |
| [Approved English Plan](plan.en.md) | `C7B5BB627E57C555840F5E4FA15788A18733450F10903A7A0B4F9142625A8709` |

- Both Git roots resolve to HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`. Candidate work belongs in `C:/Users/Admin/AppData/Local/EYMManagement/excel-import-export-worktree`. The shared root at `D:/LongLe/Code/EYMManagement` was read only and matched all original feature hashes and recorded absences across the 67 paths. “Staged” refers to the isolated worktree. The Git index already had two staged Excel evidence records.
- The Tasks scope and reviewed manifest contain the same 67 unique paths. Each current staged file and its protected copy matched the manifest and the captured full test inventory. The protected after-state archive contains exactly those 67 paths and is the immediate baseline for round 2. The 23 distinct correction paths resolve unambiguously in that scope, including 15 source or runbook paths and eight existing Acceptance test sources or helpers. At Stage 6 only those eight test paths are authorized among the 67. The handoff explicitly adds `ChildImportConcurrencyTests.cs` and `ChildImportPreviewTests.cs` to the earlier remediation test subset. All migration, bundle, deployment, shared runner, shared fixture and existing JWT-specific test inputs are outside the correction subset.
- The 260-entry captured inventory matched current bytes or recorded absence except for five workflow records that changed after the run: the Excel Checklist report and handoff, Excel workflow state, and both staged locks. The four full and focused before/after inventories matched SHA-256 `D0468F4D655B3E19F6F11AA6A067A8872CF8B688E4576B36BA2FF123901D737C`. The recorded full command was `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` using SDK 10.0.405, exit 0 with 656 passed. The focused capture recorded exit 0 with 148 passed. Both had zero failures or skips. The full output matched the release copy at `9242E995FB4F23430F5DC2CF7EF64934A4CE51847AC3393AF159D89F167FAD9E`. These are verified archived runs. This Checklist executed the workflow verifiers and inspected source and evidence read-only. [Full captured evidence](test-evidence-remediation-replacement.md)

## Lock verification and preservation

Portable PowerShell 7.6.11 at `%TEMP%/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe` ran `-NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action <action> -FeatureId <id>` in each applicable checkout. `CheckApprovals` and `CheckTestLock` returned exit 0 for staged Excel, staged JWT and shared JWT. Shared JWT `CheckClosure` also returned exit 0. The staged locks each pin 31 test inputs, including all eight proposed test edit paths. The shared JWT original pins 17 test inputs.

| Lock | File SHA-256 | Reviewed digest |
| --- | --- | --- |
| [Staged Excel](test-lock.json) | `9DF517844E92BF2F4CA90C46B13A34A525B01DE30219A31EE5EAAA0D532B4DA1` | `7450DD1DDCCCC65BB0688F32BE893DCE248972AAD5CAC538DCF6C925826F5185` |
| [Staged JWT](../jwt-identity/test-lock.json) | `105310720C17777CD6F38C4DFC9FD5F06369CB3D24C67B34033D16A0F07C8590` | `8BD58DED2FD21B9F884263CADDE010939D77B3B20689068B25D1E9B7D67F99E3` |
| Operative shared JWT original and its [isolated history copy](../jwt-identity/test-lock-history/E76A3D6B1F921369B267F44F1BEDEECA72B3A71E83FABDCFF3CDCF042CA80F2A.json) | `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9` | `33A6E89562C63D75220A964025389023C212B77AFF421611B5361E0F6EF74578` |
| [Archived staged Excel predecessor](test-lock-history/F0D17B22EF6069122C526243DE46EE61F0440D612C5C2C2DE697D570B3ED9216.json) | `82D1CF323992CFB68F1C1D143C4D2166D149E8F5019D2B3E269BFCE3722BD93B` | `58B7B7B7017D1790CFFBC7F801FEEFAF6DC0F1985DD126B04496FC6989981569` |
| [Archived staged JWT predecessor](../jwt-identity/test-lock-history/2EAAB293B2CC786A03E3749C0BBBA70B86DF32C5B194634AB6AD2F5DD6EEB441.json) | `BC27FB20667C0C66A4E25ED9E6A25EE54617E9893C68199C50D0EAC32EA0F883` | `B8F54AA74DBB4BF704C52AD1767A3FF81DF5CF8793BCE685ADDD895D1D4CBE06` |

- Rehashed all 67 entries of the replacement run’s prior archive against `prior.sha256`, SHA-256 `842B921241DCCDB7F826D10CABAF33F16C7E5B3A62D3D882CB2065E12B26EE25`, and all 30 runner pins against `runner.sha256`, SHA-256 `6592C284B65CBB202D2D62A2DF2E8786660D7A6B5FB4665B96E6744A4ECAA35A`. The preserved prior Excel lock matches its history copy byte-for-byte. [Prior archive inventory](../../../.artifacts/excel-remediation-replacement-candidate/prior.sha256) · [Runner inventory](../../../.artifacts/excel-remediation-replacement-candidate/runner.sha256)
- Rehashed all seven entries of the original shared preservation archive against `original.sha256`, SHA-256 `CC2BCA5506D5303A1466B40BDEDC07F0D179CC8CFD45F71793DA69153F549C9D`, and all 29 prior remediation QA entries against `manifest.sha256`, SHA-256 `6278C44F8F4BBCD518A3379CFD710E8EE9370C8BEB6353269BCC6F07D599EE35`. The shared JWT lock, its isolated history copy and its original archive copy match byte-for-byte. [Shared original archive inventory](../../../.artifacts/excel-stage6-replacement-original/original.sha256) · [Prior remediation QA inventory](../../../.artifacts/excel-remediation-qa-round-2-prior/manifest.sha256)

## Finding-to-test coverage

Stage 6 should use synthetic fixtures, controlled clocks, and test-owned hosts or storage. Record the intended assertion or state transition on the frozen baseline and retain already-passing positive controls. All proof here is defensive and concerns observable behavior.

| ID and criteria | Authorized test sources and meaningful proof |
| --- | --- |
| CV-01 · TC-03, TC-09 | `ChildExcelTransportTests.cs` and `ChildExportHttpTests.cs`. Assert the artifact ceiling across overlapping reservations, exclusive recovery ownership per charge, correct retained accounting and restored capacity after release. Observe inventory and counters as well as outcomes. |
| CV-02 · TC-03, TC-08, TC-09 and AC-15 | The same transport and export suites. Use a controlled cleanup fault and assert the original outcome, released admission, retained charge where applicable, and later recovery. Include committed confirmation and healthy follow-up as observable controls; preserve the existing sharing-violation coverage. |
| CV-03 · TC-03, TC-09 | The same transport and export suites. Verify safe workspace provisioning rejects invalid ancestry before observable effects, a bind failure can be retried, and restart inventory and retained charges stay bounded. Retain coverage for live ownership and stable workspace recovery. |
| CV-04 · AC-07, AC-08, AC-09, AC-10, AC-11 / TC-05, TC-06 | `ChildImportWorkbookTests.cs`, `ChildImportWorkbookFixture.cs`, and `ChildImportConfirmationTests.cs`. Verify cell attribution and blocked writes for invalid nonblank keys or effective fields. Keep blank-key creation, blank preserve/clear, and matched-skip controls with unchanged stored data and audit plus a valid sibling. |
| CV-05 · AC-11 / TC-06 | The same workbook and confirmation sources. Assert accepted DOBs persist the exact calendar date and unsupported formats or invalid typed values report the physical DOB cell without a write. Keep built-in and allowed custom formatting, both epochs, and the approved typed-date controls. |
| CV-06 · AC-05 / TC-03 | The same workbook sources. Verify the approved part profile before SDK consumption, independent row-record and XML depth bounds, cooperative cancellation, and a sanitized rejection without token or state change. Keep a valid workbook and the supported calculation-chain case as controls. |
| CV-07 · AC-06 / TC-04 | `ChildImportHttpTests.cs` and `ChildImportPreviewTests.cs`. Compare an omitted option using the template default with explicitly empty input rejected before issuing confirmation data. Keep explicit allowed options and report-mode controls. |
| CV-08 · TC-08 | `ChildImportConcurrencyTests.cs`. Verify real persistence on each approved maintenance trigger, one bounded ordered deletion batch, the five-minute grace boundary, replay within grace and progress on later passes. Assert which receipts remain and preserve the existing gate-expiry and transaction controls. |
| CV-09 · TC-03 and existing HTTP contract | `ChildExcelTransportTests.cs`. Use real Kestrel to verify Access and ordinary Catalog routes retain established size and generic HTTP error behavior. Both workbook routes must retain their workbook-specific rejection for fixed and chunked bodies above 5 MiB. Include an eligible within-limit control so unrelated rejection cannot satisfy the test. |

## Owning Excel QA applicability decision

**CONSENT to prepare the isolated Excel replacement candidate.** The proposed tests are necessary for the frozen correction scope and all eight allowed test files are pinned by the current Excel lock. Preserve the current approval and exact baseline bytes. Return at Stage 6 with the changed-path inventory, exact candidate digest and runnable, finding-linked red evidence. Identify any controls that already pass, along with their actual results. Excel QA’s separate explicit approval of that exact replacement remains pending. [Current Excel QA approval](test-qa-review-remediation-replacement.md)

## Owning JWT QA applicability decision

**CONSENT to prepare the isolated JWT successor candidate.** All eight permitted Excel test paths are also in the current staged JWT lock, so even an Excel-only test edit changes the staged JWT input digest. Retain the JWT authorization, Identity access, migration history, and permission inventory assertions and the shared runner. Freeze the operative shared JWT lock and its original archive. Return to independent owning JWT QA with the exact successor digest and a complete green run of the configured suite on the final staged inputs, with matching before/after inventories. JWT QA’s separate explicit approval remains pending. Shared promotion remains gated on verified final staged locks, corrected Release evidence, a fresh independent Excel Converge PASS and revalidation of the shared original. [Current JWT QA approval](../jwt-identity/test-qa-review-excel-remediation-successor.md)

A scope or approved-contract change returns to the coordinator. Future Converge receives the measured correction delta from the verified 67-path baseline and the affected Release evidence.
