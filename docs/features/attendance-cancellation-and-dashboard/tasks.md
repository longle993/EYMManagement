# Verifiable units

All units use the exact paths in the scope below, grouped by the path table in plan.en.md. No migration, role assignment, current-year mutation outside fixtures or publication. Only the feature-specific command and scopes may be added to workflow.project.json.

1. After independent Checklist and affected QA decisions, capture expected red and existing green evidence for each unit. Configure scripts/verify-attendance-cancellation.mjs to run the plan's focused projects, web component tests and Overview browser checks sequentially. Use RosterTests for filtered division cases with its real fixture. Reuse DivisionTests and CurrentAcademicYearTests unchanged. Protect dependencies and the runner. Require QA approval and CheckTestLock before fixes.
2. AC-01/02/03, TC-01/02/03. Implement cancellation and list projection in the schedule API, application and store paths. Verify schedule lifecycle, last override, gap, same-instant cutoff, retained roster and both check-in orderings in LessonScheduleLifecycleTests and RosterTests. Keep edit restrictions.
3. AC-05/06, TC-05. Add registration context and guarded write plus division query in the approved API, application and persistence paths. Test create-only and denied actors, mode grants, filtered and unfiltered reads, stale context rollback and legacy roster paths. Regenerate approved OpenAPI and clients once after steps 2 and 3. Check drift and adapt all division callers.
4. AC-04, TC-04. Implement explicit edit selection and invalidation in academic-years. Include a direct SQL HTTP regression in RosterTests in the focused runner. With A current and B eligible, a viewer without UPDATE sends a valid PUT of B with isCurrent true. Require 403 forbidden, then read back as an authorized actor and assert A is still the sole current year and B is unchanged. Confirm an authorized switch succeeds as a positive control. Verify omitted versus selected flag, permissions, and refreshed status with component and existing API tests.
5. AC-01/02/05/06, TC-01/02/05. Use the generated context and deadline in attendance-schedules and handle allowlisted problems. Verify desktop and compact actions, stale responses, hidden selector, retry, refresh and preserved editing via component fixtures and applicable live registration checks.
6. AC-07/08, TC-06. Reproduce eligibility and missing year separately using DashboardTests and the Overview browser fixture. Change only the two dashboard web paths for the approved states. Return to Plan on server defect. Check role denial, order, selection, retry and missing widget data.
7. Run affected lint, typecheck, drift and the exact locked command on a fingerprinted snapshot. Verify the lock again and hand off the baseline diff to independent Converge. Preserve pre-existing edits on rollback.

8. Approved regression recovery. Within the existing QR candidate browser test, scope the duplicate accessible button name to the workspace. Preserve its candidate choice and scan assertions. Include the targeted replay and updated fingerprints in independent QA.

9. Approved live QR regression recovery. Scope the scanner action to the workspace. Seed one current academic year in the existing disposable registration fixture. Keep the permission, camera and persisted recurrence assertions. Capture the dedicated QR browser result.

10. Approved legacy cutoff assertion. In the existing attendance contract test, remove the final check-in at session start as before, advance the fixture clock to the persisted 11:00 session end, and assert the approved 409 lesson_schedule_ended response. Preserve all prior attendance and catechist protection assertions. Recheck all affected test locks.

11. Stabilize the existing QR PDF clipboard verification after repeat failures. Bring the PDF tab to the foreground and reissue the existing copy on each poll, preserving the exact QR payload and text assertions. This is a test-fixture-only recovery under the user's instruction to complete without further questions. Recheck the affected owner locks.

```json workflow-scope
[
  "scripts/verify-attendance-cancellation.mjs",
  "src/EYMManagement.Api/Catalog/Divisions/DivisionEndpoints.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
  "src/EYMManagement.Application/Catalog/Divisions/ListDivisions.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleQueries.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
  "src/EYMManagement.Application/Catalog/Reports/AttendanceRoster.cs",
  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
  "src/EYMManagement.Web/openapi/v1.json",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsLiveService.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsSchema.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleQueryKeys.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsLiveService.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsLiveService.ts",
  "src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx",
  "src/EYMManagement.Web/src/features/dashboard/dashboardLiveService.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionsLiveService.ts",
  "src/EYMManagement.Web/src/services/generated/divisions/divisions.ts",
  "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogDivisionsParams.ts",
  "src/EYMManagement.Web/src/services/generated/models/index.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleDetail.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleRegistrationContext.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleSummary.ts",
  "src/EYMManagement.Web/src/services/http.ts",
  "src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts",
  "src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts",
  "src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts",
  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechist-attendance.spec.ts",
  "src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/DashboardTests.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/RosterTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleLifecycleTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs",
  "workflow.project.json"
]
```
