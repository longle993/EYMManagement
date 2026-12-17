# Focused Checklist for Converge round 2 corrections

Status: PASS

Hard / mixed · Stage 5 · Excel Import and Export

The two correction tasks are ready for Stage 6 candidate preparation in the isolated checkout. Excel QA and JWT QA each consent to that preparation. Both replacement lock approvals are pending. Converge round 2 remains FAIL with CV-03 and CV-09 open.

## Independent review and baseline

[Independent QA project chat](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:7e0f98742dda1ccd355dfe358f02584989b6c6fc37996dbcfba4c4e0ff5745a5) · [Configurable Excel Import and Export](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/21bc8cb0-47be-4370-bb5b-117f3110dbb3)

This fresh QA context received the focused handoff and performed neither test authoring nor production fixes. The archived round 2 report records the separate author, implementer, and Converge contexts.

| Frozen input | SHA-256 |
| --- | --- |
| [Correction Tasks](converge-round-2-correction-tasks.md) | D25FE98AF4523AEAE4AF7BF34F28D86A9FCDDD014BCCED32C85AD7B08CC98855 |
| [Archived Converge round 2](converge-round-2.md) | 10C2FB7C88712F40C69D0CC794738AC579562ADBC424AA2D3E739344D59BF6BF |
| [Immediate reviewed after-state](after-state-converge-round-2.manifest.json) | 58368AAD9498146DAD502118D5549E6EA0E48EA1A7B1D07E2B94E8BF95EAEEEE |
| [Approved English business spec](spec.business.en.md) | 641173BD507F553CBAED396FB7E52BF4448633253B21B5A95C90F96B001A94CA |
| [Approved English technical spec](spec.technical.en.md) | 31C3AE62FC1E52DE6E36C57F08AD0B6644046FD484202B970507DE3AD4AE428F |
| [Approved English Plan](plan.en.md) | C7B5BB627E57C555840F5E4FA15788A18733450F10903A7A0B4F9142625A8709 |
| [Business approval](approval-business.json) | D5AC8D7DBCD12DA6B22F1665253BDEABDD69472713BE3376FCD9F8CB1643BD20 |
| [Plan approval](approval-plan.json) | 4D3017686D74D96888700C9370F887578396969033B7A2D336B5BAC291D51505 |
| [Analysis](analysis.md) | 6475AD2987D919EC6E018A604A53B4C9EC239A2CAD0E9C4AE0D0CD242F0EC5FE |
| [Canonical Tasks](tasks.md) | 56F5D14B0739AA7C970E346B2D40152D37F94B73C97D5FAE614CD23D1E09AAAD |
| [Archived Converge round 1](converge-round-1.md) | ECC454D982F997B3CEB7F1A825ADDBBF95B80B14200B5A5C205972911F7B8C |
| [Captured published Release evidence](release-verification-converge-corrections.md) | 5469DF1891DA4F497BCB2557F263A9FEA5FC891676B79733B1E9F701E9CD02E4 |

Both checkouts resolve to Git HEAD 4a45370bc2c23119a6cf62f9993ad8bc84384794. The round 2 manifest and canonical Tasks contain the same 67 unique paths. All 67 staged files and their protected copies matched the round 2 manifest. All 67 shared checkout paths matched the original manifest's hashes or recorded absences. The staged checkout has no current Graphify graph, so this review verified the correction paths directly in source and the shared HTTP predecessor directly in its source.

The captured round 2 full-suite result reports exit 0, 682 passed, zero failed, and zero skipped. The full before/after inventories both hash to E45E2290983783D24356FB67BB716318C65D91BE1FC923C8836A9CD877AA9633. The archived and durable result logs both hash to 92FAC38A859371F3CE3F4593817D4DEA653D0A451A5BAD97A497C164D9DB5860. This gate used archived test evidence and fresh workflow verifiers. [Full result](implementation-test-output-converge-corrections.log)

## Focused criterion review

The Stage 6 edit is limited to [ChildExcelTransportTests.cs](../../../tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs). Stage 7 may edit [WorkbookWorkspace.cs](../../../src/EYMManagement.Infrastructure/Catalog/Children/Workbook/WorkbookWorkspace.cs) and [CatalogProblemHandler.cs](../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs) for their respective findings. All three paths are in the approved Tasks scope.

| Finding and coverage | Verification intent | Checklist |
| --- | --- | --- |
| CV-03 · TC-03 and TC-09 · AC-05 and AC-16 context · E04, E08 and R03 | The current overflow test verifies initial validation and retry. The added coverage must exercise failed candidate adoption, observe zero live inventory and charges, and independently verify that the candidate handle was released. Use controlled, test-local failure and ordinary synthetic files. On the same host and workspace instance, correct the inventory and observe successful admission and exact accounting. Preserve the existing overflow, ancestry, ownership and recovery controls. Capture a failure attributable to incomplete adoption rollback with the production baseline frozen. | PASS |
| CV-09 · TC-03 and the existing Access and Catalog HTTP contract · E08 and R03 | Shared predecessor source maps an ordinary empty 413 through status-code pages to HTTP 413 with /problems/http_error. A thrown BadHttpRequestException with status 413 takes the exception path to /problems/binding_failed. The staged fallback and its small-host Kestrel assertion currently use binding_failed for empty 413. Verify these paths separately, preserve the ordinary Access and Catalog controls and the eligible in-limit workbook, and retain the workbook_too_large response for preview and confirm with both fixed-length and chunked over-limit bodies. Capture targeted red for the corrected empty-response expectation and record already-green controls separately. | PASS |

CV-01, CV-02 and CV-04 through CV-08 carry forward as verified fixed in round 2. The remaining approved criteria and Release evidence retain their archived dispositions. [Converge round 2](converge-round-2.md)

## Exact lock verification and owning QA decisions

Portable PowerShell ran the read-only verifier as “pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action <action> -FeatureId <id>” in each applicable checkout. CheckApprovals and CheckTestLock each exited 0 for staged Excel, staged JWT, and shared JWT. CheckMode exited 0 for staged Excel and reported Hard, Checklist.

| Operative lock | Lock file SHA-256 | Approved candidate digest | Inputs |
| --- | --- | --- | ---: |
| [Staged Excel](test-lock.json) | 257FAA9FA3CB02D4EDB67FDFF2710116D18CBCE394A388827D76A7F9B5B52BE1 | 54323F3DAAC6DD3F47BBD03C097C7807D858B809C47FB35C40B1442CB4746D77 | 31 |
| [Staged JWT](../jwt-identity/test-lock.json) | 7588D1E1732C88C93DB91A220808CADFD17CCAF03214687D9A984B52E3717791 | 01A71A8262093FC48731C45ED5DB04A19669BC73E591C012E7DC1578E358CC0F | 31 |
| Shared JWT predecessor and its [isolated history copy](../jwt-identity/test-lock-history/E76A3D6B1F921369B267F44F1BEDEECA72B3A71E83FABDCFF3CDCF042CA80F2A.json) | 3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9 | 33A6E89562C63D75220A964025389023C212B77AFF421611B5361E0F6EF74578 | 17 |

Both staged locks pin ChildExcelTransportTests.cs at SHA-256 6A0BF8E2160F69A9F9DEE110619E0C9E2EFA33139F6B6A298B2447D0786C0D3A. Both approved QA decisions match the current digests and round 2 report. All three lock records use “dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts”. [Excel QA decision](test-qa-review-converge-corrections.md) · [JWT QA decision](../jwt-identity/test-qa-review-excel-converge-successor.md)

- **Owning Excel QA — CONSENT to isolated candidate preparation.** The one protected test file is applicable to both open findings. Keep the current lock and runner while preparing the exact candidate. Return to independent Excel QA with a fresh candidate digest, expected targeted red on the frozen round 2 production source, preserved controls, exact commands, exits, tested hashes, and a replacement reason. Excel QA replacement approval is required before Stage 7.
- **Owning JWT QA — CONSENT to isolated successor preparation.** The same test file is an input of the staged JWT lock, and CV-09 restores shared Access and Catalog behavior. Keep the staged lock and shared predecessor during preparation. Preserve all JWT assertions and runner scope. After implementation, return to owning JWT QA with the exact successor digest, the full locked suite green on the final staged inputs, matching before/after inventories, and a replacement reason. JWT QA successor approval is required before further promotion.

## Return path

No Stage 5 blockers. Preserve both staged lock records, the shared JWT predecessor, the approved Plan, and the archived Converge and published Release evidence. Record targeted red and obtain the exact Excel QA replacement approval before implementation. After green, obtain the exact JWT successor approval, verify the affected behavior at real published Release against the final bytes, and submit only the correction delta to a fresh Converge round 3.
