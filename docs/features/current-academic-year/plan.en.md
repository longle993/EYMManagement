# Implementation plan — current academic year

[Approved business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md)

## Approach

Implement the flag and filtered unique index within the existing academic-year backend. The independent design comparison favored a singleton settings row for its single tracked save and foreign-key protection against direct SQL deletion. Use the flag because normal year projections remain direct, the existing repository and audit flow cover both modified years, and the catalog needs no new settings entity. In exchange, a switch between different years uses two ordered flushes, and the supported deletion guard lives in the application. Carry forward the singleton proposal's verification of select/delete ordering, committed state across restarts, and fresh and upgrade migration cases.

| Change | Expected locations | Contracts |
| --- | --- | --- |
| Add the persisted flag and migration | `src/EYMManagement.Domain/Catalog/AcademicYears/AcademicYear.cs`, `src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs` and new migration, designer and snapshot under `Persistence/Migrations`. Reuse tracked saves. | TC-06, TC-08 |
| Add the query, projection and write rules | `src/EYMManagement.Application/Catalog/AcademicYears`. Use the current predicate in the new lookup and one DTO mapping for year reads and save results. Keep the replacement sequence and guards in the academic-year handlers and rules. Reuse `ICatalogRepository<AcademicYear>`, `IUnitOfWork` and existing Access contracts. | TC-01–TC-04, TC-06–TC-08 |
| Update request bindings and route contract | `src/EYMManagement.Api/Catalog/AcademicYears` and `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs`. Declare route, binding, permissions and problem responses. | TC-01–TC-04, TC-07 |
| Verify the existing related reads | Source confirmed in `ClassroomEndpoints`, `ClassroomListing`, `CatalogWorkbookExportEndpoints`, `ClassroomWorkbookExportReader` and `CatechistAssignmentListing`. Exercise the current ID and other explicit IDs through the existing entry points. | TC-05 |

The implementation base's migration tip determines the new migration's position. At Plan revision `a6de67c`, that tip is `20261221000000_AddLessonSchedules`. Confirm it again before freezing migration tests and generating the migration on the implementation base. The Identity model already contains unique filtered indexes. Verify this migration and the subsequent academic-year writes through the actual SQL Server provider and app connection setup.

## Test strategy

Use the existing isolated SQL Server LocalDB fixtures with the normal HTTP routes and authentication. Use independent request scopes or app hosts for concurrency and actual persisted reads. Use scoped test interceptors or transaction barriers to control order, with waits bounded by the writer-gate budget. Check final state through a fresh scope or restarted host after transaction release.

| Business criteria | Evidence |
| --- | --- |
| AC-01, AC-09 | Run startup against a fresh database and against a database migrated to the chosen predecessor with existing years, classrooms, assignments and audit values. Check schema and actual index enforcement, preserved data and relationships, false flags, 404 with the missing-selection code, and a usable full catalog. |
| AC-02, AC-03, AC-05 | Verify selection on POST and PUT, both list DTO projections, detail and current responses, all nullable input cases and legacy omission, same-year selection, and persistence across a calendar change and restart. Refuse clearing and deleting the selected year. After replacement check deletion with and without dependent classrooms. |
| AC-04, AC-05 | Test switches into both new and existing targets. With a prior year selected, observe A from a separate read between flushes, then B after release and restart. Inject failure after the old-row flush and before commit, checking flags, target details or absence, and preserved audit data. Verify successful audit changes for each modified row. Race two selections under controlled ordering and test both orders of selecting and deleting an ordinary year. Check both responses and the sole committed selection after each race. |
| AC-06, AC-07, AC-08, AC-12 | Cover current, historical, and previously resolved IDs in classroom list and page, workbook export, and assignment list and page. Check room and assignment identities, filtered page totals, actual workbook contents, empty and invalid cases, and omitted classroom year behavior. Look up B again after switching and show a previously fetched A ID still reads A. |
| AC-10 | Exercise unauthenticated, create-only, update-only, both-grant, and independent view and export cases. Revoke a required grant after the route authorization but before transaction acquisition, then check 403 and persisted selection. |
| AC-11 | Verify that a switch preserves recorded ownership and global and date-scoped reads. Reuse existing classroom, assignment, import, and lesson scheduling tests for their established behavior and add targeted switch coverage where needed. |

The following are planned commands. The API acceptance suite is the configured Hard test command for this feature. Pagination and lesson scheduling are separate verification scopes.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
```

### Migration test prerequisites

- The acceptance suite's `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` defines `CatalogMigrations` for several classes. Keep the existing ordered history expectations and include the new migration. Make its test identity stable before locking tests without reserving a migration timestamp during Plan.
- `tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs` currently expects the lesson migration and its predecessor to be the last two entries. Keep their actual adjacency and the existing lesson schema and grant checks while permitting later migrations.
- Both files are covered by existing QA locks. Four older acceptance-root locks and the lesson lock were reported stale against their business approvals. The coordinator found that LF normalization matches most of the affected approval fingerprints, with a remaining mismatch for the Excel OpenAPI follow-up. Leave those inputs and records intact. The coordinator and QA must resolve the stale approvals and authorize or replace the affected test locks before edits to protected tests.

## Stage gates

This Plan candidate defines design and verification scope. The coordinator obtains approval of these exact English artifacts from an independent Tech Lead and presents the approved candidate for the requested user review. Continue through Analyze, Tasks, the independent Checklist and QA test lock before implementation. Record the actual test command, checked revision or snapshot, and results through Test, Implement, and the independent Hard Converge review.
