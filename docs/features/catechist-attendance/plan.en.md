# Implementation plan — Catechist attendance

[Approved business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md)

## Approach

Use the synthesized `pstack:architect` design. EF Core migrates the two stable SQL Server tables. A feature-owned Infrastructure store provisions and accesses one monthly table at a time, shares the schedule writer gate, and shares the catechist key lock with catalog deletion. Minimal API routes use MediatR and the existing Access vocabulary and ProblemDetails paths. Staff can create distinct check-ins for generated lessons, browse one month with filters, correct the time, and remove an individual entry. While attendance references exist, scheduling changes and catechist deletion follow the protected write rules in the technical spec. Delivery covers the API and database.

## Verified source anchors

At baseline `a6de67cedb2175291df9cd06d2c9d40e0928b12f`, a scoped query from `.artifacts/attendance-graph` for `LessonScheduleWriter SqlLessonScheduleStore DeleteCatechistHandler` located the write paths. The source confirms that:

- `src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs` decides recurrence replacement and checks the first-lesson cutoff before write and commit. `src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs` deletes and regenerates details inside the existing SQL writer gate. `LessonScheduleModel.cs` keys lessons on `(ScheduleId, LessonDate)`.
- `src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs` begins a catalog write transaction and checks assignments. `src/EYMManagement.Infrastructure/Persistence/CatalogRepository.cs` implements `FirstOrDefaultForUpdateAsync` with EF tracking. The new parent key probe must take a SQL lock despite read-committed snapshots.
- `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs` owns the application lock resources and maps narrowly identified SQL conflicts. `AuditSaveChangesInterceptor.cs` stamps tracked rows, so raw attendance statements supply the stamp.
- `src/EYMManagement.Application/Access/CatalogPermissionKeys.cs` and `src/EYMManagement.Infrastructure/Access/AccessBootstrap.cs` distinguish supported pairs from initial grants. The existing Catalog permission handler checks grants on protected requests.

## Implementation units

Paths below are repository-relative. Standard Plan verifies callers and affected suites and freezes the exact authorized paths below before any test or production change.

| Unit and dependency | Files and decisions | Criteria and verifiable outcome |
|---|---|---|
| 1. Stable SQL objects | Add `src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceModel.cs` and its internal model types. Register with `src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs`. Add `src/EYMManagement.Infrastructure/Persistence/Migrations/20261228000000_AddCatechistAttendance.cs` and designer, and update `CatalogDbContextModelSnapshot.cs`. Add keys, indexes, and both restrictive FKs. Down guards provisioned state. | AC-01, AC-06, AC-08; TC-03, TC-06. SQL metadata and constrained writes verify core keys, upgrade preserves rows and grants, empty-state down works, and populated/provisioned down fails without removing anything. |
| 2. Monthly store and validations, after 1 | Add `src/EYMManagement.Application/Catalog/CatechistAttendance/CatechistAttendanceContracts.cs`, `CatechistAttendanceCommands.cs`, `CatechistAttendanceQueries.cs`, and `AttendanceMonth.cs`. Establish the store and reference contracts and add `AttendanceTimeRules.cs` alongside them. Extend `src/EYMManagement.Application/Catalog/CatalogVietnamTime.cs` to convert a supplied UTC instant. Reuse `ICurrentActor` and `CatalogPageValidation`. Add `src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs` and `AttendanceMonthStorage.cs`. Register in `src/EYMManagement.Infrastructure/DependencyInjection.cs`. Implement typed parameter SQL, versioned DDL and registry, atomic pair writes, exact duplicate mapping, UTC audit, and one-table paging. | AC-01–AC-07, AC-09, AC-11, AC-12; TC-01, TC-02, TC-05, TC-06. First valid write provisions one month. Failure rolls both writes back. Different seconds persist. Reads have stable filtered totals. |
| 3. Cross-module guards, with 2 | Extend `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs` for shared acquisition of the existing schedule gate and exact restrictive-FK conflict mapping, preserving existing exclusive schedule and catalog settings. Extend `src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs`, `LessonScheduleWriter.cs`, and `src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs` with the indexed reference probe under the exclusive gate. Extend `src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs` to take the same catechist PK lock used by attendance and check its central reference. Deliver attendance writes alongside the guards. | AC-07, AC-08, AC-09; TC-01, TC-03, TC-06. Deterministic concurrent interleavings preserve both parent paths. Metadata-only edits retain existing schedule behavior. While the last record exists the guard rejects protected actions. |
| 4. HTTP and authorization, after 2–3 | Add `src/EYMManagement.Api/Catalog/CatechistAttendance/CatechistAttendanceEndpoints.cs` and `CatechistAttendanceRequests.cs`. Register in `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs`. Extend `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` for `duplicate_attendance` and `src/EYMManagement.Application/Access/CatalogPermissionKeys.cs` for one function and four eligible pairs. Use strict body shapes, typed results, Location and status metadata. | AC-01–AC-12; TC-01, TC-02, TC-03, TC-04, TC-05, TC-06. HTTP contracts and OpenAPI show actual routes, results and statuses. Role grants remain operation-specific on fresh and upgraded databases. |
| 5. Deployment and verification, after 4 | Update `src/EYMManagement.Api/README.md` with release migration, metadata visibility, on-demand DDL prerequisites, explicit attendance grant steps, and mixed-binary restrictions. Run the locked feature command and the affected complete API regressions. | AC-06, AC-08, AC-10, AC-12; TC-03, TC-04, TC-05, TC-06. Fresh and prior migration paths converge to one stable schema, old records and grants are retained, and simultaneous first writes cannot diverge. |

## Test strategy and lock ownership

Add attendance HTTP, persistence and concurrency coverage under `tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/` with `AttendanceContractTests.cs`, `AttendancePersistenceTests.cs`, and `AttendanceConcurrencyTests.cs`. Reuse `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs` for isolated LocalDB and staff grants. Use a replacement `TimeProvider` and explicit SQL gate/row-lock synchronization for race cases. Reuse the default configured feature lock command and test paths if QA confirms their coverage. Include real provider-level checks for operations that bypass EF. Protect fixtures and runner dependencies in the QA-reviewed lock.

- Prove both race orders for attendance versus cancel, recurrence replacement, and catechist deletion. Cover concurrent first writes, same-second conflicts across different transactions, exact duplicate mapping, spoofed month input, a registry collision, restricted DB permissions, failure between paired statements, and non-disclosure in ProblemDetails/logs. Check SQL row counts, schema/version registration, generated lessons, and grant persistence after failures.
- Extend `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs`'s exact history manifest by one migration. Its callers include `AccessMigrationTests.cs`, `ChildrenAndCatechistsPersistenceTests.cs`, and `SqlServerConfigurationTests.cs`. Preserve the exact earlier migration order.
- Update the catechist-delete case in `tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs` for the approved catechist PK lock. Verify that the API waits for a raw SQL delete that acquired the lock first and returns 404 after it commits. Verify that raw SQL waits when the API holds the lock before saving, then sees zero rows after the API returns 204. Preserve the five other interleavings in the existing not-found theory.
- In `tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs`, assert the exact migration suffix `AddCatalogExcelImportReceipts`, `AddLessonSchedules`, `AddCatechistAttendance` with their full IDs. Preserve existing checks of schedule schema, exact four schedule pairs, no new schedule grants and preserved legacy rows.
- Update the startup-wide catalog cardinality assertions in `tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs`, `tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs`, and `tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs` where affected. Expect 8 functions, 7 actions, 37 pairs and the same 23 default grants. Retain exact existing pair/role assertions, and add an independent assertion of the four exact attendance pairs and zero automatic attendance grants. Preserve historical migration-specific expectations.
- Run `CheckTestLock` for `lesson-scheduling`, `catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export`, and `jwt-identity` before touching any test input they fingerprint. The initial worktree check encountered line-ending drift in prior approvals. The coordinator restored their approved bytes and reported all five checks passing. Preserve byte identity for untouched inputs. If a prior lock becomes stale, reproduce and report the precise dependency to its owner. Approval drift and changed test inputs are separate findings. Only QA can review an intentional expectation change and authorize replacement from exact candidate test evidence, with archived prior lock and reason. Keep all regression coverage and assertions. An unresolved stale lock blocks the affected gate.
- During Build, verify saved locks before and after production work. Report changes to any approved test input to independent QA for approval before accepting a replacement lock. During Verify, obtain independent review of the migration and public API alongside the full acceptance and regression evidence.

## Verification commands at the applicable gates

- Focused acceptance during Test and development. `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistAttendance.'`
- Proposed locked command and full main regression. `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`
- Existing lifecycle, concurrency and migration regression. `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts`
- Existing Catalog pagination regression. `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts`
- Model parity after restoring repository tools. `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api`

Use the SDK pinned in `global.json` and isolated LocalDB databases with `READ_COMMITTED_SNAPSHOT`. Before cutover, verify principal rights in a target-like database, apply the additive migration on one upgraded instance, and test the first-month write and explicit grant flow. Drain old writers before allowing enabled attendance traffic. Keep attendance data on rollback and keep older writers offline once attendance exists.

Independent Tech Lead approval applies to the exact English technical spec and plan shown by `PreviewPlan`.

## Standard authorized paths

The operator authorized Standard for this feature. The technical design and business requirements are carried forward. The feature routing record preserves the risks identified by independent technical review. The existing approval, Test Lock, independent review, acceptance, tests and diff review gates remain applicable.

```json workflow-scope
[
  "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceModel.cs",
  "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceMonthStorage.cs",
  "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs",
  "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
  "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261228000000_AddCatechistAttendance.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261228000000_AddCatechistAttendance.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
  "src/EYMManagement.Application/Catalog/CatechistAttendance/CatechistAttendanceContracts.cs",
  "src/EYMManagement.Application/Catalog/CatechistAttendance/CatechistAttendanceCommands.cs",
  "src/EYMManagement.Application/Catalog/CatechistAttendance/CatechistAttendanceQueries.cs",
  "src/EYMManagement.Application/Catalog/CatechistAttendance/AttendanceMonth.cs",
  "src/EYMManagement.Application/Catalog/CatechistAttendance/AttendanceTimeRules.cs",
  "src/EYMManagement.Application/Catalog/CatalogVietnamTime.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
  "src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs",
  "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
  "src/EYMManagement.Api/Catalog/CatechistAttendance/CatechistAttendanceEndpoints.cs",
  "src/EYMManagement.Api/Catalog/CatechistAttendance/CatechistAttendanceRequests.cs",
  "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
  "src/EYMManagement.Api/README.md",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceConcurrencyTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs"
]
```
