# Implementation tasks for the current academic year

[Impact analysis](analysis.md) · [Approved plan](plan.en.md) · [Baseline manifest](baseline.json)

Use the exact paths below and allocate migration `20261227000000_AddCurrentAcademicYear` after the verified migration tip. Capture a new baseline and revisit scope approval if the implementation base or the migration identity changes. Assign source and test code to Gemini Neon Medium. Use the Codex profile for coordination and review.

| Unit | Depends on | Criteria | Verifiable result |
| --- | --- | --- | --- |
| 1. Freeze tests | Independent Checklist pass and approval from the owners of any affected test locks | AC-01–AC-12, TC-01–TC-08 | Author HTTP and provider tests in the named new files. Preserve the two historical migration checks and extend their expected coverage for the new migration under QA authorization. Run the configured acceptance suite against the feature-absent base and identify expected red cases. Report existing green behavior separately. Include the pagination and lesson scheduling checks from the plan. Obtain independent QA preview and lock approval for the exact test state. |
| 2. Add the flag and implement designation writes | Unit 1 and valid QA test lock | AC-01–AC-05, AC-10, AC-11 · TC-02–TC-04, TC-06–TC-08 | Add provider mapping and migration artifacts. Keep the existing database writer gate, check grants under the gate for true writes, flush the previous year's tracked change first, and commit both saves together. Run provider migration and database-state tests plus protected lifecycle scenarios. |
| 3. Publish the lookup and existing DTO extension | Unit 2 | AC-02, AC-03, AC-06–AC-12 · TC-01–TC-05, TC-07 | Expose the current route, body input, response field and catalog problems. Reuse the existing explicit-ID related reads and verify the end-to-end handoff of the selected ID. Exercise independent permissions and existing OpenAPI behavior. |
| 4. Verify and hand off | Units 2–3 | AC-01–AC-12, TC-01–TC-08 | Check the saved lock before and after the implementation and report the tested snapshot. Run the locked command and the approved separate verification commands. Produce implementation evidence for the separate fresh Converge review. |

## Test lock scope and write authorization

- The exact locked command is the existing default `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`. The `current-academic-year` test-path override in `workflow.project.json` includes `global.json`, `Directory.Build.props`, the complete API test project directory, and the complete lesson-scheduling and pagination test project directories. The complete API scope includes its project file, Acceptance fixtures, and WebAccess tests that the unfiltered command executes.
- At Test and final verification use the same snapshot for the locked command and the separate `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts` and `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` runs. Record exit results and check the full feature lock before and after implementation. Make the approved provider and expected-red checks part of the Test evidence.
- Prepare the historical lock reconciliation first. All three new `CurrentAcademicYear*Tests.cs` files under the API acceptance tree and the modification of `PersistenceTests.cs` affect each of `jwt-identity`, `excel-import-export`, `catechist-classroom-excel`, and `catalog-excel-openapi-followup`. The modification of `LessonSchedulePersistenceTests.cs` affects `lesson-scheduling`. Get QA pre-write authorization and record the exact affected paths and reason for each prior lock before any of those additions or edits.
- After authorized test authoring and execution, route the exact historical replacement candidates and the new feature candidate to independent QA. Only QA may approve a new or replacement lock. Preserve prior approval and lock records in the workflow histories.
- Existing role and security infrastructure, related read entry points and the shared test host are read-only dependencies. The approved test commands already reach those paths through the real API.

## Authorized scope

```json workflow-scope
[
  "src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs",
  "src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearRequests.cs",
  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/AcademicYearDto.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/AcademicYearRules.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/CreateAcademicYear.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/DeleteAcademicYear.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/GetAcademicYear.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/GetCurrentAcademicYear.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/ListAcademicYears.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/UpdateAcademicYear.cs",
  "src/EYMManagement.Domain/Catalog/AcademicYears/AcademicYear.cs",
  "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddCurrentAcademicYear.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddCurrentAcademicYear.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearConcurrencyTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearMigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
  "workflow.project.json"
]
```

