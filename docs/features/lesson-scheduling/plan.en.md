# Implementation plan — Lesson scheduling

[Approved English business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md)

## Problem and existing execution path

Catalog uses Minimal API route groups with endpoint permission metadata, MediatR for Catalog use cases and FluentValidation for input validation. The host maps authentication, named grants, failures and request logging through the existing pipeline. Access bootstrap reconciles explicit permission definitions, then SQL-backed authorization resolves each caller's current grant. The startup path applies migrations and requires `READ_COMMITTED_SNAPSHOT`. The current SQL unit of work already opens a Read Committed transaction, acquires a transaction-owned application lock and translates SQL contention. The lesson schedule adds a cross-row invariant to that structure. The recurrence, existing first lesson and overlap checks must describe the same write transaction on every API instance sharing the database.

Verified in [Catalog endpoints](../../../src/EYMManagement.Api/Catalog/CatalogEndpoints.cs), [authorization](../../../src/EYMManagement.Api/Security/CatalogPermissionHandler.cs), [permission vocabulary](../../../src/EYMManagement.Application/Access/CatalogPermissionKeys.cs), [bootstrap](../../../src/EYMManagement.Infrastructure/Access/AccessBootstrap.cs), [problem middleware](../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs), [Catalog DbContext](../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs), and [SQL unit of work](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs). The older Graphify index served as a locator. The current checkout supplies the source evidence.

## Approach

| Change | Components | Criteria | Verification |
|---|---|---|---|
| Define the rule, schedule and individual lesson values | New `Domain/Catalog/LessonSchedules` types and a feature-specific check for valid recurrence input | TC-02, TC-04, TC-06 | Inclusive recurrence, future boundary, weekday normalization, maximum date and preservation of the original state for metadata-only updates |
| Integrate grant vocabulary and five HTTP operations | New `Api/Catalog/LessonSchedules` endpoints and DTOs, shared endpoint registration, `CatalogPermissionKeys`, and a typed scheduling problem extension | TC-01 to TC-06 | Route/grant matrix, request and response binding, OpenAPI and problem shape |
| Implement application use cases | New `Application/Catalog/LessonSchedules` commands, queries, application writer and store contracts. Reuse the existing clock registration, FluentValidation pipeline and Catalog paging validation | TC-02 to TC-06 | Handler behavior through normal HTTP paths, granular state assertions and clock cases |
| Persist header, details and coherent reads | New `Infrastructure/Catalog/LessonSchedules` SQL store, isolated scheduling model configuration invoked from `CatalogModel`, migration and snapshot, and scoped DI | TC-02 to TC-06 | Clean install, upgrade from current migration with preserved records, constraints, projection and transactional rollback |
| Serialize schedule writes across hosts | Narrow reuse of the SQL unit-of-work transaction and lock acquisition internals for a fixed scheduling resource. Preserve the existing Catalog transaction entry point | TC-04 to TC-06 | Controlled multi-host races, waits across the cutoff, injected failure before commit and unaffected legacy tests |

### Shape

The caller sends one command to manage a schedule. Its name and note, a validated recurrence rule, and two allowance values define the schedule. Use date-only and time-only values in Domain and retain the UUID when revising the rule. Give the recurrence type responsibility for the canonical weekday set, exact first match and ordered date enumeration. Give the use-case writer responsibility for lifecycle, eligibility, conflict checks and the final decision to commit. The schedule implements `IAuditedRecord` with its own two-state status, since the existing Catalog status type represents only active records. The SQL store owns SQL, indexed search, row projection, batches and transaction resources. The request DTO tracks presence independently of value for each nullable allowance, enabling the documented distinction between omission and explicit null. [Domain audit contract](../../../src/EYMManagement.Domain/Catalog/IAuditedRecord.cs) · [HTTP usage](spec.technical.en.md#usage)

The following signatures sketch the boundaries. Names are illustrative.

```csharp
// Domain values
record LessonWindow(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime);
record LessonRecurrence(DateOnly StartDate, DateOnly EndDate, WeekdaySet Weekdays,
                       TimeOnly StartTime, TimeOnly EndTime)
{
    LessonWindow First(); // Computed from a validated, nonempty recurrence
    IEnumerable<LessonWindow> Lessons(); // Ordered and evaluated as needed
}

// Application entry points via MediatR
CreateLessonScheduleCommand -> LessonScheduleDetail
UpdateLessonScheduleCommand -> LessonScheduleDetail
CancelLessonScheduleCommand -> Unit
GetLessonScheduleQuery      -> LessonScheduleDetail
ListLessonSchedulesQuery    -> PageFiltered<LessonScheduleSummary>

// Application contracts implemented by the SQL store
interface ILessonScheduleStore
{
    Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct);
    Task<PageFiltered<LessonScheduleSummary>> ListAsync(CatalogPage page, CancellationToken ct);
    Task<ILessonScheduleWrite> BeginWriteAsync(CancellationToken ct);
}

interface ILessonScheduleWrite : IAsyncDisposable
{
    Task<ScheduleAndFirstLesson?> LoadAsync(Guid id, CancellationToken ct);
    Task<LessonWindow?> FindOverlapAsync(LessonRecurrence proposed, Guid? excludedId,
                                         CancellationToken ct);
    Task SaveAsync(LessonSchedule schedule, IEnumerable<LessonWindow>? replacement,
                   CancellationToken ct);
    Task CommitAsync(CancellationToken ct);
}
```

`SaveAsync` saves the schedule and, when supplied, a complete new detail set. A null replacement preserves detail rows. A write loads only the tracked parent and the first persisted lesson as needed for decisions. Existing detail remains queryable in the same transaction for the response when preserved. Capture create and update response data under the write transaction, return it after commit, and avoid a post-commit reread that could return another request's version. Cancellation has no response body.

### SQL transaction and concurrency

1. Validate the request and derive the first proposed occurrence without materializing the whole date range. Acquire one exclusive, transaction-owned `sys.sp_getapplock` resource, `EYMManagement.Catalog.LessonSchedules.Write`, scoped to the Catalog database with principal `public`. Configure a cancellable waiter without a fixed lock timeout for ordinary contenders so a legitimate slow winner can finish and be checked. The existing shared Catalog resource keeps its 5,000 ms lock timeout. Keep the scheduling resource and wait settings private to Infrastructure. Use the same connection and transaction for the SQL operations that decide and apply that write. [SQL Server application locks](https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/sp-getapplock-transact-sql)
2. Load current state after acquiring the lock. Sample one local instant from the injected `TimeProvider` and apply all relevant cutoff checks against it. Reuse the Vietnam zone lookup already used by `PersonValidationRules` through a small shared Catalog helper. Fail a cancelled target before checking its first lesson. Apply the overlap check under the lock for create and update. Under Read Committed snapshot isolation each statement sees the committed state at its own start, so a contender starting the check after acquiring the lock sees its predecessor's commit. [Existing Vietnam date rule](../../../src/EYMManagement.Application/Catalog/PersonValidationRules.cs) · [SQL Server isolation levels](https://learn.microsoft.com/en-us/sql/t-sql/statements/set-transaction-isolation-level-transact-sql)
3. Use a parameterized SQL query with an indexable date range, active parent and strict overlap predicates. Evaluate weekday membership with day distance from `0001-01-01` typed as SQL `date` (a Monday), modulo seven, against the selected weekday mask. Use a scalar `DATEDIFF(day, ...)` expression and a fixed Monday-through-Sunday bit mapping. No SQL session weekday setting or per-date SQL parameter is needed. Return only the first conflicting date and interval in the specified order. Verify translation against SQL Server if built with LINQ. Keep an explicit parameterized SQL implementation as the alternative if the equivalent expression cannot translate reliably. [SQL Server DATEDIFF](https://learn.microsoft.com/en-us/sql/t-sql/functions/datediff-transact-sql)
4. Persist the header and details on the enrolled connection. Save the tracked parent through the audit path. On recurrence replacement, remove the old details with a transaction-enlisted set delete before inserting the new set so retained dates do not collide with the composite key. Write ordered details in bounded EF/SQL batches and bound tracker growth by detaching flushed detail entries. The enclosing transaction spans the full operation. Do not read or alter saved details during a metadata-only change except to obtain required read data. [EF Core transactions](https://learn.microsoft.com/en-us/ef/core/saving/transactions)
5. Resample the clock after save and any response projection, immediately before commit, with one sample for both old and new cutoff checks on update. Drop the transaction on any rejection, cancellation or failure before commit. Map definite SQL deadlock/lock failures to the existing sanitized `storage_busy`. Avoid automatic mutation replay if the commit outcome is unknown. A normal second writer compares with the first committed result and reports a conflict for another schedule's overlapping interval. Same-UUID writes apply to the state found after acquiring the gate. Keep cancellation and authorization semantics in their existing request paths.
6. Use single-statement reads under RCSI. Retrieve detail with an ordered parent-to-lessons projection. For list, select a single `COUNT_BIG(*)` row over the schedules and use `OUTER APPLY` to the ordered summary projection with `OFFSET` and `FETCH`. When the requested page is empty, its schedule UUID is null on the count row, which returns the count and no items. The SQL read paths use committed row versions independently of the writer lock.

### Synthesis decision

Two independent designs were explored. The selected two-table design reserves time by checking persisted lessons under one scheduling transaction lock. The alternative used separate active claims under Serializable/key-range locking. The independent comparison favored the chosen design for fewer states to reconcile and a direct ordering argument across hosts. Incorporate the alternative's date-first conflict index and explicit treatment of transient failure versus unknown commit. The chosen interface hides lock acquisition, index shape and persistence batches. Its application writer sees the current and proposed schedule state needed to apply business policy.

### Tradeoffs and alternatives

- Serializing all schedule mutations gives one auditable invariant across hosts. Disjoint schedule writes also queue. The feature-specific lock keeps Catalog's unrelated write path independent.
- Materializing lesson rows supports direct detail reads, retained history and direct conflict reports. Long recurring schedules increase storage, transaction duration and response cost. Keep conflict parameter count and per-batch write working memory bounded. The complete detail response grows with the schedule.
- Serializable active claims can improve concurrent access on distant dates. It introduces a third structure that must match persisted details, makes cancellation release and rollback more involved and requires proving key-range protection and retry ordering. The design also considered using the existing global Catalog gate directly. Sharing that resource would queue unrelated Access and Catalog writes behind long recurring operations.
- The boundary check is defined by an injected clock sample immediately before commit. This lets the transaction roll back if processing crosses the cutoff. Scheduling host clocks need to be synchronized to support consistent decisions across replicas.

### Open risks and first implementation step

Can the conflict probe consistently use the date-leading index at realistic data volumes, and can a long recurrence be persisted within deployment timeouts? Verify the generated SQL, check the plan with representative data, and test a recurrence with more than 2,100 matching dates without turning an implementation size into a public validation cap. Under the Hard workflow, the first implementation-stage unit follows Analyze, Tasks, Checklist and QA's test lock. Start with the recurrence types and the scheduling model from the approved design.

## Test strategy and feasibility

Use the configured acceptance project for the new scenarios and to protect shared Catalog paths. Put the new tests under `tests/EYMManagement.Api.Tests/Acceptance/LessonScheduling`; keep shared fixture changes minimal. [CatalogApiFactory](../../../tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs) creates isolated LocalDB databases and supports additional hosts and interceptors. Reuse its database and role helpers, and follow the separate-host, commit failure and clock patterns in the [existing import concurrency tests](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs). State assertions use committed reads through fresh API requests and direct SQL where HTTP cannot prove unchanged detail rows.

| Coverage | Evidence to collect at Test and Implement |
|---|---|
| Grant matrix and bootstrap | New vocabulary, no implicit grants on clean install or upgrade, explicit grants and revocation through Access, basic route authentication, write-only success, and denial with other actions or Administrator alone |
| API and recurrence | Required fields, optional field semantics, business example, repeated weekdays, single matching date, no match, maximum date, fractional time, long recurrence, stable list order and count even for an empty page |
| Coherent reads | Pause an update after a detail change inside the transaction and read concurrently through another host. Assert a coherent old header and old details until commit and a coherent new version afterward. Inspect the detail SQL shape to guard against split reads. |
| Eligibility | Inject a controllable `TimeProvider` while keeping JWT test credentials valid. Cover the Vietnam date rollover and strict boundary for proposed and original schedules. Intercept or hold the feature lock to advance time while waiting, and advance again after the write before the final clock sample to verify rollback. |
| Overlap and rollback | Cover same interval, both containment directions, both partial overlaps, touching endpoints, differing weekdays, self-exclusion and the final conflicting date of a multi-date rule. Compare persisted parent and all prior details following failed update. Inject failure after a detail batch or at commit before a known rollback. |
| Concurrent writers | Coordinate two independent hosts with the same database and shared test clock. Gate the first transaction and prove the other is waiting before announcing a winner. Assert an independently committed winner, a 409 with the winning date and interval, and preserved loser state for create/create and an update against a competing create or update. Exercise cancellation followed by successful reuse and queued same-UUID changes against the latest state. |
| Storage and migrations | Test fresh startup and upgrade from `20261220000000_AddCatalogExcelImportReceipts`. Assert previous data and grants, two tables, constraints, precise date/time mapping and repeatable bootstrap. Recheck existing migration and permission assertions against their intended invariants. |

The acceptance project is the configured workflow suite. Use these project-root commands during the relevant later stages. The local SDK reports 10.0.405 and the configured `MSSQLLocalDB` instance is installed. LocalDB test execution remains part of later verification. [API runbook](../../../src/EYMManagement.Api/README.md#tests-and-migrations) · [Workflow configuration](../../../workflow.project.json)

```powershell
dotnet tool restore
dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
```

Keep lesson list acceptance cases in the configured lock scope. Run the separate pagination suite for shared Catalog regression coverage. The QA gate confirms the exact locked command and paths at Test.

Existing current-head migration assertions in `PersistenceTests.cs`, `SqlServerConfigurationTests.cs`, `AccessMigrationTests.cs`, and `ChildrenAndCatechistsPersistenceTests.cs` need the new migration. Keep historical explicit migration targets. In `CatechistClassroomExcel/MigrationTests.cs`, preserve the evidence that the Excel receipt migrations apply in sequence while allowing the new successor. The historical Child Excel migration already checks relative order. The fixed vocabulary totals in `AccessMigrationTests.cs`, `Children/Import/ChildExcelPermissionTests.cs` and `CatechistClassroomExcel/PermissionTests.cs` account for one new function and action and four pairs while keeping the existing grant and feature-specific assertions. Analyze identifies overlap with saved test locks so the respective QA gates can authorize any replacements before editing protected inputs.

## Rollout and review

Add the scheduling migration after the current migration, then generate the matching model snapshot. On rollout, use the existing migration startup path on the target database and verify RCSI and role vocabulary before assigning grants and routing scheduling requests. Back up the database before rollout. If rolling back the API binary, preserve the new tables and scheduled data. Reconcile authorized file paths and prior test locks at Analyze and Tasks. Leave production code, tests, generated migrations, and approvals to their assigned stages and approvers.
