# Verifiable implementation units

[Approved plan](plan.en.md) · [Technical contracts](spec.technical.en.md) · [Impact analysis](analysis.md)

Advance in dependency order through the QA-approved test baseline and then implementation. Each unit ends with its own verification. Deliver the Report workflow through Unit 5 before moving to configured Dashboard.

| Unit | Depends on | Change and source boundary | Expected failing feature check and evidence |
| --- | --- | --- | --- |
| 1. Rostered schedules | QA Checklist and test lock | Add roster entities, mappings and an additive migration. Extend schedule input and Admin roster setup through existing Application, API and Infrastructure lesson scheduling packages. Include current-year scope, full schedule date range and known-empty state. | AC-03, AC-04, AC-11 / TC-01–03. From SQL-backed HTTP, a valid schedule persists snapshots alongside lessons, an out-of-year range commits neither and legacy schedules still work. |
| 2. Roster history | 1 | Add a composed gate operation in the SQL unit of work. Change only relevant assignment, classroom, catechist, division, year, schedule, bulk-write and workbook confirmation commands. Use stored memberships in historical reads. | AC-03, AC-04, AC-09 / TC-01–03, TC-05–06. Across opening and a concurrent check-in, a moved assignment updates future roster and leaves history intact. No partial state after rollback, clock cutoff, or blocked year edit. |
| 3. Excused leave | 1, 2 | Add the scoped occurrence leave model, audit, register API and Web editor. Extend access grant vocabulary and generated contract as needed. | AC-07, AC-11 / TC-04, TC-09. Authorized change, stale version, leave removal and restoration, check-in precedence, and reason access all affect observable HTTP results and audit as specified. |
| 4. Shared reports and export | 1–3 | Add Report query and workbook storage adapters, report API, and scoped workbook writer. Reuse attendance month validation, effective year and workbook transport. Keep check-in write behavior intact. | AC-01–AC-11 / TC-05–09. Assert expected and observed facts, empty lessons, date and grant boundaries, corrections, deduplication and weighted results. Exercise repeatable races and month storage integrity. Read the generated XLSX and compare its rows and summaries against equivalent filtered views. |
| 5. Report workflow | 4 | Add the Web Report route and feature, generated API calls, cascade filters, stats, tabs and export. Compose existing roster and leave editors in the schedule and register routes. | AC-01–AC-11 / TC-01–09. Complete a real filtered report and export, navigate back to a filtered view, update attendance or leave, and confirm data refreshes without leaked reasons or year data. Run established Web quality and relevant API regression commands. |
| 6. Dashboard setup and selection | 5 | Add layout, widget, role and preference state plus arrangement versions. Implement application/API contracts, administrator page and Overview selection. | AC-11, AC-12 / TC-10–11. Check current role union, Administrator-only writes, arrangement conflict, saved selection, no configuration fallback and role revocation. |
| 7. Live Dashboard widgets | 5, 6 | Add authorized projection endpoints and Web chart/calendar composition to Overview. Reuse the shared Report calculation and existing chart dependencies. | AC-11–AC-13 / TC-09–12. Compare widget figures and Report, exercise multiple widget configurations, upcoming lesson visibility, filtered drill-down and loss of data grants on an eligible layout. Verify access scope updates and run full locked suite. |

## Candidate test scope

- New API test project `tests/EYMManagement.Api.AttendanceReporting.Tests/`, using a reference to the frozen shared API fixture sources where needed. Run on disposable SQL Server LocalDB with independent clocks and grants.
- New Web tests and Playwright configuration under `src/EYMManagement.Web/tests-attendance-reporting/`. Use live API integration with the existing HTTPS fixture by reference. Existing Web and API test roots remain read-only except for the six regression files listed in the scope extension below. Test author records the runner binaries, relevant config and every reused fixture in the candidate input list.
- The configured command is `node scripts/verify-attendance-reporting.mjs`. In Test, write that runner to execute the new API suite and `playwright test --config tests-attendance-reporting/playwright.config.ts` under the Web project, use the existing QR regression runner for its API and Web suites, and check TypeScript, lint, production build and generated API drift. Capture exact red failures and test discovery in Test and green execution in Implement.

## Workload, migration and production evidence

- Unit 1 runs the disposable LocalDB fixture from both an empty database and the migration immediately preceding the feature with existing lessons, monthly attendance and assignments. Assert the old data and attendance results survive, and new roster and leave writes work only under the intended conditions.
- Units 4 and 7 seed one complete academic year with 40 lessons, 200 assigned catechists, multiple classrooms per division, and recorded check-ins spanning at least nine months. Verify aggregate counts, selected cohorts, export rows and workbook totals, and all widgets of the same configured layout. Measure elapsed read, export and multi-widget latency and SQL reads on both the unfiltered year and a selective classroom request. Record environment, dataset, plans and timings. No partial successful result or timeout under the existing request and export budgets. Fixed performance targets beyond those budgets require measured evidence and approval.
- Units 5 and 7 use the built Web bundle in the dedicated live browser fixture. Exercise direct navigation to Report and Overview, session-based access, filtered report data and Dashboard selection against the hosted API. Assert production routes resolve and request the intended live endpoints.

## Scope control

The authorized change paths are below. The original-state manifest records retained local originals and planned additions. No deletion or rename is planned. If generated files, migration identifiers or implementation paths differ from this list, return to Tasks and capture their originals before editing. Shared test, fixture and verifier infrastructure remains read-only except for this feature's configuration entry, feature-owned evidence, and the six sources in the scope extension. A separately approved replacement is required before changing any affected pre-existing test lock.

The refreshed Report OpenAPI generation rehearsal produced 15 added and 5 modified paths. Nine were absent from the original scope list and are included in the scope delta for Checklist round 5. The additional `attendanceLeaveState.ts` represents the version, active state, and roster eligibility returned separately from the protected leave reason. `lessonScheduleBody.ts` is the generated roster request file. `getAttendanceReportParams.ts` and `exportAttendanceReportParams.ts` are the generated report query files. The initially forecast `lessonScheduleCreateBody.ts` and `attendanceReportQuery.ts` are not required by the current Report snapshot.

The Dashboard OpenAPI generation rehearsal adds 17 files and modifies two generated indexes relative to the integrated Report client. Eleven Dashboard response, request, and query models are scope additions for Checklist round 6. All eleven are absent from the feature baseline and the current client. The two indexes already have retained originals, and their intermediate Report versions are recorded in the generation delta.

```json workflow-scope
[
  "scripts/verify-attendance-reporting.mjs",
  "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
  "src/EYMManagement.Api/Catalog/Reports/AttendanceLeaveEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Reports/AttendanceReportEndpoints.cs",
  "src/EYMManagement.Api/Dashboards/DashboardEndpoints.cs",
  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
  "src/EYMManagement.Api/Program.cs",
  "src/EYMManagement.Application/Access/AccessContracts.cs",
  "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/DeleteAcademicYear.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/UpdateAcademicYear.cs",
  "src/EYMManagement.Application/Catalog/CatechistAssignments/CreateCatechistAssignment.cs",
  "src/EYMManagement.Application/Catalog/CatechistAssignments/DeleteCatechistAssignment.cs",
  "src/EYMManagement.Application/Catalog/Catechists/BulkDeleteCatechists.cs",
  "src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs",
  "src/EYMManagement.Application/Catalog/Catechists/UpdateCatechist.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/BulkDeleteClassrooms.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/DeleteClassroom.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/UpdateClassroom.cs",
  "src/EYMManagement.Application/Catalog/Contracts/CatalogBulkDelete.cs",
  "src/EYMManagement.Application/Catalog/Contracts/IUnitOfWork.cs",
  "src/EYMManagement.Application/Catalog/Divisions/DeleteDivision.cs",
  "src/EYMManagement.Application/Catalog/Divisions/UpdateDivision.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
  "src/EYMManagement.Application/Catalog/Reports/AttendanceLeave.cs",
  "src/EYMManagement.Application/Catalog/Reports/AttendanceReport.cs",
  "src/EYMManagement.Application/Catalog/Reports/AttendanceRoster.cs",
  "src/EYMManagement.Application/Catalog/Workbook/Import/CatalogWorkbookImport.cs",
  "src/EYMManagement.Application/Dashboards/DashboardConfiguration.cs",
  "src/EYMManagement.Application/DependencyInjection.cs",
  "src/EYMManagement.Domain/Catalog/AttendanceReporting/AttendanceLeave.cs",
  "src/EYMManagement.Domain/Catalog/AttendanceReporting/AttendanceRoster.cs",
  "src/EYMManagement.Domain/Dashboards/DashboardLayout.cs",
  "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
  "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceMonthStorage.cs",
  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
  "src/EYMManagement.Infrastructure/Catalog/Reports/AttendanceReportWorkbookWriter.cs",
  "src/EYMManagement.Infrastructure/Catalog/Reports/AttendanceReportingModel.cs",
  "src/EYMManagement.Infrastructure/Catalog/Reports/SqlAttendanceLeaveStore.cs",
  "src/EYMManagement.Infrastructure/Catalog/Reports/SqlAttendanceReportReader.cs",
  "src/EYMManagement.Infrastructure/Catalog/Reports/SqlAttendanceRosterStore.cs",
  "src/EYMManagement.Infrastructure/Dashboards/DashboardModel.cs",
  "src/EYMManagement.Infrastructure/Dashboards/SqlDashboardStore.cs",
  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
  "src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs",
  "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000000_AddAttendanceReporting.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000000_AddAttendanceReporting.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000100_AddDashboardLayouts.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000100_AddDashboardLayouts.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
  "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
  "src/EYMManagement.Web/openapi/v1.json",
  "src/EYMManagement.Web/src/features/access/permissions.ts",
  "src/EYMManagement.Web/src/features/attendance-reporting/AttendanceReportWorkspace.tsx",
  "src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportQuery.ts",
  "src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportService.ts",
  "src/EYMManagement.Web/src/features/attendance-reporting/index.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
  "src/EYMManagement.Web/src/features/catechist-attendance/AttendanceLeaveDialog.tsx",
  "src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceLiveService.ts",
  "src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardConfigurationWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/dashboardLiveService.ts",
  "src/EYMManagement.Web/src/features/dashboard/index.ts",
  "src/EYMManagement.Web/src/pages/AttendanceReportPage.tsx",
  "src/EYMManagement.Web/src/pages/DashboardConfigurationPage.tsx",
  "src/EYMManagement.Web/src/pages/DashboardPage.tsx",
  "src/EYMManagement.Web/src/routes/index.tsx",
  "src/EYMManagement.Web/src/services/generated/index.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveAudit.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveReason.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveState.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceReportOption.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceReportOptions.ts",
  "src/EYMManagement.Web/src/services/generated/models/exportAttendanceReportParams.ts",
  "src/EYMManagement.Web/src/services/generated/models/getAttendanceReportParams.ts",
  "src/EYMManagement.Web/src/services/generated/attendance-leave/attendance-leave.ts",
  "src/EYMManagement.Web/src/services/generated/attendance-report/attendance-report.ts",
  "src/EYMManagement.Web/src/services/generated/dashboards/dashboards.ts",
  "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceReportDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceReportQuery.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceReportRow.ts",
  "src/EYMManagement.Web/src/services/generated/models/attendanceReportSummary.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardArrangementBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardArrangementDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardEligibleDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardLayoutBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardLayoutChoice.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardLayoutDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardSelectionBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetOptions.ts",
  "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetsDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgets200.ts",
  "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgets200ItemsItem.ts",
  "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgets200ItemsItemData.ts",
  "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgetsParams.ts",
  "src/EYMManagement.Web/src/services/generated/models/index.ts",
  "src/EYMManagement.Web/src/services/generated/models/jsonElement.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonRosterSelection.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleCreateBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleDetail.ts",
  "src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts",
  "src/EYMManagement.Web/tests-attendance-reporting/playwright.config.ts",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/DashboardTests.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/LeaveTests.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportConcurrencyTests.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportMigrationTests.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportTests.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportingFixture.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportingWorkloadTests.cs",
  "tests/EYMManagement.Api.AttendanceReporting.Tests/RosterTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
  "workflow.project.json"
]
```

## Scope extension for existing startup regressions

Stage 6 identified existing tests that assert the pre-feature migration list or exact permission vocabulary. The six added paths preserve those guarantees for the approved additive changes.

- Extend the shared exact migration list with both approved migration IDs. Anchor the lesson scheduling test to its original consecutive migrations, preserving their order and identity. The feature migration suite verifies the new exact order and upgrade behavior.
- Update only affected vocabulary assertions for the three feature functions and seven explicitly assignable permission pairs. Reuse the existing actions. The report export pair also increases the number of pairs removed and repaired by the existing export vocabulary test. Preserve all old grant counts, explicit grants, legacy feature rows, and reconciliation assertions. Add feature-specific checks for the new vocabulary and the absence of default role grants.
- Verify the six source originals and obtain independent Checklist approval of this exact change scope before editing them. Record existing lock impact and seek explicit independent QA decisions before replacing or accepting affected locks. Run exact affected tests on the pre-feature state and retain strict migration and permission assertions in the final regression run.
