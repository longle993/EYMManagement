# Catalog pagination implementation plan

## Scope and ownership

Implement [the approved English business spec](spec.business.en.md) in Standard mode. Codex GPT-6.2 Sol Medium owns the specification, plan, tests and independent review. Cursor Grok 4.7 Medium owns production changes. The current checkout contains pre-existing identity and workflow edits that the paged routes must build on. Use the shared checkout and preserve those edits. The additive design uses the existing persistence and permission contracts and does not require a separate Plan approval.

## Design

1. Put `PageFiltered<T>` and the validated page arguments in Application. The result carries `IReadOnlyList<T> Items`, `int Page`, `int PageSize`, and `long TotalCount`. Derive the offset using `long` arithmetic before converting the validated value to `int` for EF Core. Use the catalog problem conventions for binding and range errors. (AC-01, AC-04)
2. Add a paged operation to `ICatalogRepository<TEntity>` and its SQL Server implementation. Reuse each existing handler's predicate, projection, and ordering across list and page operations. Count the filtered query with `LongCountAsync(ct)` and apply `Skip(offset).Take(pageSize)` to the ordered `IQueryable` before materialization. Use the existing SQL Server exception mapper for both queries and await them sequentially. Keep assignment year lookup before the list read. These are ordinary reads with the existing consistency model. (AC-01–AC-03)
3. Extend the six endpoint groups with typed `GET /paged` handlers and the identical collection view permission. Use explicit query parameter sources and strongly typed responses. Reuse filter parsing and keep UUID metadata for the two filtered collections. Document the page inputs, limits, and result envelope in the API README. (AC-01, AC-03–AC-05)

## Tests and order

1. Codex adds the pagination test project to the solution. It targets the existing .NET 10/xUnit/LocalDB stack and links the existing test host as read-only source. The original test project, command, configured paths, and fixture files stay intact. The 2026-12-14 intake lock check passed for `identity-role-permissions`. It reported pre-existing scope or content drift for `academic-years-classrooms` and `children-and-catechists`. Their historical lock records will be preserved.
2. Author wire-level tests for all six default and legacy shapes, page boundaries and exact tied order, filter intersections and their counts, malformed and overflow input, view permissions, and the generated OpenAPI schema. Verify the missing routes cause the intended new-suite failures. (AC-01–AC-05)
3. Cursor implements the approved routes and SQL query path. Verify the new suite and run the configured original regression suite separately. Recheck the current identity lock. Review the allowed diff independently and verify the English spec, exact build snapshot, and results with `CheckClosure`. (AC-01–AC-05)

New test command: `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts`. The configured existing suite remains `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`.

Rollback consists of removing the new read-only routes, paging types and query methods, tests, and documentation. No schema change is required.

```json workflow-scope
[
  "EYMManagement.sln",
  "src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs",
  "src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentEndpoints.cs",
  "src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentRequests.cs",
  "src/EYMManagement.Api/Catalog/Catechists/CatechistEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Classrooms/ClassroomEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Classrooms/ClassroomRequests.cs",
  "src/EYMManagement.Api/Catalog/Divisions/DivisionEndpoints.cs",
  "src/EYMManagement.Api/Catalog/CatalogPageRequest.cs",
  "src/EYMManagement.Api/README.md",
  "src/EYMManagement.Application/Catalog/AcademicYears/ListAcademicYears.cs",
  "src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs",
  "src/EYMManagement.Application/Catalog/Catechists/ListCatechists.cs",
  "src/EYMManagement.Application/Catalog/Children/ListChildren.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/ListClassrooms.cs",
  "src/EYMManagement.Application/Catalog/Contracts/ICatalogRepository.cs",
  "src/EYMManagement.Application/Catalog/Contracts/PageFiltered.cs",
  "src/EYMManagement.Application/Catalog/Divisions/ListDivisions.cs",
  "src/EYMManagement.Infrastructure/Persistence/CatalogRepository.cs",
  "tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj",
  "tests/EYMManagement.Api.Pagination.Tests/CatalogPaginationTests.cs"
]
```
