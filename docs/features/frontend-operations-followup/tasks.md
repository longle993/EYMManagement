# Tasks — Frontend operations follow-up

Use the exact [approved plan](plan.en.md), the [source analysis](analysis.md), and this scope. The path block is the maximum writable set for product, test, and test configuration work. Preserve the existing behavior of unrelated callers and all working-tree changes outside this scope. Workflow artifacts live separately in this feature directory.

## Verifiable units

| Unit and dependency | Deliverable | Criteria | Required behavior evidence |
|---|---|---|---|
| T1, first | Build server paging into Academic Years and Divisions. Add controlled picker paging with a showcase. Migrate classroom year/division options and hydrate selected references and visible labels by exact ID. | AC-01, TC-01, TC-10 | Initial and later requests are scoped to the requested page. Search invalidates earlier option requests. Current-year defaults and late-page authorized labels/selections are correct. |
| T2, after T1 | Add four fresh catalog detail/edit reads, the current-year indicator, and authorized count views. Remove list-row counts. Dispatch singleton or bulk deletes correctly and revalidate classroom scope before write. | AC-04–AC-06, TC-03–TC-04, TC-10 | A missing detail disables editing, a total greater than one is accurate without row count requests, a switched year prevents dispatch, and dependency conflicts leave target rows visible. |
| T3, after T1 and classroom detail from T2 | Page assignments in one verified year, expose the classroom entry, and replace supporting array loads with paged options and permitted exact-ID reads. | AC-01–AC-02, TC-01–TC-02, TC-10 | No assignment request precedes a verified year. Valid classroom context works with the year-view grant absent. URL search/sort obsolete values cause no server or page-local filtering. |
| T4, after T1/T2 and T7 registry | Build enrollment section and mount in both parent detail entries. Bind confirmations and mutations to active enrollment identities. | AC-07–AC-09, AC-18, TC-05, TC-10 | Duplicate enrollment is idempotent, stale transfer refreshes authorized results, withdrawal affects its exact enrollment, and restricted labels make no corresponding GET. |
| T5, after T1 and T7 registry | Add the month register, independent navigation permissions, paged schedule/catechist choices, and attendance writes. | AC-10–AC-12, AC-18, TC-06, TC-10 | Vietnam rollover sets the API month. Backfill preserves seconds and lesson date, duplicate errors keep records intact, and correction/delete target exact IDs. Create-only access issues no attendance view requests. |
| T6, backend occurrence API available | Add time-only edit on schedule detail rows, date-clamped QR bounds and a warning on normalized recurrence change. | AC-13–AC-14, TC-07 | Later eligible occurrence works after series start. Equality at cutoff closes editing. Existing attendance, cancellation and overlap yield safe feedback. Sibling times are preserved. |
| T7, registry can start first; picker depends on T1 | Register attendance/enrollment grants, page role and account pickers, add credential reset and access retirement/membership actions. Reverify after permission-affecting actions or end the originating session after self reset/retire. | AC-01, AC-03, AC-15–AC-18, TC-01, TC-08–TC-10 | Role beyond page one is reachable. A secret dispatch requires HTTPS, mismatches never reach the API, and confirmation excludes secrets. A stale response cannot restore access or close a replacement login. Built-in/last-administrator conflicts preserve current state. |

## Test and integration procedure

1. Preserve and record the initial state by [baseline manifest](baseline-paths.json). The related protected copy is in the ignored `.artifacts/frontend-operations-followup-before` directory. Generated clients, backend files, and other changed workflow records are read-only dependencies.
2. After independent Checklist approval, extend the named integration suites and any needed unit cases. Prefer existing browser and component fixtures, exercising navigation, network arguments, outcomes, and failures. Record wanted red results with exit code and reason. Run the existing suites to distinguish baseline failures.
3. Register `pnpm --dir src/EYMManagement.Web test:acceptance` and its feature-scoped lock paths in `workflow.project.json` during Test. Retain the existing backend feature's entries. The command uses Node 22.22.2 and pnpm 10.32.1, and the Windows shell must expose both on PATH. Use corresponding secure test fixtures for password success. Keep test-only tools and secret values out of the report.
4. After QA approves that exact baseline and the coordinator records the lock, implement in dependency order. Run the locked command and `pnpm --dir src/EYMManagement.Web verify`. Capture the exact tested-change snapshot and results. Any test changes after locking return to QA.
5. Pass the resulting diff and runtime evidence to a second fresh project chat for Converge. Publication is a later authorized action.

## Checklist coverage additions

| Finding | Owner and suite | Required observable outcome |
|---|---|---|
| Q-01 | T5, `tests/e2e/catechist-attendance.spec.ts` | With two eligible QR lesson candidates and synthetic camera or scan data, select the second option in the existing QR workspace. Complete the existing check-in interaction and assert the selected schedule ID and lesson date in the exact scan route and confirmed check-in feedback. Workbook template regressions remain in the existing classroom and child browser suites. |
| Q-02 | T5, `tests/e2e/catechist-attendance.spec.ts` | Create check-ins for the same catechist and generated lesson at two different seconds within one minute. Both appear and open independently by their own record ID. Repeating either exact second returns a duplicate, gives safe feedback, and leaves both rows intact. |
| Q-03 | T6, `tests/e2e/attendance-schedules.spec.ts` or `tests/component/attendance-schedules-workspace.test.tsx` | Hold the clock after the proposed QR opening but before the stored opening. Attempt the edit and assert it cannot change persisted hours. In a separate allowed series update change the name, note or allowances without changing recurrence. Confirm the write without a replacement warning, reopen the dated detail, and assert the time override is preserved. |
| Q-04 | T7, `tests/e2e/access-redirect.spec.ts` and `tests/e2e/access-admin.spec.ts` under the locked acceptance command | Use a Playwright-routed HTTPS origin for the web app with same-origin assets served by the test Vite server and synthetic API replies. Assert HTTPS at the browser before the first reset call and exercise the real form and Fetch transport. Confirm an exact synthetic reset sends one request, receives 204 and clears both inputs. Assert the synthetic password is absent from the success text, visible errors, URL, storage and captured browser console. Return 307/308 to a receiver and assert it receives no request, feedback stays generic, and the write is not replayed. Assert the same UI on HTTP blocks dispatch. On the isolated Development backend, run the existing Backend Operations Follow-up verification suite against disposable users to prove old target bearer/refresh fail and a new sign-in with the replacement credential works. Keep actual secrets out of evidence. |
| Q-05 | T4, `tests/e2e/child-enrollments.spec.ts` | With a stateful fixture, apply a transfer server-side, abort its response after dispatch and hold the refresh. Confirm user-visible unconfirmed outcome feedback, no optimistic success, and no second write while revalidating. Release the refresh and assert the replacement appears in the correct views with the stale selection removed before another action becomes available. |

## Authorized paths

<!-- Generated exact file inventory follows from the initial checkout and planned file additions. -->


```json workflow-scope
[
  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearDetailDialog.tsx",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsDemoService.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsListQuery.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsLiveService.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsSchema.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
  "src/EYMManagement.Web/src/features/academic-years/index.ts",
  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
  "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
  "src/EYMManagement.Web/src/features/access/AccessProvider.tsx",
  "src/EYMManagement.Web/src/features/access/AccountCatechistDialog.tsx",
  "src/EYMManagement.Web/src/features/access/AccountCreateDialog.tsx",
  "src/EYMManagement.Web/src/features/access/AccountsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/access/AssignRoleDialog.tsx",
  "src/EYMManagement.Web/src/features/access/LoginPage.tsx",
  "src/EYMManagement.Web/src/features/access/ResetPasswordDialog.tsx",
  "src/EYMManagement.Web/src/features/access/RoleCreateDialog.tsx",
  "src/EYMManagement.Web/src/features/access/RolePermissionsPanel.tsx",
  "src/EYMManagement.Web/src/features/access/RolesWorkspace.tsx",
  "src/EYMManagement.Web/src/features/access/accessSchema.ts",
  "src/EYMManagement.Web/src/features/access/accessService.ts",
  "src/EYMManagement.Web/src/features/access/accessSession.ts",
  "src/EYMManagement.Web/src/features/access/accessTypes.ts",
  "src/EYMManagement.Web/src/features/access/accountLinkGuard.ts",
  "src/EYMManagement.Web/src/features/access/browserSessionCoordinator.ts",
  "src/EYMManagement.Web/src/features/access/index.ts",
  "src/EYMManagement.Web/src/features/access/permissions.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleDetailDialog.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/LessonOccurrenceEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleListQuery.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleQueryKeys.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesDemoService.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/index.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/scheduleRecurrence.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentListQuery.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentQueryKeys.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentSchema.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentTypes.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsDemoService.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsLiveService.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/index.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/useCatechistAssignmentsController.ts",
  "src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceQuery.ts",
  "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceService.ts",
  "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceTime.ts",
  "src/EYMManagement.Web/src/features/catechist-attendance/index.ts",
  "src/EYMManagement.Web/src/features/catechists/CatechistEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/catechists/CatechistImportDialog.tsx",
  "src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechists/catechistsDemoService.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsListQuery.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsLiveService.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsSchema.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsTypes.ts",
  "src/EYMManagement.Web/src/features/catechists/index.ts",
  "src/EYMManagement.Web/src/features/catechists/useCatechistsController.ts",
  "src/EYMManagement.Web/src/features/child-enrollments/ChildEnrollmentsPanel.tsx",
  "src/EYMManagement.Web/src/features/child-enrollments/childEnrollmentsService.ts",
  "src/EYMManagement.Web/src/features/child-enrollments/index.ts",
  "src/EYMManagement.Web/src/features/child-enrollments/useChildEnrollments.ts",
  "src/EYMManagement.Web/src/features/children/ChildDateFilters.tsx",
  "src/EYMManagement.Web/src/features/children/ChildDetailDialog.tsx",
  "src/EYMManagement.Web/src/features/children/ChildEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/children/ChildImportDialog.tsx",
  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
  "src/EYMManagement.Web/src/features/children/childrenContractService.ts",
  "src/EYMManagement.Web/src/features/children/childrenDemoService.ts",
  "src/EYMManagement.Web/src/features/children/childrenListQuery.ts",
  "src/EYMManagement.Web/src/features/children/childrenLiveService.ts",
  "src/EYMManagement.Web/src/features/children/childrenQueryKeys.ts",
  "src/EYMManagement.Web/src/features/children/childrenSchema.ts",
  "src/EYMManagement.Web/src/features/children/childrenTypes.ts",
  "src/EYMManagement.Web/src/features/children/index.ts",
  "src/EYMManagement.Web/src/features/children/useChildrenController.ts",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomDetailDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomImportDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/classrooms/classroomsDemoService.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsListQuery.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsLiveService.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsSchema.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsTypes.ts",
  "src/EYMManagement.Web/src/features/classrooms/index.ts",
  "src/EYMManagement.Web/src/features/classrooms/useClassroomsController.ts",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/index.ts",
  "src/EYMManagement.Web/src/features/divisions/DivisionDetailDialog.tsx",
  "src/EYMManagement.Web/src/features/divisions/DivisionEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/divisions/divisionListQuery.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionQueryKeys.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionSchema.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionTypes.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionsDemoService.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionsLiveService.ts",
  "src/EYMManagement.Web/src/features/divisions/index.ts",
  "src/EYMManagement.Web/src/features/divisions/useDivisionsController.ts",
  "src/EYMManagement.Web/src/hooks/usePagedOptions.ts",
  "src/EYMManagement.Web/src/pages/CatechistAttendancePage.tsx",
  "src/EYMManagement.Web/src/pages/DashboardPage.tsx",
  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
  "src/EYMManagement.Web/src/routes/index.tsx",
  "src/EYMManagement.Web/src/services/http.ts",
  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/admin-accounts.test.tsx",
  "src/EYMManagement.Web/tests/component/admin-roles.test.tsx",
  "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/catechist-assignments-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/catechist-attendance-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/catechists-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/child-enrollments.test.tsx",
  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/classrooms-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/component/divisions-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/select-field.test.tsx",
  "src/EYMManagement.Web/tests/e2e/academic-years.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-auth.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-redirect.spec.ts",
  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechist-attendance.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechists.spec.ts",
  "src/EYMManagement.Web/tests/e2e/child-enrollments.spec.ts",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
  "src/EYMManagement.Web/tests/e2e/divisions.spec.ts",
  "src/EYMManagement.Web/tests/e2e/frontend-operations-followup.spec.ts",
  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts",
  "src/EYMManagement.Web/tests/e2e/year-read-scope.spec.ts",
  "src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts",
  "src/EYMManagement.Web/tests/fixtures/browser.ts",
  "src/EYMManagement.Web/tests/fixtures/render.tsx",
  "src/EYMManagement.Web/tests/unit/access-service.test.ts",
  "src/EYMManagement.Web/tests/unit/access-session.test.ts",
  "src/EYMManagement.Web/tests/unit/catechist-attendance.test.ts",
  "src/EYMManagement.Web/tests/unit/year-read-scope.test.ts",
  "workflow.project.json"
]
```
