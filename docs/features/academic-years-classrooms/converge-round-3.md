# Stage 9 Converge report · Round 3

**FAIL · Review limit reached.** Return **CV-06** to **Stage 8 · Implement**. Round 3 is the final Converge round.

**Feature** — Academic years, classrooms, and divisions (`academic-years-classrooms`)  
**Review session** — `01a260fc-40dd-7ab3-8460-15a44ca1015f`

## New blocking finding

**CV-06 · P2 · Correctness · Open · Return to Stage 8**

A writable SQLite URI such as `file:catalog.db?mode=rwc&cache=shared` passes startup. SQLite gives the URI’s `cache=shared` option precedence over the connection string’s `Cache=Private`, and request contexts still use the original URI. A reader holding a table lock can therefore block a writer despite WAL and cause `503 storage_busy` after the five-second timeout. Reject conflicting URI cache options at startup or normalize them before opening request connections. [DependencyInjection.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Infrastructure/DependencyInjection.cs:25)

## Prior findings

| ID | Verified status |
| --- | --- |
| CV-01 | Resolved for the configurations probed |
| CV-02 | Resolved |
| CV-03 | Resolved |
| CV-04 | Resolved |
| CV-05 | Resolved |

The CV-01 reader/writer result carries forward only for the configurations exercised by the probe. The probe did not cover a writable URI with `cache=shared`. CV-06 blocks extending that guarantee to the newly accepted configuration. [Round 2 verification](/D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/converge-round-2.md:38)

## Reviewed Git target and fingerprints

| Item | Verified evidence |
| --- | --- |
| Review preset | **Review a commit** |
| Commit and live `HEAD` | `87e2ee4f69cdc6d3eb3e42512285f65c4643604d` |
| Parent | `935c9fbd2c068ad6463e9b9e6d2127526f61c394` |
| Parent-to-commit diff | `git diff 935c9fbd2c068ad6463e9b9e6d2127526f61c394 87e2ee4f69cdc6d3eb3e42512285f65c4643604d` |
| Saved production diff | `.artifacts/workflow-evidence/converge-round-3.patch` |
| Production diff SHA-256 | `69B63D1A8229185AE5C274CAB7AFF371789844F7CBF73DAA686B0CA8F2DBCEDA` |
| English review inputs | All 32 SHA-256 fingerprints matched the Round 3 handoff manifest |
| Reviewer changes to files or Git history | None |

The selected diff covered exactly these two production paths. The complete input manifest is in the [Round 3 handoff](/D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/handoff-converge.md).

| Reviewed path | Verified SHA-256 |
| --- | --- |
| `src/EYMManagement.Infrastructure/DependencyInjection.cs` | `3557AAC71E20B9030F93D417B5F82E02FDC2E091332EDA2E6787652DA5C9B243` |
| `src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs` | `B717D4E7D09401394B1050E9A605A8765FA3172C669A206A2ED099BC86F07F65` |

## Independent verification

| Exact command | Result |
| --- | --- |
| `pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckTests academic-years-classrooms` | **PASS**, exit `0` |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | **PASS**, exit `0`. 172 passed, 0 failed, 0 skipped. |
| `dotnet run --project .artifacts/workflow-evidence/manual/CatalogVerification.csproj --artifacts-path .artifacts/manual-runtime` | **PASS**, exit `0`. Verified CV-05 and rechecked CV-01–CV-04 for the probed configurations. The shared-cache URI case was outside probe coverage. |

## Criterion coverage

| Criteria or contract | Round 3 disposition |
| --- | --- |
| **AC-01–AC-33 and TC-01–TC-08** | Carry forward the production and locked-test mappings from Round 1, subject to the TC-08 limitation below. The full locked-suite rerun confirms the exercised acceptance behavior. [Round 1 criterion evidence](/D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/converge-round-1.md:31) |
| **AC-12 · TC-04** | Carry forward the classroom read, filtering, and repeated-filter verification. [Round 2 criterion evidence](/D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/converge-round-2.md:51) |
| **TC-08 · AC-01, AC-07, AC-15, AC-26, AC-30** | Carry forward the verified startup, migration, constraints, durable audit, and write-race evidence for the exercised configurations. The Round 3 probe verifies the writable file URI startup correction. **FAIL** for the reader/writer guarantee when an accepted URI specifies `cache=shared`. [Round 2 persistence evidence](/D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/converge-round-2.md:58) |
| **Cross-cutting HTTP and OpenAPI contract** | Carry forward the locked HTTP contract evidence and verified `503` ProblemDetails metadata for all six catalog GET operations. [Round 2 HTTP evidence](/D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/converge-round-2.md:59) |