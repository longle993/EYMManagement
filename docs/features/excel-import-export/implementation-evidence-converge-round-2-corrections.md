# Stage 7 implementation evidence for Converge round 2 corrections

Hard mixed profile. Isolated Excel checkout at HEAD `4a45370bc2c23119a6cf62f9993ad8bc84384794`.

## Changes

- **CV-03.** `WorkbookWorkspace` builds provisional charge and restart dictionaries with the existing ordinal case-insensitive comparer. The internal `inventory-adoption-checkpoint` runs after the current entry joins both provisional collections. The workspace publishes the dictionaries and usage counters under its existing synchronization after the complete inventory passes validation. The binding path then transfers ownership and marks the workspace bound. Failure discards provisional values, disposes the candidate owner handle, releases the process-local binding and uses the existing sanitized response. [Workspace source](../../../src/EYMManagement.Infrastructure/Catalog/Children/Workbook/WorkbookWorkspace.cs)
- **CV-09.** The empty 413 response takes the shared `http_error` fallback. Thrown framework 413 still uses `binding_failed`, and the workbook cap still uses `workbook_too_large`. [Problem handler](../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs)

## Approved inputs and scope

Portable PowerShell 7.6.11 ran Excel `CheckApprovals` and `CheckTestLock` before and after the edits. Both commands exited 0 on both checks. The saved Excel lock pins QA-reviewed candidate digest `FF80C839F181CDB09FF6A83BAF2291F1F2E4315471E1CC865C4A81B733817B1B`. Staged JWT approvals passed. Its existing lock exited 1 with the expected locked test scope or content change. The staged JWT lock and shared predecessor retain SHA-256 `7588D1E1732C88C93DB91A220808CADFD17CCAF03214687D9A984B52E3717791` and `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9`. A green successor needs owning JWT QA approval. [Excel QA](test-qa-review-converge-round-2-corrections.md) · [Excel approval check](../../../.artifacts/excel-converge-round-2-stage7/after-excel-import-export-CheckApprovals.log) · [Excel lock check](../../../.artifacts/excel-converge-round-2-stage7/after-excel-import-export-CheckTestLock.log) · [JWT lock check](../../../.artifacts/excel-converge-round-2-stage7/after-jwt-identity-CheckTestLock.log)

All 67 protected snapshot files matched the archived round 2 manifest, SHA-256 `58368AAD9498146DAD502118D5549E6EA0E48EA1A7B1D07E2B94E8BF95EAEEEE`. The live feature delta is the two authorized production files and the previously QA-approved Stage 6 test file. Relative to the Stage 6 run inventory, the two coordinator-owned Excel lock and workflow records also advanced before implementation. [Manifest delta](../../../.artifacts/excel-converge-round-2-stage7/reviewed-manifest-delta.sha256) · [Stage 6 to Stage 7 input delta](../../../.artifacts/excel-converge-round-2-stage7/stage6-to-stage7.sha256)

## Local verification

.NET SDK 10.0.405, VSTest and xUnit. The locked command was `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`.

| Check | Exit | Result |
| --- | ---: | --- |
| [Focused Excel tests](../../../.artifacts/excel-converge-round-2-stage7/focused-results.log) | 0 | 181 passed, 0 failed, 0 skipped |
| [Full locked runner](../../../.artifacts/excel-converge-round-2-stage7/full-results.log) | 0 | 684 passed, 0 failed, 0 skipped |
| [Pagination tests](../../../.artifacts/excel-converge-round-2-stage7/pagination-results.log) | 0 | 18 passed, 0 failed, 0 skipped |
| [EF model parity](../../../.artifacts/excel-converge-round-2-stage7/ef-results.log) | 0 | No pending model changes |

The focused run reached the controlled adoption failure and the same-workspace retry assertions. It also passed the ordinary empty Kestrel 413, thrown framework 413 and fixed-length and chunked workbook cap controls. All four focused and full before/after inventories contain the same 260 inputs, including `Directory.Build.props`, and have SHA-256 `E5B8C0CDB556F16865B02EC264D4D0B7F5D5F972A947DEC30EB2038854DB8268`. The live inventory matched again after pagination and EF. [Full run context](../../../.artifacts/excel-converge-round-2-stage7/full-context.txt) · [Tested inventory](../../../.artifacts/excel-converge-round-2-stage7/full-after.sha256) · [Final inventory check](../../../.artifacts/excel-converge-round-2-stage7/final-inventory-check.txt) · [Log fingerprints](../../../.artifacts/excel-converge-round-2-stage7/results.sha256)

Published Release verification remains assigned to GPT-6.2 Sol Medium. The remaining gates are owning JWT QA successor approval, published Release verification and independent Converge.
