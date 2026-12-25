# Tasks — Lesson scheduling

**Status:** Resumed after the user authorized an independent scheduling test scope. The coordinator owns routing and baseline capture. The existing English Plan approval and the independent verifier design review are recorded separately. Test still follows the independent Checklist and feature QA gates. [Analysis](analysis.md) · [Approved plan](plan.en.md)

## Sequence and checks

| Unit | Dependencies and files | Exit evidence |
|---|---|---|
| 1. Establish the isolated lock scope | Workflow owner adds exact feature selection to `Verify-Workflow.ps1`, configures the dedicated project in `workflow.project.json`, and documents selection in `workflow/README.md`. The coordinator captures original SHA-256 or absence for every authorized file at baseline `49b0117995018aa88fd7ccf42d583bd6f462d0c9`, using the committed baseline for the workflow changes. The dedicated project lives outside the predecessor project's compilation root and links its existing `CatalogApiFactory.cs` as a read-only input. | Pass regression checks for workflow scope selection and verify all four predecessor lock fingerprints without executing their application tests. Freeze the exact workflow configuration and the Checklist handoff. |
| 2. Checklist and Test | Checklist uses its own fresh project chat. After it passes, author the scheduling cases and scheduling fixture in `tests/EYMManagement.Api.LessonScheduling.Tests`. Coverage includes clean and upgraded SQL Server startup, the new migration and the four vocabulary pairs with no automatic grants. The feature lock covers the dedicated directory, `Directory.Build.props`, `global.json`, and the linked shared factory. | Record the exact feature-only red execution and its expected cause. The independent QA gate approves the new feature lock. Existing migration and permission tests stay outside the edit and run scope. |
| 3. Rule, API and permission vocabulary | After the QA lock, add recurrence and lifecycle types, application contracts and MediatR handlers, bind five routes, and add exact grant pairs and scheduling problems. Reuse paging validation and the Vietnam zone. | Build, verify scheduling validation, permission and route cases through the feature filter as their dependencies come online. Covers AC-01–08. |
| 4. Add persistence and write serialization | Configure the isolated model, additive migration, snapshot and SQL store. Route all scheduling writers through the feature lock. Use audited parent writes, transaction-enlisted batches and single-statement reads. | Run EF pending-model validation and the feature tests for fresh/upgrade migrations, rollback, concurrency and lifecycle. Covers AC-02–13. |
| 5. Verify and Converge | Check approvals and the QA lock before and after the implementation run. Store the tested snapshot, commands and exit/output evidence. Send the frozen handoff to an independent reviewer in a separate fresh project chat. | Exact feature-filter green evidence and passing independent Converge. If any protected inputs changed again, return to the affected QA gates before using revised results. |

Selected feature-only command:

```powershell
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
```

Existing predecessor locks remain current with their original inventories. Check their fingerprints after selecting the new feature scope and again after test authoring. The feature implementation evidence should disclose the old suites' known current-head migration and vocabulary assumptions. The dedicated suite provides migration and startup verification under the authorized scope.

## Candidate implementation and new-test paths

These are the exact paths for baseline capture. `Directory.Build.props`, `global.json`, and the linked `Acceptance/CatalogApiFactory.cs` are read-only lock inputs. Use migration ID `20261221000000_AddLessonSchedules`; update the scope before generation if the ID is no longer available.

```json workflow-scope
[
  "workflow.project.json",
  "workflow/scripts/Verify-Workflow.ps1",
  "workflow/README.md",
  "tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulingFixture.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleContractTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleLifecycleTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleConcurrencyTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
  "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonRecurrence.cs",
  "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonSchedule.cs",
  "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonScheduleLesson.cs",
  "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
  "src/EYMManagement.Application/Catalog/CatalogVietnamTime.cs",
  "src/EYMManagement.Application/Catalog/PersonValidationRules.cs",
  "src/EYMManagement.Application/Catalog/Contracts/CatalogErrors.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleQueries.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
  "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/LessonScheduleModel.cs",
  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
  "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
  "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261221000000_AddLessonSchedules.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261221000000_AddLessonSchedules.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs"
]
```
