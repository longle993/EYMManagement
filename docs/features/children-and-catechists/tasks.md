# Tasks — Children and catechists

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Implementation plan](plan.en.md) · [Impact analysis](analysis.md)

Stage 4 follows the approved English Plan and P-Stack `principle-sequence-verifiable-units`. The starting source revision is `f19b34d2f78e91a850139d29157770e8a71e81cd`. The pre-feature run passed 197 tests on Windows LocalDB. Keep test authoring and implementation with Cursor Claude Sonnet Medium and the Checklist, test baseline approval and Converge reviews in their independently assigned contexts. Converge uses GPT-6.2 Sol Medium and the migration/public API review binding.

## Authorized feature paths

`Add` expects the path to be absent at baseline and present at completion. `Modify` expects the existing path at baseline and a changed file at completion. The coordinator records the original SHA-256 or explicit absence for every path before Test changes any files. Preserve the initial migration, use the existing local SQL fixture and issuer, and configure new probes within the listed acceptance files through the fixture's existing host and service overrides. Workflow records are tracked separately.

| Path | Operation |
| --- | --- |
| `src/EYMManagement.Domain/Catalog/Children/Child.cs` | Add |
| `src/EYMManagement.Domain/Catalog/Catechists/Catechist.cs` | Add |
| `src/EYMManagement.Domain/Catalog/CatechistAssignments/CatechistAssignment.cs` | Add |
| `src/EYMManagement.Domain/Catalog/PersonCatalogValues.cs` | Add |
| `src/EYMManagement.Application/Catalog/Children/ChildDto.cs` | Add |
| `src/EYMManagement.Application/Catalog/Children/CreateChild.cs` | Add |
| `src/EYMManagement.Application/Catalog/Children/UpdateChild.cs` | Add |
| `src/EYMManagement.Application/Catalog/Children/GetChild.cs` | Add |
| `src/EYMManagement.Application/Catalog/Children/ListChildren.cs` | Add |
| `src/EYMManagement.Application/Catalog/Children/DeleteChild.cs` | Add |
| `src/EYMManagement.Application/Catalog/Catechists/CatechistDto.cs` | Add |
| `src/EYMManagement.Application/Catalog/Catechists/CreateCatechist.cs` | Add |
| `src/EYMManagement.Application/Catalog/Catechists/UpdateCatechist.cs` | Add |
| `src/EYMManagement.Application/Catalog/Catechists/GetCatechist.cs` | Add |
| `src/EYMManagement.Application/Catalog/Catechists/ListCatechists.cs` | Add |
| `src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs` | Add |
| `src/EYMManagement.Application/Catalog/PersonValidationRules.cs` | Add |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/CatechistAssignmentDto.cs` | Add |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs` | Add |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/CreateCatechistAssignment.cs` | Add |
| `src/EYMManagement.Application/Catalog/CatechistAssignments/DeleteCatechistAssignment.cs` | Add |
| `src/EYMManagement.Application/Catalog/Classrooms/DeleteClassroom.cs` | Modify |
| `src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs` | Modify |
| `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs` | Modify |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261213000000_AddChildrenAndCatechists.cs` | Add |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261213000000_AddChildrenAndCatechists.Designer.cs` | Add |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs` | Modify |
| `src/EYMManagement.Api/Catalog/Children/ChildRequests.cs` | Add |
| `src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs` | Add |
| `src/EYMManagement.Api/Catalog/Catechists/CatechistRequests.cs` | Add |
| `src/EYMManagement.Api/Catalog/Catechists/CatechistEndpoints.cs` | Add |
| `src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentRequests.cs` | Add |
| `src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentEndpoints.cs` | Add |
| `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs` | Modify |
| `src/EYMManagement.Api/Catalog/CatalogOpenApi.cs` | Modify |
| `src/EYMManagement.Api/Catalog/Classrooms/ClassroomEndpoints.cs` | Modify |
| `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` | Modify |
| `src/EYMManagement.Api/Program.cs` | Modify |
| `tests/EYMManagement.Api.Tests/Acceptance/PersonCatalogTests.cs` | Add |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistAssignmentTests.cs` | Add |
| `tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs` | Add |
| `tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs` | Modify |
| `tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs` | Modify |
| `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` | Modify |
| `tests/EYMManagement.Api.Tests/Acceptance/SqlServerConfigurationTests.cs` | Modify |

## T1. Verify Checklist and establish the test baseline

**Dependency:** approved business spec, Plan and original path manifest. The fresh Checklist context approves the test intent across AC-01–AC-15 and TC-01–TC-08 before test authoring. Only the seven acceptance test paths in the table are writable in Test. Use fixture-owned databases and the real `WebApplicationFactory`, JWT, EF and SQL Server provider. The tests must compile against existing public host surfaces. Use test-local wire DTOs, fixed test inputs and per-host `WithWebHostBuilder` overrides for a `TimeProvider`, Serilog capture logger or EF interceptors. No test should require public feature types before those types exist.

| Test path | Acceptance evidence and expected result at the pre-feature source revision |
| --- | --- |
| `PersonCatalogTests.cs` | TC-02–04 / AC-02–AC-08. Establish both full CRUD flows, include ID and `Location`, complete field shape, ordinal UUID tiebreak, trimmed Unicode values and optional clears. Cover exact date and phone boundaries, malformed binding, nil/missing routes, duplicate personal details and unchanged state after failures. Expect route-miss `404` for the new operations. Assertions expecting `404` must also assert `resource_not_found` or establish a preceding successful feature setup. |
| `CatechistAssignmentTests.cs` | TC-05–07 / AC-09–AC-15, plus TC-02 / AC-04 for the pairing surviving correction. Cover eligibility and write precedence, absent resources versus wrong year, multi-year add/list, cardinality and nil filters, intersections and sort, pair-only delete, repeated deletion, and historical/future parent guards and release. New route or person setup is absent at the baseline and produces a route-miss `404`. |
| `ChildrenAndCatechistsPersistenceTests.cs` | TC-05, TC-07–08 / AC-01–AC-15. Cover fresh and predecessor upgrade, readback through a second host, audit, raw duplicate/FK restrictions, positive and negative provider error mapping, rollback after save and before commit, plus controlled cross-host concurrency. Expect missing feature history/schema or a missing feature route during setup. Keep assertions that reach the deeper branch after implementation. |
| `AuthorizationTests.cs` | TC-01 / AC-01. Exercise the 13 new routes and Classroom DELETE with missing and invalid tokens and each single grant. For matched routes, compare malformed requests through denied and authorized callers. Check protected contents and no side effects. New routes are absent at baseline, so they return `route_not_found` or fail feature setup. Existing routes' access assertions should pass. |
| `HttpContractTests.cs` | TC-01 and TC-08 / AC-01–AC-15. Extend the existing Development contract and safe problem checks, preserve the Production document absence check and add structured log capture. Expect missing operations or incomplete Classroom metadata, and expect the pre-feature logger to expose an identifier for an existing matched detail route. |
| `PersistenceTests.cs` and `SqlServerConfigurationTests.cs` | TC-08 / AC-01–AC-15. In `StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys` and `Development_host_migrates_and_persists_rows_restarted_in_production_on_same_database`, query `__EFMigrationsHistory` ordered by `MigrationId` and assert the complete sequence `20261211000000_InitialSqlServerCatalog`, `20261213000000_AddChildrenAndCatechists`. Preserve existing assertions for schema, restart and the legacy file sentinel. Expect these two exact history checks to fail because only the initial row exists. |

Keep independently runnable migration, person, staffing and log checks so Implement can verify the units in order. Run the exact configured command and record the actual exit, outputs, tested source and tests, and each expected failure. Record any existing criterion that passes and the assertion it already satisfies. Distinguish feature-absence failures from compile, fixture, or unrelated failures and resolve the latter before locking. Preserve the test root and the fixture safety checks. The independent QA context reviews the executable candidate and mapping before the coordinator records its `LockTests` approval. Verify `CheckApprovals` and `CheckTestLock` before production changes.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

## T2. Add the relational model and prove both migration paths

**Dependency:** T1 and the QA lock. **Paths:** the four Domain files, `CatalogModel.cs`, the migration pair and model snapshot. **Criteria:** TC-02–08, AC-02–AC-15.

- Add the three audited entities and person value normalization. Supply generated stable person GUIDs. Keep the pair immutable and load its year from the mapped Classroom relationship.
- Reuse `ConfigureAudit` and existing SQL types. Map `Children`, `Catechists` and `CatechistAssignments`, use SQL `date`, and add the key, two restrictive named FKs and reverse index specified in the technical spec. Scaffold with the pinned repo-local `dotnet-ef` and design-time context. Use `20261213000000_AddChildrenAndCatechists` consistently for filenames, designer identity and history. Preserve the initial migration and existing trigger definitions. `Down` removes assignments before the new parent table.
- Inspect generated upgrade SQL and snapshot, and verify startup using the two existing history tests plus the fresh and predecessor schema portions of the new persistence tests. In the predecessor fixture, create an owned database with snapshot mode, apply only the initial migration through `IMigrator`, seed and read dated existing year/division/classroom and audit values with parameterized SQL, and then start the normal host. Confirm exact migration history, SQL types and catalog constraints, and compare existing rows after upgrade. Split migration-only assertions from feature HTTP and restart readback so this unit can go green when controllers are still pending.

**Exit:** the SQL migration and schema checks and predecessor row preservation pass. The additive source can coexist with the original routes. Retain the generated script or a safe summary of operations with the evidence and complete the fixture's feature write/readback in T5.

## T3. Deliver person CRUD under the catalog trust boundary

**Dependency:** T2. **Paths:** Child and Catechist Application files, `PersonValidationRules.cs`, person request and endpoint files, `CatalogEndpoints.cs`, `CatalogOpenApi.cs` and the person concurrency branch in `SqlServerUnitOfWork.cs`. **Criteria:** TC-01–04, TC-07–08, AC-01–AC-08, AC-14.

- Implement DTOs and queries with SQL predicates/projections and the approved name and canonical GUID sort. Keep optional values trimmed and nullable and preserve phone separators/leading symbols. Apply the shared phone predicate, frozen-clock Vietnam date boundary and nullable inputs through FluentValidation before write lookups. Use the existing writer gate, a scoped tracked repository, one save and one commit. Have Catechist DELETE check its pair references on this path under the gate. Map disappeared tracked Child/Catechist rows during an update or delete to the approved `404` using the matching entry states.
- Map the ten authenticated operations with explicit binding. Publish exact person request and response shapes, status media, required fields, the date format, and the two `201 Location` headers through the shared API surface. Confirm that a missing or null field reaches validation and invalid date text fails JSON binding. Preserve route GUID behavior and `415`.
- Run the locked person cases and the person-specific authorization and OpenAPI portions. Verify person list ordering and persistence. Confirm denied invalid requests reach authorization before binding. The assertions requiring a seeded staffing relationship remain covered by T4.

**Exit:** both person flows and their criterion-specific tests pass, including person-only missing and deletion cases. The only remaining red cases are those with explicit later dependencies.

## T4. Deliver year-scoped staffing, restrictive deletes and provider mappings

**Dependency:** T3. **Paths:** assignment Application files, `DeleteClassroom.cs`, assignment request and endpoint files, `CatalogEndpoints.cs`, `CatalogOpenApi.cs`, `CatalogProblemHandler.cs`, `ClassroomEndpoints.cs` and remaining feature branches of `SqlServerUnitOfWork.cs`. **Criteria:** TC-01, TC-02, TC-05–08, AC-01, AC-04, AC-09–AC-15.

- Implement year lookup, intersecting SQL predicates and projection through `Classroom.AcademicYearId`, with sort by encoded class code then both canonical UUIDs. Keep unknown/wrong-year filters empty for existing years. Bind both filters as arrays to reject repeated values at runtime, then expose one optional UUID parameter per filter in OpenAPI.
- Take the existing writer gate before all assignment write decisions and Classroom dependency checks. Enforce the approved year/classroom/catechist/pair lookup order. Remove only the requested pair. Preserve the existing absent parent behavior, publish Classroom DELETE `409`, and give `duplicate_assignment` its safe `409` envelope.
- Match provider `2627` to the pair PK and added assignment. Match `547` to the corresponding named FK and exact added assignment or deleted parent entry and return the correct field or `resource_in_use`. Map scoped tracked-row concurrency for assignment remove and protected Classroom delete. Preserve the original cancellation, lock/timeout, trigger and year/division mappings and the generic unexpected failure response.
- Run the staffing and shared parent behavior tests, provider mapping cases that inject a controlled independent SQL write during save, and existing Classroom/year/division cases. For the controlled races, use two hosts and scoped fixture interceptors. Pause the first transaction before commit, observe the waiting session, release it inside the five-second budget and release any pause during cleanup. Assert both serialization orders for each parent, one successful duplicate pairing, and final state through a fresh connection. Capture failed responses and durable preservation without exposing identifying values.
- **CL-01.** Pause one assignment POST after its SQL save and before commit with a test-host `SaveChangesInterceptor`. Signal when the save reaches that point, cancel the request, and release the pause in bounded cleanup. Await completion, confirm through an independent connection that the pair is absent, then retry the same write from another host and confirm one committed pair. The retry proves the writer gate was released.
- **CL-02.** In a disposable fixture database, create a first pairing and add a named test-only unique constraint on `CatechistId`. POST a distinct pairing for the same catechist and a second classroom. SQL Server must reject this added assignment with `2627` for the test constraint. Assert a safe `500 server_error`, the unchanged first pair, and no second pair through an independent connection. This complements the positive pair-key and FK mapping checks and preserves the existing year and division checks.

**Exit:** staffing rows respect year and pairing rules, both parents can be deleted after their last assignment is removed, and all scoped concurrency and provider claims have real SQL Server evidence. New HTTP and OpenAPI operations agree, including the Classroom DELETE conflict.

## T5. Verify request privacy, audit, restart and the full locked state

**Dependency:** T4. **Paths:** `Program.cs` and shared API error/metadata paths from T3–T4 if needed within approved scope. Verification uses the locked acceptance tests without editing them. **Criteria:** TC-01–08, AC-01–AC-15.

- Log the static `RouteEndpoint` template or `unmatched`. Retain method, status, elapsed time and trace ID. Verify structured log properties and safe problems across matched person/staffing requests and unmatched synthetic URLs. Ensure the problem and log surfaces omit raw paths, IDs, query and payload values, actor and token data, SQL and exception text.
- Complete audit readback and the provider upgrade/restart path. Compare SQL timestamps and authenticated actor audit for inserts into all three tables and creation-field preservation on person update. Create both types of person and a pairing against the upgraded existing classroom, then read data through a second host. Preserve the predecessor's rows, audit, trigger and foreign-key behavior and snapshot setting.
- Run and record the exact configured full command, check `CheckTestLock` before and after, and capture the tested paths, resulting file hashes, exit code, counts and safe outputs in `implementation-evidence.md`. The existing 197-test baseline provides the regression comparison. The full post-feature suite must include every approved new or edited test. Send the exact tested state for fresh independent Converge using the public API/migration review binding.

**Exit:** the full locked test command succeeds against the exact state sent for review. Any test change or expanded feature path returns to the applicable workflow stage before the run can support convergence.
