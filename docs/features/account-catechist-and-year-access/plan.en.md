# Standard plan for account links and academic-year access

[Business spec](spec.business.en.md) · [Technical contracts](spec.technical.en.md)

**Decision requested:** approve the two linked workstreams below for Build. The user selected Standard and requires a separate approval of this plan. This document defines future work. The user decision is separate from independent technical review.

## Scope and dependencies

Baseline `07a3061258b2494c71c10ddddd08f63711e3b721`. The account UI can ship against the existing Administrator API. The year restriction needs server enforcement before web rollout. It affects year and classroom reads, both assignment routes, Excel, and derived counts. It leaves account roles, year designation rules, commands, import eligibility and global record ownership intact.

| Finding from the checkout | Implementation consequence |
|---|---|
| The account response includes a nullable catechist ID. The web schema currently drops it and maps generic conflicts to duplicate errors. | Preserve link state, add safe conflict messages, and reuse the existing pair endpoints. |
| The current-year lookup requires year view. Existing assignment URLs require a year UUID. | Add one scope-aware assignment collection so independently authorized users can load rows without reading the year catalog. |
| Classroom paging branches between ordinary and filtered queries. Workbook downloads invoke a keyed reader outside the handlers. | Apply one application policy to each path. Verify row counts and actual workbook cells independently. |
| Years, assignments, division counts and the Dashboard classroom widget currently depend on demo records. | Use live IDs for joins and live operations for existing actions on those rows. Limit Dashboard changes to the classroom metric. |

## Ordered delivery

Each unit starts with a focused failing example for changed behavior or a baseline assertion for behavior already supported. Run its checks before moving on. Units 1–2 cover account linking. Units 3–7 cover year access. Unit 8 verifies both together.

| Unit | Work and dependency | Exit evidence | Trace |
|---|---|---|---|
| 1. Account contract | Extend account parsing, safe errors and session-bound link methods. Add permission-gated catechist lookup and search. | Service tests preserve null, unknown and linked states. Assert the exact pair, verbs, cancellation and zero directory requests without view. | AC-01–04, TC-01–04 |
| 2. Account workflow | After 1, add status, link dialog and confirmed unlink in Accounts. Preserve role controls, paging, keyboard focus and search. | Browser tests cover duplicate names, ID-only operation, cancel, retry, stale unlink, permission loss and refresh after success or conflict. Verify persistence against the API. | AC-01–04, TC-01–04 |
| 3. Read policy | Resolve effective year grants and current designation once per read. Apply predicates to years and both classroom paging paths, lists and details. | SQL-backed tests compare denied, current, unknown and historical targets, q, division, sort, totals and page boundaries. Repeat after grant loss and year switch. | AC-05–11, TC-05–06 |
| 4. Export and assignments | After 3, enforce the same restriction before workbook staging and on existing assignment routes. Add the implicit collection. | Test omitted, current, other and unknown years, missing designation, independent export and assignment grants. Inspect generated workbook cells and verify no data file on failure. | AC-05–11, TC-05–07 |
| 5. Client and scope lifecycle | After 4, export OpenAPI and regenerate Orval. Add the shared UI permission rule, validated feature services, safe missing-year handling and query invalidation. | Check contract drift. Prove URL normalization precedes the first fetch, optional year view is respected and late responses cannot restore revoked data. | AC-05–10, TC-07–10 |
| 6. Years, rooms and counts | After 5, connect Years and Divisions to live records and their existing save/delete actions. Update classroom filter, editor choices and download state. Share authorized counts with Dashboard, Years and Divisions. | Verify restricted and manager routes, direct links, history, sorting, legitimate zero totals, denied counts, failed lookups and refresh after changes. Test existing year edits preserve designation and deletes still respect dependencies. | AC-05–11, TC-06, TC-08–10 |
| 7. Assignments | After 5–6, replace demo assignment reads and existing create/delete calls. Join permitted labels, preserve selection identity, search and paging. Scope editor choices and drop stale dependent filters. | Test assignment-view alone, independently denied labels, filtered and all-years views, current-year change and a persisted pair removed after reload. | AC-05–11, TC-07–10 |
| 8. Integrated verification | After 2 and 7, run the complete matrix, verify generated output and obtain independent diff review against the tested state. | Record actual commands, results, AC coverage, snapshot, review and remaining issues in the Standard verification record. Check closure only after evidence is complete. | AC-01–11, TC-01–10 |

Units 3–5 also deliver the `EYM-Year-Scope` response marker and client correlation described in TC-10. Verify a switch from A to B while an empty page with a positive total, a classroom summary or an Excel file is in flight. Assert that mixed results are discarded even when the caller cannot view year metadata.

## Verification and release

- Use an isolated SQL Server catalog. Seed current A, historical B, a year with no rows, similarly named people, classrooms in two divisions and multiple pages. Exercise no designation separately. Compare a read-only account, a user without year view, each single year write grant, split grants across active roles, inactive memberships, an Administrator without year writes, and a caller missing the operation grant. Include two concurrent Administrators and a cached session whose permissions shrink.
- In unit 3, adjust the existing authorization and pagination fixtures locally. Designate the year owning the seeded classrooms and assignments. For the year detail matrix designate the actual detail target before the view check and switch to a replacement before its successful delete. Seed a current year in the same-session and lookup-order cases. Preserve unauthenticated, wrong-grant, unknown-ID and grant-revocation assertions. Exercise missing designation separately in the new tests. Keep shared year creation defaults intact.
- Check the exact authorized paths against existing QA locks before editing protected inputs. The current-academic-year lock includes both API projects. Editing AuthorizationTests also affects the shared Acceptance roots of catalog-excel-openapi-followup, catechist-attendance, catechist-classroom-excel, excel-import-export and jwt-identity. Web test fixtures and tests fall under web-login-and-access. Verify all overlapping locks again at Build, coordinate affected replacements with their QA owner and verify the resulting records. Preserve existing coverage and run the actual suites.
- Seed a designated year for the IdentityAccess concurrent-grant scenario and the Cutover classroom sort matrix. Retain the view-only sort case within that year and give a separate cross-year sort caller one year write grant plus the required view grants. Keep all forbidden sort checks. Both fixture paths also fall under retire-legacy-access-login. Include that QA owner in replacement review.
- Designate the WebAccess grant-union fixture year and the live Cutover classroom fixture for restricted reads and export. Update the browser fixtures to supply scope headers, genuine null or linked IDs and persisted mutations. Replace obsolete demo-isolation expectations with checks that renamed years and divisions, assignments and classroom counts agree across live pages. Keep isolation and demo labels for the remaining sample widgets. WebAccess is covered by web-login-and-access and the Cutover browser fixture by retire-legacy-access-login.
- Run the commands below from the repository root. Use the configured .NET SDK, Node and pnpm versions and installed Playwright browsers. For export and online drift checking point `EYM_API_BASE_URL` at a disposable Development API built from this checkout.

```sh
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
dotnet test tests/EYMManagement.Api.Cutover.Tests/EYMManagement.Api.Cutover.Tests.csproj --artifacts-path .artifacts
node scripts/verify-web-session-catalog-cutover.mjs
pnpm --dir src/EYMManagement.Web api:export
pnpm --dir src/EYMManagement.Web api:generate
pnpm --dir src/EYMManagement.Web api:check
pnpm --dir src/EYMManagement.Web verify
```

- Exercise the actual web and API together with an authorized account and a restricted account. Capture network requests, page totals and workbook contents. Verify keyboard-only dialogs, narrow and desktop layouts, no flash of stale data during navigation, and no disclosure through old URLs or direct calls. Compare the assignment collection size and number of lookups with the multi-year fixture. Check unrelated global data, date-based schedules, monthly attendance and imports for regressions.
- Deploy API first. Confirm a designation exists before enabling restricted users or expect the documented missing-year state. Verify direct historical reads and workbook results before serving the updated UI. A failed web rollout can revert independently while keeping the server restriction. If enforcement fails, disable the affected reads and exports until a corrected API is available. Preserve existing links and year records. No migration or data rollback is required.

## Build scope amendment

Add three paths identified during Build. The Accounts guard tracks pending link verification across reloads. The shared confirmation dialog disables stale confirmations while allowing the operator to close the dialog. The existing account-link integration fixture creates a designated year so its restricted classroom-list assertion can still verify that the endpoint returns an array under the new policy.

The attendance-schedules browser test also opens Dashboard. Allow its fixture to serve the now-live classroom count so the test can continue to verify attendance schedule behavior and calendar updates.

The feature test lock uses the existing full API test command. Add a feature-specific path override covering the entire API test project, Directory.Build.props, and global.json. QA rejected the default scope because it omitted test sources included by the command and shared build properties. The workflow configuration change supplies the missing fingerprint inputs.

## Authorized implementation and test paths

This list bounds the candidate diff, including generated files and tests. Recheck the scope and approval if actual generated output or required changes extend it.

```json workflow-scope
[
  "workflow.project.json",
  "src/EYMManagement.Api/Catalog/YearReadScopeMetadata.cs",
  "src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Classrooms/ClassroomEndpoints.cs",
  "src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentEndpoints.cs",
  "src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentRequests.cs",
  "src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookExportEndpoints.cs",
  "src/EYMManagement.Application/Access/AccessContracts.cs",
  "src/EYMManagement.Application/DependencyInjection.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/YearReadScope.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/GetAcademicYear.cs",
  "src/EYMManagement.Application/Catalog/AcademicYears/ListAcademicYears.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/ListClassrooms.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/GetClassroom.cs",
  "src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs",
  "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs",
  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs",
  "tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs",
  "src/EYMManagement.Web/tests-cutover/cutover.spec.ts",
  "tests/EYMManagement.Api.Cutover.Tests/CutoverCatalogTests.cs",
  "tests/EYMManagement.Api.Pagination.Tests/CatalogPaginationTests.cs",
  "tests/EYMManagement.Api.Tests/YearReadAccess/YearReadScopeTests.cs",
  "tests/EYMManagement.Api.Tests/YearReadAccess/ClassroomExportScopeTests.cs",
  "tests/EYMManagement.Api.Tests/YearReadAccess/AssignmentScopeTests.cs",
  "src/EYMManagement.Web/openapi/v1.json",
  "src/EYMManagement.Web/src/services/generated/catechist-assignments/catechist-assignments.ts",
  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogCatechistAssignmentsParams.ts",
  "src/EYMManagement.Web/src/services/generated/models/index.ts",
  "src/EYMManagement.Web/src/services/http.ts",
  "src/EYMManagement.Web/src/pages/AcademicYearsPage.tsx",
  "src/EYMManagement.Web/src/pages/CatechistAssignmentsPage.tsx",
  "src/EYMManagement.Web/src/pages/DivisionsPage.tsx",
  "src/EYMManagement.Web/src/pages/DashboardPage.tsx",
  "src/EYMManagement.Web/src/features/access/accessSchema.ts",
  "src/EYMManagement.Web/src/features/access/accessService.ts",
  "src/EYMManagement.Web/src/features/access/accessTypes.ts",
  "src/EYMManagement.Web/src/features/access/AccountsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/access/accountLinkGuard.ts",
  "src/EYMManagement.Web/src/features/access/AccountCatechistDialog.tsx",
  "src/EYMManagement.Web/src/components/dialogs/ConfirmationDialog.tsx",
  "src/EYMManagement.Web/src/features/access/permissions.ts",
  "src/EYMManagement.Web/src/features/access/index.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsLiveService.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsTypes.ts",
  "src/EYMManagement.Web/src/features/catechists/index.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsLiveService.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/academic-years/index.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsLiveService.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsTypes.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/classrooms/useClassroomsController.ts",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/index.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsLiveService.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentTypes.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentListQuery.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentQueryKeys.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/useCatechistAssignmentsController.ts",
  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/catechist-assignments/index.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionsLiveService.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionTypes.ts",
  "src/EYMManagement.Web/src/features/divisions/divisionQueryKeys.ts",
  "src/EYMManagement.Web/src/features/divisions/useDivisionsController.ts",
  "src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/divisions/index.ts",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/tests/fixtures/browser.ts",
  "src/EYMManagement.Web/tests/fixtures/render.tsx",
  "src/EYMManagement.Web/tests/unit/access-service.test.ts",
  "src/EYMManagement.Web/tests/unit/year-read-scope.test.ts",
  "src/EYMManagement.Web/tests/component/admin-accounts.test.tsx",
  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/classrooms-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/catechist-assignments-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/component/divisions-workspace.test.tsx",
  "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
  "src/EYMManagement.Web/tests/e2e/academic-years.spec.ts",
  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
  "src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts",
  "src/EYMManagement.Web/tests/e2e/divisions.spec.ts",
  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
  "src/EYMManagement.Web/tests/e2e/year-read-scope.spec.ts"
]
```
