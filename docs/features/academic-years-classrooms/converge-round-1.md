# Stage 9 Converge report · Round 1

**Feature:** Academic years, classrooms, and divisions (`academic-years-classrooms`)  
**Status:** **FAIL**  
**Review chat:** `01a260f1-b8d4-7171-b320-7d5b21c4f31e`

CheckTests passed and the exact QA-locked acceptance suite passed all 172 tests. Four technical contract defects remain open. All four return to **Stage 8 · Implement**. The review identified no security red flags and had no prior findings to carry forward.

## Reviewed target

| Item | Verified evidence |
| --- | --- |
| Checkout | `D:/LongLe/Code/EYMManagement` |
| Review preset | **Review uncommitted changes** (`codex exec review --uncommitted`) |
| Git baseline and live HEAD | `5106dc9f311b7c6f49cbf1d676c048fad892b685` |
| Saved production diff | `.artifacts/workflow-evidence/converge-round-1.patch` |
| Production diff SHA-256 | `FC12172D73D68AF613589AB79DA6D9078DB8449AF70AE26562A8F306B8EE021C` |
| Scope | 39 production paths matched the selected diff. The untracked handoff and implementation evidence served as coordination records. |
| Input integrity | All 53 handoff fingerprints matched. The QA lock controls the test command, test inputs, and SDK selection. |
| Repository changes by reviewer | None |

## Independent verification

| Check | Exact command | Result |
| --- | --- | --- |
| Approval and test-lock integrity | `./workflow/scripts/Verify-Workflow.ps1 CheckTests academic-years-classrooms` | **PASS**, exit 0 |
| Full QA-locked acceptance suite | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | **PASS**, exit 0. 172 passed, 0 failed, 0 skipped. |

The acceptance run used project-local .NET SDK `10.0.405` and .NET and ASP.NET Core runtimes `10.0.16`. QA lock reference `main-chat/qa_lock/stage-7-approval-7F5BEDFB10DB`, reviewed digest `7F5BEDFB10DBA1CC3EBB4B52CFA648BB2CC1AF90013A920457D93204253019B9`.

## Criterion evidence

Each row names the production code and locked acceptance evidence for the listed criteria. **PASS** records the exercised business behavior. The technical exceptions found in the selected diff are recorded separately below.

| Criteria | Contract | Code and locked test evidence | Result |
| --- | --- | --- | --- |
| AC-01, AC-26 | TC-01, TC-08 | `CatalogEndpoints`, `CatalogAuthorization`, and `CatalogAuthOptions` enforce the catalog policy and JWT trust requirements. `AuthorizationTests` exercise all 15 operations, both grants, denial, and fail-closed issuer configuration. | **PASS** |
| AC-02, AC-03, AC-04 | TC-02 | `AcademicYearEndpoints`, `AcademicYearUseCases`, and `CatalogRepository` implement create with Location, list, detail, and update. `AcademicYearTests` verify round-trip fields and a stable ID on update. | **PASS** |
| AC-05, AC-06, AC-07, AC-08 | TC-03, TC-08 | `AcademicYear`, `AcademicYearUseCases`, `CatalogModel`, and `SqliteUnitOfWork` enforce normalized names, date validity, and inclusive overlap checks. `AcademicYearTests` cover both write methods, one-day ranges, and adjacent ranges. `PersistenceTests` verify competing writes with a shared endpoint. | **PASS** |
| AC-09, AC-10, AC-11, AC-20, AC-21 | TC-04 | `Classroom`, `ClassroomUseCases`, and `CatalogModel` enforce required fields, an existing year, and normalized code uniqueness per year. `ClassroomTests` cover cross-year code reuse, invalid creates, normalized duplicates, and shared names. | **PASS** |
| AC-12 | TC-04 | `ClassroomEndpoints`, `ClassroomRequests`, and `CatalogRepository` implement detail and list filtering. `ClassroomTests` verify unfiltered reads and a selected year's classrooms across divisions. | **PASS** for business criteria. Repeated query values fail the additional HTTP contract in CV-03. |
| AC-13, AC-18, AC-19, AC-25, AC-32 | TC-05 | `Classroom`, `ClassroomUseCases`, and `ClassroomRequests` govern mutable fields, immutable identity, and division validation. `ClassroomTests` exercise renaming, rejected identity changes, invalid division input, and reassignment with read-back. | **PASS** |
| AC-14, AC-15, AC-16, AC-17 | TC-06, TC-08 | `ClassroomUseCases`, `AcademicYearUseCases`, `CatalogModel`, and `CatalogProblemHandler` implement hard deletion, restriction, and missing-resource behavior. `ClassroomTests`, `AcademicYearTests`, and `PersistenceTests` verify deletion, preservation, missing IDs, and year-delete races. | **PASS** |
| AC-22, AC-27, AC-28, AC-29, AC-30, AC-31, AC-33 | TC-07, TC-08 | `DivisionEndpoints`, `DivisionUseCases`, `Division`, and `CatalogModel` implement generated IDs, reads, rename, normalized uniqueness, and restricted deletion. `DivisionTests` verify these behaviors, retained assignments, post-delete absence, and missing IDs. `PersistenceTests` exercise referential integrity and races. | **PASS** |
| AC-23, AC-24 | TC-07 | `ClassroomUseCases`, `CatalogRepository`, and `CatalogModel` project the associated division ID and allow multiple classrooms to share it. `ClassroomTests` verify the details and shared association. | **PASS** |

The locked `PersistenceTests` cover migration on a fresh file, database constraints, durable audit, and competing writes through the actual SQLite provider. The locked `HttpContractTests` cover binding, ProblemDetails, failed saves, and Development OpenAPI. Those passing checks leave the four specific paths below open.

## New findings

### Correctness

| ID | Severity | Status | Return stage | Diff location |
| --- | --- | --- | --- | --- |
| CV-01 | P2 | Open | Stage 8 · Implement | [SqliteUnitOfWork.cs:121](D:/LongLe/Code/EYMManagement/src/EYMManagement.Infrastructure/Persistence/SqliteUnitOfWork.cs:121) |
| CV-02 | P2 | Open | Stage 8 · Implement | [DependencyInjection.cs:19](D:/LongLe/Code/EYMManagement/src/EYMManagement.Infrastructure/DependencyInjection.cs:19) |
| CV-03 | P2 | Open | Stage 8 · Implement | [ClassroomRequests.cs:25](D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Catalog/ClassroomRequests.cs:25) |

**CV-01 · Honor cancellation while SQLite waits to commit.** With the default rollback journal, an active reader can block `COMMIT` after the writer has saved its changes. `Microsoft.Data.Sqlite` commits synchronously, so the token check before `CommitAsync` cannot stop its lock retries. If the reader releases the lock after cancellation and before the timeout, the write can still commit. Make the wait cancellation-aware so work canceled before commit rolls back. [Technical spec](D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/spec.technical.en.md:41)

**CV-02 · Reject nonpersistent SQLite connections at startup.** With `Data Source=:memory:`, startup can migrate successfully and then discard the database when the migration connection closes. The host starts, but later catalog requests open an empty database and return `500` because the tables are missing. Reject nonpersistent connection strings before migration. [Technical spec](D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/spec.technical.en.md:60)

**CV-03 · Reject repeated classroom filters before UUID parsing.** Minimal API scalar string binding joins repeated query values with commas. Fragments of a comma-containing `X`-format GUID can join into a valid GUID and return `200` where the contract requires `400 binding_failed`. Bind the raw query values and validate their count before parsing. [Technical spec](D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/spec.technical.en.md:25)

### API contract and metadata

| ID | Severity | Status | Return stage | Diff location |
| --- | --- | --- | --- | --- |
| CV-04 | P3 | Open | Stage 8 · Implement | [CatalogEndpoints.cs:29](D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Catalog/CatalogEndpoints.cs:29) |

**CV-04 · Advertise storage contention on catalog GET operations.** `CatalogRepository` maps SQLite read contention that exceeds the timeout to `503 storage_busy`. The six catalog list and detail operations omit `503` from OpenAPI. Advertise the ProblemDetails response on all six so clients can identify the retryable storage failure. [Technical spec](D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/spec.technical.en.md:38)

## English artifact inputs

The verified [Converge handoff](D:/LongLe/Code/EYMManagement/docs/features/academic-years-classrooms/handoff-converge.md) contains the complete 53-entry manifest of project-relative paths and SHA-256 values, including each reviewed production file. The QA lock and verifier cover the SDK pin, test project, acceptance tests, and fixtures. The governing artifacts and evidence records are identified below.

| Project-relative path | SHA-256 |
| --- | --- |
| `AGENTS.md` | `17DBDF1C74F4D662BAE499FD79A778DC77781B0C5AF70D485BD7D33FEF6EFF0A` |
| `workflow/WORKFLOW.en.md` | `9B2436F6746AD63F14B0D20CEC86CC5177F84F62F3898C902DBB29BA8582B4E3` |
| `workflow/scripts/Verify-Workflow.ps1` | `0F58511D01B733C1FC24ECDE6B2816781926C1A4AF6823C1BF537BE1BCBA9F77` |
| `workflow.project.json` | `F5845545E7CC900FFA72250906BE3AAE7F09761966BE153C54D8BEB9A7AEF4FD` |
| `docs/features/academic-years-classrooms/spec.business.en.md` | `D6A3AA70B5E9C5D9100BC920D1AA75765205CF06B5A6D43A0057E81D9D4CB6D7` |
| `docs/features/academic-years-classrooms/spec.technical.en.md` | `E6538E97AD56DBF04671DA22CEC2E2515DA24FA5377DCEC5EC2D94392A429221` |
| `docs/features/academic-years-classrooms/plan.en.md` | `068F84F9BE645DCF8C5058D6631817641FED005867AA9F7CA08E826B4BEEF70F` |
| `docs/features/academic-years-classrooms/tasks.md` | `BA0C96D97DACD4AFFAF28C7F8B1D1F0DB70E0B5074C69AAE635AA055BD0A4E28` |
| `docs/features/academic-years-classrooms/approval-business.json` | `5EC1DEA160C1C054881AD8E8070D5A4FFDA304FAEDB4FBC22198F91A77EDECD2` |
| `docs/features/academic-years-classrooms/approval-plan.json` | `2828058C98E3F92DBBBA882A7F0A870BF2961095A719F9FA178F91A77EDECD2` |
| `docs/features/academic-years-classrooms/checklist-report.md` | `5945253A6EFDFB92CBDCAC6C9A3ADDBA610BB4502E02E4310DAE795EECCD15A1` |
| `docs/features/academic-years-classrooms/test-lock.json` | `3C88A8417962A9C4851237C54476F1FCC664BBF5A65260C7DF2EF7407DCA296A` |
| `docs/features/academic-years-classrooms/test-evidence.md` | `3B195E67756B3E1029838A21104EC4DF6D2D12C1C5ED48DA3BBCA32A7BE0E3A6` |
| `docs/features/academic-years-classrooms/implementation-evidence.md` | `3F4C51D945469743B280CBB69F95DBFE5D60A10E4B18DED91211E9A2ACEE648A` |

## Disposition

Return CV-01 through CV-04 to Stage 8. If a locked test input needs to change, return that change to Stage 7 for QA review and approval before replacing the lock. Round 2 reviews the exact fix commit with **Review a commit**, independently verifies CheckTests and the locked suite, and rechecks each finding against its contract.