# Tasks — Backend operations follow-up

Baseline Git revision `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`. See `scope-baseline.json` for each original hash or explicit absence. Workflow state, specs, approvals, reports and the scoped test configuration in `workflow.project.json` are coordination records. Use exactly the configured runner and input roots for the Test lock.

| Sequence | Work | Criteria | Evidence |
|---|---|---|---|
| 1 | Author HTTP tests and focused runner. Extend exact migration and vocabulary expectations. Stop after observing expected red results and request independent QA lock approval. | AC-01–10, TC-01–07 | Red results attributable to missing behavior. Check test scope and planned exclusion of existing generated/test output. |
| 2 | Implement Access reset, retirement and membership operations with their problem mappings, pre-binding HTTPS guard and authorization guard. | AC-01–04, TC-01–02 | HTTP rejects a body that a matching HTTPS request attempts to bind, without any credential in the result or logs. Verify empty no-store HTTPS success, original credentials after rejection, effective grants, linked history, reservations, reset/session outcome, last-admin and revoked-actor interleavings. |
| 3 | Implement enrollment schema and path through the endpoint, application and catalog deletion dependencies. | AC-01, AC-05–07, AC-10, TC-03–05 | Migrate empty and existing databases, assert scoped reads and writes, repeat/transfer/withdraw, stale placement, concurrent uniqueness and bulk deletion. |
| 4 | Implement individual lesson update and shared QR time calculation safeguards. | AC-01, AC-08–10, TC-06–07 | Actual persisted times, QR availability, bounds, overlap, checked-in lesson rejection and both relevant commit orders. |
| 5 | Export OpenAPI and regenerate feature-owned client files in staging. Run the exact locked suite, relevant existing regression suites and the live contract check. | TC-01–07 | Cited outputs, expected canonical snapshot, final source hashes and verified test lock before and after. Return to Tasks if generation requires a path outside the authorized list. |
| 6 | Freeze evidence, capture the reviewed diff and send it to the distinct Converge chat. | AC-01–10, TC-01–07 | Independently reviewed scope, exact tested state, findings and closure result. |

The listed migration filenames reserve the first available December 30 migration identity. Generated paths include anticipated output names. Confirm actual additions after staged generation and record any path adjustments before copying them into the checkout.

As a privacy boundary, generated contract artifacts must contain no environment address, credential, enrollment records or audit data. Real database fixtures are isolated and removed by the test owners.

Staged Orval generation confirmed the page schema filename as `pageFilteredOfChildEnrollmentDto.ts`. The originally anticipated `childEnrollmentDtoPageFiltered.ts` was never created. The scoped path and baseline use the actual generated filename, confirmed absent at the baseline revision before copying.

```json workflow-scope
[
  "scripts/verify-backend-operations.mjs",
  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
  "src/EYMManagement.Api/Access/AccessRequests.cs",
  "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
  "src/EYMManagement.Api/Catalog/ChildEnrollments/ChildEnrollmentEndpoints.cs",
  "src/EYMManagement.Api/Catalog/ChildEnrollments/ChildEnrollmentRequests.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
  "src/EYMManagement.Api/Program.cs",
  "src/EYMManagement.Application/Access/AccessContracts.cs",
  "src/EYMManagement.Application/Access/AccessUseCases.cs",
  "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
  "src/EYMManagement.Application/Catalog/ChildEnrollments/ChildEnrollmentCommands.cs",
  "src/EYMManagement.Application/Catalog/ChildEnrollments/ChildEnrollmentContracts.cs",
  "src/EYMManagement.Application/Catalog/ChildEnrollments/ChildEnrollmentQueries.cs",
  "src/EYMManagement.Application/Catalog/Children/BulkDeleteChildren.cs",
  "src/EYMManagement.Application/Catalog/Children/DeleteChild.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/BulkDeleteClassrooms.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/DeleteClassroom.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
  "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceWindow.cs",
  "src/EYMManagement.Domain/Catalog/ChildEnrollments/ChildEnrollment.cs",
  "src/EYMManagement.Domain/Catalog/ChildEnrollments/ChildEnrollmentHistory.cs",
  "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonScheduleLesson.cs",
  "src/EYMManagement.Infrastructure/Access/AccessAccountStore.cs",
  "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
  "src/EYMManagement.Infrastructure/Access/AccessRoleStore.cs",
  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
  "src/EYMManagement.Infrastructure/Catalog/QrAttendance/SqlQrAttendanceReader.cs",
  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
  "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261230000000_AddChildEnrollments.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261230000000_AddChildEnrollments.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
  "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
  "src/EYMManagement.Web/openapi/v1.json",
  "src/EYMManagement.Web/src/services/generated/access/access.ts",
  "src/EYMManagement.Web/src/services/generated/child-enrollments/child-enrollments.ts",
  "src/EYMManagement.Web/src/services/generated/index.ts",
  "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
  "src/EYMManagement.Web/src/services/generated/models/childEnrollmentDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfChildEnrollmentDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/childEnrollmentTransferBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogChildEnrollmentsParams.ts",
  "src/EYMManagement.Web/src/services/generated/models/index.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonOccurrenceUpdateBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/resetPasswordBody.ts",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/AccessLifecycleTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/BackendOperationsOpenApiTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/ChildEnrollmentTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/LessonOccurrenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs"
]
```
