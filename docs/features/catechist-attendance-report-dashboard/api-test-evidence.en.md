# Attendance Reporting API test candidate

Hard stage 6, Codex profile. Test author context `/root/senior_dev`. The application under test is the working tree based on `b29b114c851800834640830bceb2ae64b40c2f16`. No Attendance Reporting or Dashboard production code was added for this candidate. The workspace already contains separate workbook, attendance and QR changes.

## Command and inputs

The feature command configured in `workflow.project.json` is `node scripts/verify-attendance-reporting.mjs`. It executes the new LocalDB acceptance suite, Web type check and lint, production bundle build, the dedicated Playwright suite, the existing QR verifier and OpenAPI drift verification. It preserves each exit status and returns a failure if any required check fails. It does not run Playwright against a failed production build.

The API test project links the existing `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs` fixture source and uses its disposable database owner, actual API login, current permission administration and SQL fixture utilities. It references the application project and exercises normal HTTP endpoints with an injected fixture clock. The SQL connection strings, accounts, roster names and QR tokens are disposable fixture data. The runner uses .NET SDK 10.0.405, xUnit 2.9.3, VSTest adapter 3.1.4, SqlClient 6.1.8 and SQL Server LocalDB 17.0.4025.3. The Web stage uses the project's pinned Node 22.22.2 and pnpm 10.32.1. The shared Web HTTPS fixture and its called helpers are within the configured lock input scopes.

The 26 configured scopes in `workflow.project.json` are the source of truth for fingerprinted paths. They include the feature runner, API and Web test roots, the QR verifier and its four API test roots, the shared HTTPS fixture, the generated-client checker and its HTTP mutator, and the root and Web runner configuration files. This API evidence does not replace the coordinator's combined resolved-input snapshot and candidate digest.

## API scenario mapping

| Area | Executable evidence | Criteria |
| --- | --- | --- |
| Roster save and scope | Reject a full schedule range beyond the year, even if every generated lesson fits. Check the persisted row count, accept the inclusive boundary, reject shrinking or deleting the referenced year, and preserve legacy recurrence on roster initialization. | AC-03 / TC-01, TC-02 |
| Roster history and live writes | Preserve both historical class labels after removing an assignment and renaming the remaining class. A real catalog writer waits on the application gate as the clock advances into the QR opening window. The already-open roster survives and the future roster reflects the removal. | AC-04, AC-09 / TC-01, TC-03, TC-06 |
| Report access and dates | Require authentication and action and source grants, exercise a same-session source-grant revoke, compare explicit current ID to the default for a current-only user, reject an inaccessible year and cohort filters without source grants, and handle past, future and missing designations. | AC-01, AC-02, AC-11 / TC-05, TC-09, TC-11 |
| Attendance facts | A real QR scan records 08:05. A manual backfill at 08:00:59 takes precedence until deletion. Assert on-time and late boundaries, upcoming and cancelled exclusion, incomplete versus completed absence, an unrostered check-in, empty lessons, filtered membership deduplication, and weighted rates of 2/3 and 9/10. | AC-05, AC-06, AC-08, AC-09 / TC-06, TC-07 |
| Leave | Concurrent versioned writes allow one correction and return 409 to the stale writer. Assert auditable actor and UTC time, reason-read requirements, check-in precedence, absence after revoke, and restoration of only active leave after the future roster is restored. Assert report JSON and workbook reason redaction. | AC-07, AC-11 / TC-04, TC-09 |
| Export and storage consistency | Read three XLSX sheets and compare results across more than one report page. Assert literal formula-looking text, no-store, and no workbook for an empty result. Race report reads against month creation and a check-in deletion. Alert on invalid registered storage or an orphan schema while permitting an unused month. | AC-10, AC-11 / TC-06, TC-08, TC-09 |
| Dashboard arrangement and projection | Check Administrator-only changes, live role union and deduplication, save across a new session, stale arrangement write conflict, disabled layout exclusion, two independent widget filters, weighted results, future timeline and calendar eligibility, drill-down filter parity and data-grant removal while retaining layout eligibility. | AC-11–AC-13 / TC-09–TC-12 |
| Migration and workload | Compare exact migration histories on fresh and populated LocalDB catalogs, retain legacy person, assignment, lesson and monthly attendance rows, write new roster and leave, and inspect exact grant vocabulary and zero implicit grants. Seed 40 lessons, 200 catechists, four classrooms and check-ins across nine months for unfiltered and selective Report, XLSX and six-widget reads. | AC-03, AC-04, AC-11, AC-13 / TC-01, TC-06–TC-12 |

## Candidate HTTP decisions

The approved specification fixes the report and Dashboard prefixes and the Report routes. For the unspecified transport names, the API tests use the following candidate contract to make observable assertions. Review these names before approving the lock so generated clients and implementation can use the same contract.

| Surface | Candidate contract |
| --- | --- |
| Schedule | Optional `roster` body with `academicYearId`, `mode` and `ids`. Existing schedule roster changes use `PUT /api/catalog/lesson-schedules/{id}/roster`, returning a schedule detail with the selection. |
| Leave | `PUT /api/catalog/catechist-attendance/lessons/{scheduleId}/{lessonDate}/leave/{catechistId}` for creation and correction, `DELETE` for audited revoke, and protected `reason` and `history` subresources. Writes carry `expectedVersion` and `reason`. |
| Report | The query accepts `academicYearId`, `fromDate`, `toDate`, `divisionId`, `classroomId`, `q`, `tab`, `page` and `pageSize`. The response echoes the effective range and includes `summary`, `items` and `totalCount`. The rate is a fraction with explicit numerator and denominator and a nullable value. |
| Dashboard | `/api/dashboards/layouts`, `/arrangement`, `/eligible`, `/selection` and `/layouts/{id}/widgets` under the Dashboard prefix. The arrangement revision protects a transaction with ordered IDs and a single default. Widget results carry kind, size, data and an authorized report path where applicable. Line data includes `bucketStart` and uses ISO Monday-based weeks. Bar data identifies the group by `groupId`. |

## Red run and retained behavior

Commands used from the repository root:

```powershell
dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts --list-tests
dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts --no-build --logger 'trx;LogFileName=feature-red.trx' --results-directory .artifacts/attendance-reporting-test-evidence
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~.LessonSchedulePersistenceTests.Startup_'
node --check scripts/verify-attendance-reporting.mjs
```

The initial API project compiled and discovery exited 0 with 21 cases. The initial run exited 1 with 21 expected failures, zero passes and zero skips. The Report and Dashboard routes are absent and return 404 `route_not_found`. Current strict schedule JSON binding rejects the new roster property with 400 `binding_failed`. Grant creation for new pairs returns 404 `resource_not_found`. Both startup database cases reach the exact migration comparison and show the two missing planned IDs. In the earliest-check-in scenario, the existing QR route returned 200 and the manual writes succeeded before the missing Report grant ended the test. This run demonstrates the first failing observable boundary per scenario. Assertions past those boundaries need post-implementation execution.

The existing anchored scheduling startup sequence passed both fresh and populated cases after the approved assertion change. The six scoped legacy edits preserve old migration ordering, the 10 existing SystemAction values, the 23 default Administrator grants and original route and persistence checks. Exact added pairs are `REPORT:VIEW`, `REPORT:EXPORT`, `DASHBOARD:VIEW`, `CATECHIST_ATTENDANCE_LEAVE:CREATE`, `CATECHIST_ATTENDANCE_LEAVE:UPDATE`, `CATECHIST_ATTENDANCE_LEAVE:DELETE` and `CATECHIST_ATTENDANCE_LEAVE:VIEW`. Full history consumers in ChildrenAndCatechistsPersistenceTests, SqlServerConfigurationTests and AccountCatechistLinkPersistenceTests read the shared list. The `assign-catechist-to-account` command depends on that unchanged caller path even though its saved fingerprint excludes the shared expectation file.

See [pre-feature regression evidence](pre-feature-regression.en.md) for baseline runs before the six assertion changes and the independently observed failures in the broad QR regression suite. No saved QA lock was modified.

## Legacy candidate and dependency run

The exact six-file assertion changes passed the CRLF-aware Git whitespace check. The compiled candidate was also run with the shared history consumers against the existing application:

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~.AccessMigrationTests.|FullyQualifiedName~.AttendancePersistenceTests.Startup_|FullyQualifiedName~.CatechistClassroomExcel.PermissionTests.Startup_|FullyQualifiedName~.ChildExcelPermissionTests.Fresh_startup_|FullyQualifiedName~.ChildExcelPermissionTests.Seeded_restart_|FullyQualifiedName~.PersistenceTests.StartupAppliesTheInitialMigration|FullyQualifiedName~.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~.SqlServerConfigurationTests.' --logger 'trx;LogFileName=legacy-red.trx' --results-directory .artifacts/attendance-reporting-test-evidence
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.'
dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts --logger 'trx;LogFileName=api-candidate-red.trx' --results-directory .artifacts/attendance-reporting-test-evidence
```

- The legacy consumer run exited 1, with 51 passed and 14 failed of 65. Every failure reports a missing planned migration ID or permission definition count. The existing bootstrap action count, exact no-default-grant checks and other observed legacy behaviors passed where reached.
- The exact `assign-catechist-to-account` command exited 1, with 18 passed and 2 failed of 20. The two failures are its fresh and populated startup cases and both compare the shared migration history, establishing its dependency on the missing feature migrations. Before the assertion edits, the combined old-binary shared history consumer run passed 72 of 72.
- The initial API candidate command compiled and exited 1, with 21 red of 21, zero skipped. It includes the populated predecessor fixture, QR-source check-in, workbook reason omission assertion and Query Store instrumentation. The ignored evidence directory contains the TRX records and command output. The first legacy attempt had a parallel compilation DLL lock. The successful execution reports above are from the retry after that contention.

## Expanded API coverage

| Contract | Added behavior |
| --- | --- |
| TC-03 | Populate the published classroom workbook with changed class and division values. Preview through the existing HTTP endpoint and confirm with its proof. Reread the classroom and both Report division filters to check preservation of the frozen label and updates to the future roster. Exercise an authorized bulk delete with one restricted assignee to require whole-batch rollback. Then delete only the unassigned selected catechist and assert the frozen roster still shows the historical name while the future roster drops them. The writer gate race also overrides the occurrence start, crosses its actual opening cutoff, and rejects an allowance change that would reopen it. |
| TC-08 | Pause a real workbook stage on its first write using the existing workspace probe. Cancel the request after observing the physical file. Check that it is removed and both workbook admission slots are available, then retry and parse the completed workbook. Export checks distinguish the reporting period from a later export date and validate both across all three sheets. |
| TC-12 | Read day, week and month widgets over the same data spanning a month boundary and two ISO weeks. Assert day fractions 2/2, 1/1, 0/3 and 1/1, week fractions 2/2 and 2/5, month fractions 3/3 and 1/4, and Report parity at 4/7. Assert each classroom bar independently with one person in two classrooms, and compare tied schedule ordering, cancellation exclusion and future lesson visibility in the calendar and timeline. |

Two existing behavior cases proved the transport harnesses. The real published classroom workbook updated its existing classroom, and the existing Catechist workbook export removed its temporary file and released both admission slots after client cancellation. Both completed without feature grants or a Report route.

The expanded API discovery command exited 0 and found 27 cases. The expanded feature run below exited 1 in 1 minute 25 seconds, with 2 existing behavior passes, 25 expected red results, and zero skips. The expected red results comprise 12 roster binding failures, 7 unavailable grant definitions, 4 absent routes and 2 exact migration-history mismatches.

```powershell
dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts --list-tests
dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts --no-build --logger 'trx;LogFileName=api-review-red.trx' --results-directory .artifacts/attendance-reporting-test-evidence
```

## Remaining evidence for QA and implementation

- The feature fixtures cover the main role, migration, attendance and rollback boundaries. In-flight Web access changes require browser evidence. The concurrency test races committed month registration and check-in corrections against report reads. Workbook staging parity is checked across a completed export and cancellation is checked separately.
- The workload test measures elapsed time and SQL logical reads from the owned LocalDB database’s Query Store after the feature is present. Baseline execution cannot establish workload performance because the feature grants do not exist.
- The browser author and coordinator own the Web acceptance evidence. The coordinator must verify the combined candidate and obtain the independent QA decision on the feature lock and affected saved baselines before any production implementation.

## Follow-up API assertions for independent QA

| Contract | Added assertions |
| --- | --- |
| AC-05 | Keep the real 08:05 QR scan and 08:00:59 manual backfill before feature grant setup as a baseline checkpoint. Read the Report and Dashboard on the same lesson before deletion and again after deleting the earlier record. Both return two present. On-time changes from one to zero and late changes from one to two. The Dashboard late widget retains the one-minute late catechist and adds the corrected catechist at five minutes. |
| TC-10 | Competing arrangement saves submit distinct orders and distinct defaults at the same revision. The successful response advances the revision once. A fresh arrangement GET contains exactly the winner's order, default and revision. The viewer retains their saved choice while eligible. After role removal, the choice falls to the committed default when available or the first eligible layout in the committed order when that default is inaccessible. |
| TC-09 | Revoke only `REPORT:VIEW` during the same viewer session. Eligible layout and independently authorized Dashboard widget data survive, all widget report paths disappear, and direct GET with the same Report filters returns 403. Regrant Report access and confirm its GET succeeds before separately revoking the attendance data grant. |
| TC-02 | Try creating a classroom roster with the schedule creation and assignment grants intact but without `CLASS:VIEW`. Confirm rejection and use the existing database assertions to confirm that rejected requests wrote no schedule or occurrence. Restore the grant before checking successful creation. |
| TC-09 | Populate a rostered lesson with a named classroom and division. Verify both labels and filters with full source grants. Revoke classroom, division, or assignment view individually in the same HTTP session. Confirm the relevant labels are absent from the response, the corresponding filters are forbidden, and the core report row remains visible. |

The API stage of `node scripts/verify-attendance-reporting.mjs` built and ran 31 cases on Git revision `b29b114c851800834640830bceb2ae64b40c2f16` with the working inputs recorded in `candidate-inputs-before.txt`. It exited 1 with 2 existing-behavior passes, 29 expected failures, and zero skips. There were 16 roster binding failures, 7 unavailable grants, 4 missing routes, and 2 migration-history mismatches. The subsequent Web typecheck, lint, and build exited 0. The coordinator stopped the aggregate run during Playwright after QA required further Web test changes. This run provides API baseline evidence and does not establish a completed aggregate candidate. The 161 input fingerprints matched at the beginning and end of the stopped run.

The follow-up API revision adds suppression of unauthorized cohort IDs in Report and verifies Dashboard layout eligibility and its remaining groups and widgets after revoking classroom, division, and assignment grants one at a time. Unfiltered attendance stays visible. The focused command compiled and returned exit 1 with 5 expected failures, all during pre-feature roster request binding, and zero skips. TRX SHA-256: `B8E1AB74E1CD37E4B878B681A36F8842F67D83C30829D20F8BE9503D77A61314`.

```powershell
dotnet test tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~Report_cohort_filters_and_labels_require_current_source_grants|FullyQualifiedName~Widgets_use_independent_filters_and_current_grants_on_an_eligible_layout|FullyQualifiedName~Roster_creation_and_adjustment_enforce_year_and_cohort_scope_without_partial_writes' --logger 'trx;LogFileName=api-cohort-qa-revised-red.trx' --results-directory .artifacts/attendance-reporting-test-evidence
```

## Legacy lock review status

Independent QA matched the hashes of all 12 saved legacy lock records and the affected working files against `legacy-test-lock-impact.json`. The 11 direct locks had reported drift before the six approved assertion edits. For `backend-operations-followup`, the six originals still matched the saved hashes, so its earlier drift was elsewhere. The other ten direct locks already differed from their retained originals on overlapping files. QA classified these records as historical evidence with drift. The `assign-catechist-to-account` lock has an indirect dependency through `PersistenceTests.cs` that its previous fingerprint check omitted. The candidate run reproduced the dependency with two expected migration-history failures. A replacement of that baseline would need to capture the shared file. An applicable legacy lock still requires a separate QA decision and replacement before it can be used as current evidence.
