# Stage 9 Converge report · Round 2

**Feature** — Academic years, classrooms, and divisions (`academic-years-classrooms`)  
**Status** — **FAIL**  
**Review session** — `01a260f7-4563-7931-b10e-829f182627ac`

The locked suite passed all 172 tests, and the independent probe verified the fixes for CV-01 through CV-04. The selected patch introduces **CV-05**, a startup regression for writable SQLite file URIs. **Return CV-05 to Stage 8 · Implement.**

## Reviewed target

| Item | Verified evidence |
| --- | --- |
| Review preset | **Review a commit** |
| Commit | `935c9fbd2c068ad6463e9b9e6d2127526f61c394` |
| Parent | `2c545d953525e99aa564de47871f21f9005f8dc2` |
| Scope | Eight selected production paths in the commit diff |
| Saved diff | `.artifacts/workflow-evidence/converge-round-2.patch` |
| Selected diff SHA-256 | `A3E7E2515C588527DE3747E29A6B3CC41B9BC15CE4B2E94AB58E3EA127E78767` |
| Input integrity | All 27 Round 2 handoff fingerprints matched |
| Files and Git history | Report returned in chat. No edits to project files or Git history. |

## Independent verification

| Check | Exact command | Result |
| --- | --- | --- |
| Approval and test-lock integrity | `pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckTests academic-years-classrooms` | **PASS**, exit `0` |
| Full QA-locked acceptance suite | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | **PASS**, exit `0`. 172 passed, 0 failed, 0 skipped. |
| Isolated runtime and HTTP probe | `dotnet run --project .artifacts/workflow-evidence/manual/CatalogVerification.csproj --artifacts-path .artifacts/manual-runtime` | **PASS**, exit `0`. Verified CV-01 through CV-04 and the supplemental contention and cancellation checks below. |

## New finding · Correctness

### CV-05 · Preserve writable SQLite file URIs

**Severity** P2 · **Status** Open · **Return stage** Stage 8 · Implement

The new startup guard rejects SQLite data sources beginning with `file:`. An existing deployment configured with `Data Source=file:catalog.db?mode=rwc` therefore fails before migration even though the URI identifies a writable, persistent local SQLite file permitted by the technical contract. Reject nonpersistent and read-only targets while preserving supported writable local file URIs. The completed commit review established this regression from the selected diff. The Round 2 runtime probe covered rejection of nonpersistent configurations. [DependencyInjection.cs:28](D:/LongLe/Code/EYMManagement/src/EYMManagement.Infrastructure/DependencyInjection.cs:28) · [Technical persistence contract](D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/spec.technical.en.md:60)

## Prior findings resolved

All locked test classes named below passed as part of the full suite. The supplemental probe directly verified each correction.

| ID | Status | Locked-suite evidence | Exact probe evidence |
| --- | --- | --- | --- |
| CV-01 | **Resolved** | `PersistenceTests` passed, including competing writes and parent-delete races. | `PRAGMA journal_mode` returned `wal`. With a read transaction still open on a separate connection, `POST /api/catalog/divisions` returned `201 Created` within the 3-second probe deadline. The reader’s `SELECT COUNT(*) FROM Divisions` stayed at `0` within its snapshot. |
| CV-02 | **Resolved** | `PersistenceTests` passed, including migration through the normal startup path on a fresh SQLite file. | Startup threw `InvalidOperationException` containing `writable local SQLite database file` for each of `Data Source=:memory:`, `Data Source=`, and `Data Source=volatile;Mode=Memory`. CV-05 tracks the separate compatibility regression. |
| CV-03 | **Resolved** | `ClassroomTests` and `HttpContractTests` passed, including classroom reads and HTTP binding coverage. | `GET /api/catalog/classrooms` with two `academicYearId` query values made from fragments of one `X`-format GUID returned `400 Bad Request` with ProblemDetails code `binding_failed`. |
| CV-04 | **Resolved** | `HttpContractTests` passed, including Development OpenAPI coverage. | `/openapi/v1.json` returned `200` in Development. All six GET operations, the collection and `/{id}` routes for academic years, classrooms, and divisions, advertised a `503` response with `application/problem+json`. |

The probe also held a competing write transaction and observed `503 storage_busy` after approximately 5.3 seconds, with the catalog still empty. A second request canceled after 300 ms left no persisted write. [Probe source](D:/LongLe/Code/EYMManagement/.artifacts/workflow-evidence/manual/RuntimeChecks.cs:14) · [Recorded Round 2 probe output](D:/LongLe/Code/EYMManagement/.artifacts/workflow-evidence/manual-round2.txt)

## Criterion evidence carried forward

Carry forward the production and locked-test mappings for **AC-01–AC-33 and TC-01–TC-08** from the verified English Round 1 criterion table, SHA-256 `D2994C13D2A775DDB95618FF9803E15DD7BC53454EE5284F5E9FD45BCB5F11B2`. The full locked-suite rerun confirms the exercised acceptance behaviors. The table below records the Round 2 evidence that updates the earlier mappings. [Round 1 criterion evidence](D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/converge-round-1.md:31)

| Affected criteria or contract | Round 2 disposition |
| --- | --- |
| AC-12 · TC-04, classroom reads and filtering | **PASS.** Retain the locked filtered, unfiltered, and detail-read evidence. The repeated-filter probe closes CV-03. |
| TC-08 · AC-01, AC-07, AC-15, AC-26, AC-30, startup and persistence verification | Retain passing evidence for authorization startup checks, ordinary file migration, schema and constraints, durable audit, and write races. The probe closes CV-01 under WAL and CV-02 for the three nonpersistent configurations. **FAIL** for the writable local file startup contract at technical spec line 60 because CV-05 rejects a valid URI configuration. |
| Cross-cutting HTTP and OpenAPI contract for catalog reads | Retain the locked `HttpContractTests` evidence. The six-operation `503` ProblemDetails check closes CV-04. |
| All other AC-01–AC-33 and TC-01–TC-08 evidence | Carry forward the corresponding Round 1 rows and their passing locked-test evidence. |

## Disposition

Stage 8 must restore startup support for writable local SQLite file URIs and verify that nonpersistent and read-only targets are still rejected. If the correction requires a change to a locked test input, Stage 7 QA must approve the replacement lock. Round 3 is the final Converge round and should review the new fix diff and verify CV-05 against the persistence contract.