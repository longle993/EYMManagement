# Divisions, catechist assignments, and attendance schedules implementation plan

[Approved English business spec](spec.business.en.md) · [Business approval](approval-business.json) · [Technical spec](spec.technical.en.md)

**Goal** — Add Ngành, Phân công giáo lý viên, and Đăng ký lịch điểm danh to the existing EYM workspace.

**Architecture** — Build route-owned features with public entry points and assemble their in-memory services in `DemoDataContext`. Reuse the existing shell, table, pagination, URL state and dialog patterns. Resolve shared labels from stable IDs at read time and enforce reference checks at service mutation boundaries.

**Stack** — React, TypeScript, TanStack Query/Table, React Hook Form, Zod, Vitest, Playwright.

## Build ownership and starting point

- Gemini Neon Medium on Antigravity owns test and application code authoring and all subsequent fixes. Codex coordinates and independently reviews the implementation and reruns verification. Preserve the exact English approval and authorized paths below.
- Build from the current frontend-foundation working tree at Git base `8120155`. The tree already includes uncommitted catalog work required by this feature. Save an authorized-scope baseline before dispatch. Compare the actual before and after bytes, including new files. Preserve unrelated changes.
- Standard scope remains a reversible client-side demonstration. Service guards cover demo references inside one provider instance. Backend contracts, persistence, access control, and generated clients stay outside the scope. Current frontend source was checked directly where the existing Graphify index lacked the latest catalog symbols.
- Existing saved locks cover backend test scopes. Review affected locks again before editing tests if the checkout changes. Use the installed pinned Node 22.22.2 and pnpm 10.32.1 through Corepack as needed. Run the following commands from `src/EYMManagement.Web`.

## 1. Divisions and shared actions (AC-01, AC-02; TC-01, TC-02)

- [ ] Add division service tests for `" ấu nhi "` versus `"Ấu nhi"`, self-update, accent-insensitive search, live classroom counts, and protected versus empty deletion. Exercise rename propagation and create/delete options across routes in the component and browser tests.
- [ ] Run `pnpm exec vitest run tests/unit/divisions-demo-service.test.ts` and capture the expected missing behavior.
- [ ] Add `src/features/divisions/`, `seedDivisions.ts`, and the page wrapper. Seed stable IDs for the four existing names plus Chiên con. Apply trimmed required length 100 and case-insensitive uniqueness. Compute classroom counts at read time and check before delete. Use by-ID labels in list rows, options and Dashboard; keep a compatibility mapping at demo service boundaries for fixtures/callers that supply old names and preserve existing seeded rows, imports, sort behavior and bookmarked division filters. Resolve a child reference to a removed empty division without silently reassigning the child or making the list unusable.
- [ ] Connect the store in `DemoDataContext`. Invalidate affected division, classroom, child and Dashboard projections after mutation. Ensure classroom create, edit, import and delete update division counts. Add the `Danh mục` route and workspace with required name column, hideable count, sorting, search, URL state, confirmation and no Excel actions.
- [ ] Extend existing table actions to allow omitted handlers and a selection-sensitive action slot for schedules. Retain existing action ordering, keyboard access and enablement when all existing handlers are provided. Run `pnpm exec vitest run tests/unit/divisions-demo-service.test.ts tests/component/divisions-workspace.test.tsx tests/component/data-table.test.tsx tests/component/children-workspace.test.tsx tests/component/classrooms-workspace.test.tsx`.

## 2. Catechist assignments and relationship guards (AC-01, AC-03, AC-04; TC-01, TC-03)

- [ ] Add tests for an unknown year/class/catechist, year/class mismatch, duplicate pair, two catechists in one class, one catechist in multiple classes, and delete refusal until the last relevant assignment is removed. Assert each failed mutation leaves existing records intact.
- [ ] Run `pnpm exec vitest run tests/unit/catechist-assignments-demo-service.test.ts` and confirm expected failure.
- [ ] Add feature and seeded assignments keyed by classroom and catechist IDs. Derive year and display names from referenced records. Before create, validate reference existence, year membership and pair uniqueness. Inject live assignment counts into the classroom and catechist services; check them before any deletion and show the spec error inside existing confirmation dialogs.
- [ ] Add the thin page and `Quản lý` route. Use the shared table and URL state for search, year, class, catechist, sort and paging. Recompute eligible classrooms when year changes and clear an incompatible class in the form and list filters. Project updated reference labels through query invalidation. Present add and confirmed removal with single-row selection.
- [ ] Run `pnpm exec vitest run tests/unit/catechist-assignments-demo-service.test.ts tests/component/catechist-assignments-workspace.test.tsx` and `pnpm exec playwright test tests/e2e/catechist-assignments.spec.ts`. Verify filter restore and delete refusal → unassign → delete success.

## 3. Schedule rules and lifecycle (AC-05, AC-06, AC-07; TC-04)

- [ ] Write deterministic service tests using an injected clock. Cover inclusive weekday expansion, one-day and zero-match ranges, invalid/reversed dates or hours, integral nonnegative allowances, cutoff equality, first session in the past, self-edit, partial/identical/contained collision, touching endpoints, cancellation and reuse of a released slot. Assert rejected writes preserve the original schedule/session list and metadata-only edits preserve the sessions.
- [ ] Run `pnpm exec vitest run tests/unit/attendance-schedules-demo-service.test.ts` and confirm expected failure.
- [ ] Implement recurrence using calendar dates independent of the browser timezone, and interpret start minutes in Vietnam UTC+07:00. Compute the comparison instant from date + clock + offset. Compare the injected current time strictly with both the existing first session for edit/cancel and the proposed first session for create/edit. Expand dates inclusively with calendar-safe increments. Check overlaps on actual hours by date using `left.start < right.end && right.start < left.end`, skipping self and cancelled schedules. Publish new data only after checks pass. Cancellation preserves sessions and cannot be undone.
- [ ] Preserve the approved spec's Dashboard dates 06/12, 13/12, 20/12, 27/12 and 03/01 (2026–2027), a started active schedule, future active schedules and a cancelled schedule. Keep verification deterministic with a browser clock where required.
- [ ] Rerun the focused service tests. Check date and early/late time display across midnight and ensure allowance values cannot modify collision windows or action cutoff.

## 4. Schedule workspace, detail and Dashboard (AC-01, AC-05–AC-07; TC-01, TC-05)

- [ ] Add component/browser coverage for form validation, count/first/last preview, conflict details, read-only session/allowance details, action eligibility states, and Dashboard projection before/after cancellation.
- [ ] Build the attendance route under `Giảng dạy`, with list status/search/URL state, sortable spec columns, accessible weekday controls and time fields, confirmation, Vietnamese feedback and selected-row action gating. Refresh eligibility at the cutoff even if selection does not change; always recheck in the service. Detail shows all settings and sessions for every status. Invalidate list and Dashboard data after successful writes.
- [ ] Make `LessonCalendar` receive active session projections while preserving its month navigation, locale, date controls and existing Dashboard behavior. Keep multiple sessions on the same date distinguishable.
- [ ] Run `pnpm exec vitest run tests/component/attendance-schedules-workspace.test.tsx tests/component/dashboard.test.tsx` and `pnpm exec playwright test tests/e2e/attendance-schedules.spec.ts tests/e2e/dashboard.spec.ts`.

## 5. Acceptance, regression and closure (AC-01–AC-07)

- [ ] Test all new routes from desktop groups and mobile drawer. For each workspace verify breadcrumb order, in-panel title, single-row desktop actions, compact pagination bounds/cumulative count, internal table scrolling at 768×1024, 1024×760 and 1440×900, and mobile vertical scroll with no horizontal overflow at 375×730. Exercise popovers and dialogs for clipping, keyboard use and focus return.
- [ ] Run `pnpm exec playwright test tests/e2e/navigation.spec.ts tests/e2e/divisions.spec.ts tests/e2e/catechist-assignments.spec.ts tests/e2e/attendance-schedules.spec.ts`, then `pnpm verify`. This web suite exercises the affected application and generated-client integrity. The default backend test command remains covered by its own features.
- [ ] Codex compares the saved scope baseline against Gemini's candidate, maps review checks to each criterion, and reruns the web verification suite after fixes. Gemini Neon Medium receives any fix work. Record actual commands, outputs, before/after identity and verdict in `verification.md`. Run `Verify-Workflow.ps1 CheckClosure divisions-assignments-attendance-schedules` before claiming closure.

## Rollback

Revert only feature edits against the saved working-tree baseline, including the route, provider and dependent catalog/Dashboard integration changes. The demo store resets on reload and introduces no persisted migration.

## Authorized source and test paths

```json workflow-scope
[
  "src/EYMManagement.Web/src/features/divisions/index.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionTypes.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionSchema.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionListQuery.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionQueryKeys.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionsDemoService.ts",
  "src/EYMManagement.Web/src/features/divisions/useDivisionsController.ts",
  "src/EYMManagement.Web/src/features/divisions/DivisionEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechist-assignments/index.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentTypes.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentSchema.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentListQuery.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentQueryKeys.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsDemoService.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/useCatechistAssignmentsController.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/index.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleListQuery.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleQueryKeys.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesDemoService.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/scheduleRecurrence.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleDetailDialog.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
  "src/EYMManagement.Web/src/features/children/childrenTypes.ts",
  "src/EYMManagement.Web/src/features/children/childrenSchema.ts",
  "src/EYMManagement.Web/src/features/children/childrenListQuery.ts",
  "src/EYMManagement.Web/src/features/children/childrenDemoService.ts",
  "src/EYMManagement.Web/src/features/children/useChildrenController.ts",
  "src/EYMManagement.Web/src/features/children/ChildEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/children/ChildImportDialog.tsx",
  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
  "src/EYMManagement.Web/src/features/children/index.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsTypes.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsSchema.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsListQuery.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsDemoService.ts",
  "src/EYMManagement.Web/src/features/classrooms/useClassroomsController.ts",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomImportDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/classrooms/index.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsDemoService.ts",
  "src/EYMManagement.Web/src/features/catechists/useCatechistsController.ts",
  "src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechists/index.ts",
  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
  "src/EYMManagement.Web/src/features/academic-years/index.ts",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
  "src/EYMManagement.Web/src/data/mocks/seedDivisions.ts",
  "src/EYMManagement.Web/src/data/mocks/seedCatechistAssignments.ts",
  "src/EYMManagement.Web/src/data/mocks/seedAttendanceSchedules.ts",
  "src/EYMManagement.Web/src/data/mocks/seedChildren.ts",
  "src/EYMManagement.Web/src/data/mocks/seedClassrooms.ts",
  "src/EYMManagement.Web/src/data/mocks/dashboardFixtures.ts",
  "src/EYMManagement.Web/src/pages/DivisionsPage.tsx",
  "src/EYMManagement.Web/src/pages/CatechistAssignmentsPage.tsx",
  "src/EYMManagement.Web/src/pages/AttendanceSchedulesPage.tsx",
  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
  "src/EYMManagement.Web/src/components/tables/tableActions.ts",
  "src/EYMManagement.Web/src/context/DemoDataContext.tsx",
  "src/EYMManagement.Web/src/routes/index.tsx",
  "src/EYMManagement.Web/tests/fixtures/render.tsx",
  "src/EYMManagement.Web/tests/fixtures/children.ts",
  "src/EYMManagement.Web/tests/unit/divisions-demo-service.test.ts",
  "src/EYMManagement.Web/tests/unit/catechist-assignments-demo-service.test.ts",
  "src/EYMManagement.Web/tests/unit/attendance-schedules-demo-service.test.ts",
  "src/EYMManagement.Web/tests/unit/children-demo-service.test.ts",
  "src/EYMManagement.Web/tests/unit/children-list-query.test.ts",
  "src/EYMManagement.Web/tests/unit/classrooms-demo-service.test.ts",
  "src/EYMManagement.Web/tests/unit/catechists-demo-service.test.ts",
  "src/EYMManagement.Web/tests/unit/table-actions.test.ts",
  "src/EYMManagement.Web/tests/component/divisions-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/catechist-assignments-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/classrooms-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/catechists-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/component/data-table.test.tsx",
  "src/EYMManagement.Web/tests/e2e/divisions.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts",
  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechists.spec.ts",
  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts"
]
```
