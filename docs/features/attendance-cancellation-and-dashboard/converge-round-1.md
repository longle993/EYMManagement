Status: FAIL

# Independent Converge review

Hard / Codex / reviewer, round 1. Fresh Codex project chat: `01a2d61a-c56c-7bf1-a236-494849b7b7aa` (GPT-6.2 Sol Medium). T3 context: `mcp:launch:c9f373ef93d94b3c92bbf6ed41a33e85ff3e4a24c9ad180347ca3512fe89ed53`. The coordinator and final test amendment author, implementation author, initial Checklist and final amendment Checklist are distinct from this reviewer. This is the first Converge round.

## Blocking finding

**CVG-LOCK-01 — Test Lock, blocking.** The approved cutoff assertion at `tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs:249` changes a protected fingerprint in six historical owner records: `account-catechist-and-year-access`, `jwt-identity`, `catalog-excel-openapi-followup`, `excel-import-export`, `catechist-attendance`, and `catechist-classroom-excel`. Each record is still the owner's current `test-lock.json` and covers the shared Acceptance directory. Each pins the exact baseline bytes of this file (SHA-256 `8F77931D0698C3DFC25AEE9D60BEF4CE6A6BEC2D227910D230B521CAB6FDF446`). The tested bytes hash to `62F467F824D3356CCD7967BF7D496ED298ECB296769C081C92D309B4171C6C81`.

I reconstructed the recorded-file comparison using the protected before bytes for feature paths and current bytes for other recorded paths. Each lock had 15 pre-existing fingerprint mismatches and gained this one in the feature diff. All six live `CheckTestLock` invocations exited 1 with “Locked test scope or content changed. Return to Test.” The Stage 6 QA decision approves five named replacement digests. None covers these six records. The feature owns the new mismatch. The earlier drift does not remove the file from their protected scope, and the successful full API run proves execution rather than QA baseline approval. The reviewed evidence contains no superseding or retirement decision for those records. Return to Stage 6 for a recorded QA disposition of the six affected locks, then verify the resulting gates in Converge. The other 15 mismatches preceded this feature.

## Reviewed scope and provenance

- Independently matched the handoff SHA-256 `D182E4F9F72D0E55FF4EDC95C075B23CF8DC8433E4EA13F9E558CB0364C4A63C` and all 20 frozen inputs. The Tasks list and each manifest describe the same 53 unique paths. The protected before directory matches all before entries, including explicit absences. The project checkout and `C:/Users/Admin/AppData/Local/Temp/eym-attendance-stage6-4c9a5c8a` both match the after manifest byte for byte. Reviewed the preserved before-to-after diff with line-ending normalization for display. The recorded checkout HEAD `20cb79fac2b838189a65c615d16e784236a8310c` precedes the review and includes an already dirty worktree baseline.
- PowerShell 7.7.1 `CheckMode` confirmed Hard/Converge. `CheckApprovals` validated the frozen business and Plan records, including the saved user and independent Tech Lead references. Both independent Checklist reports record PASS, and the final QA decision names the exact five replacement digests. I compared those digests to the current locks and matched all recorded file fingerprints in each of the five locks against the tested mirror.
- `CheckTestLock` passed for this feature and `backend-operations-followup`, `catechist-attendance-report-dashboard`, `catechist-qr-attendance`, `current-academic-year`, `frontend-operations-followup`, `lesson-scheduling`, and `web-login-and-access`. Cross-feature lock metadata identifies the six additional records in CVG-LOCK-01 as the remaining overlapping owners.
- `PreviewSnapshot` reproduced the following digest from the saved implementation evidence. Both output records identify it and point to builds and test executions in the verified mirror.

Workflow-Snapshot-SHA256: D8CCD3685E1FCE62BF3BE13A4C75B70EBC8077056C2B65F643225DC006041364

## Executed evidence

| Evidence | Command and observed result |
| --- | --- |
| `test-output.log:1` | `node scripts/verify-attendance-cancellation.mjs`, exit 0. 28 scheduling, 25 reporting, 31 API, 11 component, 9 schedule browser, 3 Overview and 1 live registration case passed, for 108 total. The production build passed. |
| `aggregate-test-output.log:1` | `node scripts/verify-attendance-reporting.mjs`, exit 0. 46 reporting API and 7 reporting browser cases passed. Typecheck, lint, build and OpenAPI drift checks passed. |
| `aggregate-test-output.log:260` | The matching mirror runner invokes `node scripts/verify-catechist-qr-attendance.mjs` via the running Node binary. That runner first invokes `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`. The log records 865 passed, zero failed or skipped, followed by 28 scheduling, 18 pagination, 23 bulk-delete, 145 component, 123 general Chromium and 2 dedicated live QR cases. It records exit 0 for the nested QR and adjacent regression step. Both runner scripts match the tested mirror. |

The earlier Windows temporary Excel cleanup failure and QR PDF clipboard failure have successful evidence on the final snapshot. The cutoff test advances to the persisted end after removing the final check-in and retains the attendance protection assertions. The QR fixture focuses the PDF tab and repeats the copy action while retaining decoded-payload equality and the name checks. The aggregate run completes both formerly failing paths.

## Acceptance and technical review

| Criteria | Result and basis |
| --- | --- |
| AC-01, TC-01 | Supported. `LessonScheduleWriter.cs:65` checks the persisted last occurrence and Vietnam time before saving and again before committing. Cancellation saves status in the transaction and keeps occurrences and roster. `LessonScheduleLifecycleTests.cs:173` covers early, ongoing and gap timing with the overridden end, and line 203 covers rollback when time reaches the cutoff while the write is blocked. The API returns 204 for committed cancellation. |
| AC-02, TC-01, TC-02 | Supported. The cancellation endpoint retains its permission check. The list uses the same last-occurrence ordering and emits the deadline only for permitted, active, unattended schedules with persisted occurrences. Both toolbars and the confirmation check the live cutoff independently of edit and roster eligibility. The tests cover equality, forbidden or missing requests, repeat cancellation, attended rows, stale rejection and browser cutoff. |
| AC-03, TC-03 | Supported. `SqlServerUnitOfWork.cs:31` takes the exclusive transaction-owned schedule gate for cancellation. `SqlCatechistAttendanceStore.cs:24` and line 43 take the shared gate before manual and QR eligibility reads. The waiter observes either the attendance reference or the cancelled schedule. The four SQL contention cases in `RosterTests.cs:265` force both orders for each writer and verify the persisted winner and retained roster. |
| AC-04, TC-04 | Supported. The existing year update grant and transactional sole-current selection remain authoritative. The editor sends `isCurrent: true` only for explicit selection and invalidates affected reads. `RosterTests.cs:527` verifies first selection, replacement, ordinary edit and denied direct update. `academic-years-workspace.test.tsx:59` verifies the ordinary and explicit payloads. |
| AC-05, TC-05 | Supported. The create grant scopes the new registration-context endpoint to an ID-only response. The other year reads keep their grants. The registration editor removes the year selector, uses filtered classroom and division data, and carries the expected year on create. Roster reads and writes keep year scope and mode permissions. `RosterTests.cs:389` through line 475 and the live registration browser cases cover the minimal response, granted roster writes, create-only users and preserved historical rosters. Legacy clients can omit the new marker and the divisions filter. |
| AC-06, TC-05 | Supported. The catalog gate serializes year designation and the guarded create, which checks the marker before roster validation and writes. The missing and changed year responses map to setup or refresh guidance. A failed context fetch has a retry. Refresh clears stale selections and keeps schedule fields. The API and component tests cover the validation, blocked submission and no partial save. |
| AC-07, TC-06 | Supported. `SqlDashboardStore.cs:65` and line 105 enforce active roles, enabled and arranged layouts, configured order, and eligible saved/default/first precedence. The Overview eligibility request is independent of widget year resolution. The widget path rechecks layout eligibility and source access. `DashboardTests.cs:244` and the Overview browser cases verify ordering and missing-year guidance with the selector still available. |
| AC-08, TC-06 | Supported. `ConfiguredDashboard.tsx:523` distinguishes denied or empty eligibility from lookup failure. The retry uses eligibility refetch. The render guards and session/revision-scoped widget cache hide restricted data after access changes. Reporting API and browser tests cover denied, empty, retry and revocation cases. |

The SQL Server and live Chromium results supply executable evidence for the write ordering, current-year trust boundary and Dashboard access rules. The source diff and the passing generated API drift check cover the optional contract fields, new route and division client signature. The changed public failures use stable problem codes and safe UI messages. The scoped diff exposed no new security red flag.

## Review limits

This review used saved executions and read-only verification. Browser evidence covers schedule layouts at 375, 768, 1024 and 1440 CSS pixels and the two cancellation triggers at compact and desktop widths. The saved evidence does not establish a complete manual keyboard, focus or browser console review of the amended forms and Dashboard. The focused tests establish the specified failure and recovery paths. Independent operator review of the original approval conversations remains with the coordinator.

```json workflow-closure
{
    "status":  "fail",
    "blockers":  [
                     "CVG-LOCK-01: Six overlapping QA Test Locks still pin the modified cutoff assertion and fail current verification."
                 ],
    "round":  1,
    "checklistChat":  "mcp:launch:1dd26a306225665c49f2884fdf9b651d3028e9a642256c49123e7d9dcc7d0667",
    "convergeChat":  "mcp:launch:c9f373ef93d94b3c92bbf6ed41a33e85ff3e4a24c9ad180347ca3512fe89ed53",
    "coordinatorChat":  "052ab26b-a942-4a71-b6b8-f2ca3712de47",
    "authorChat":  "/root/senior_dev_resume",
    "reviewTarget":  {
                         "kind":  "snapshot",
                         "before":  {
                                        "path":  "docs/features/attendance-cancellation-and-dashboard/converge-before.json",
                                        "sha256":  "88B6656FFE29C502294A740D06B39648264F17C878CF4C966B29CAF968ECFA62"
                                    },
                         "after":  {
                                       "path":  "docs/features/attendance-cancellation-and-dashboard/converge-after.json",
                                       "sha256":  "D89ABBD1DE80D4127B52A39B95A521D06DB29D5AB21A6B208694D1E337D8138C"
                                   }
                     },
    "snapshot":  [
                     {
                         "path":  "scripts/verify-attendance-cancellation.mjs",
                         "sha256":  "D797D1E1DB983FC2C248C5CE8066F9F1F9AEE22CF9F53E9B261BCF38236E131A"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/Divisions/DivisionEndpoints.cs",
                         "sha256":  "25592DD0095A1D2F2B4909792E73600C7D3DD0853C3F06947B7C686480F92FC2"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
                         "sha256":  "C7D0D98EB8F384CE0B8FDFB2F29296FB2728B946BA03D16F18A6C425DF0D8E27"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
                         "sha256":  "5A53750BC6E7D21076BA8CE337842F045B71BC0384CA4A9DD93C6650E2436535"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
                         "sha256":  "66B279A266AD845FD6726D219A08CDC3F09B77EDE2C6429955D02ACE7692E525"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Divisions/ListDivisions.cs",
                         "sha256":  "0001BE3401C04D0D82837D7EBEE84CB313083AC157238D806286C0AFEBBC7AFA"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
                         "sha256":  "409C689583F4D332458F178DDB0866124FAF221F6629C58CFD305C84B51A70A3"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
                         "sha256":  "9EAADBE26F4CAE96E33CAE2FF162C0A02E9325801983A70021F4C5BD3DAE4C41"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleQueries.cs",
                         "sha256":  "0615715B3A49C320F1C1D2F3F659A4695865C2878C4541FC278FB8FD97D575F1"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
                         "sha256":  "E3542E0D7D391F86995FB48193EA501594205E77E813468759507D3A315F6EDC"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Reports/AttendanceRoster.cs",
                         "sha256":  "AAA810CBCF5C3DE552BB73B8A4D973F31109896664ECEC02A2284A7875BC9156"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
                         "sha256":  "7719FA40CAABD8E9F1B07BE9976C5AC7571EA4F73F082DDB7C71A40A9EA9DD7D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/openapi/v1.json",
                         "sha256":  "3C0CCA329171F17EC97ADFBE944AD6BDE01363285EDE012E77D15C19C8B7A143"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearEditorDialog.tsx",
                         "sha256":  "19C5E58931071E82DD07876710877DEDC6821C481B18C6E6E26E8D66E3D55BDE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
                         "sha256":  "AB6AC490FFECA101CB409429E90BD10A95F6BF81024BBD9F7F63A12CDE08B75E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsLiveService.ts",
                         "sha256":  "382F173FD232C0FC64C65FE1C4FCE92BCC1C043C8AC2CAD9CB3EAADAE00A9E8F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsSchema.ts",
                         "sha256":  "1672735337AF5207B975CDB07446A07E9BE49D941417186F10E51F6B538A1697"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
                         "sha256":  "B7DA7952FC53995342920ECE63843C08DAC04C26DAD290213E86C14B100A1841"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
                         "sha256":  "6BF4B1B9B7B410D6FC427D426FBB8063FB7FF097CBBF1027D158B2DEFCAB0A9F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
                         "sha256":  "156265B32FAB02ABA21C42D7B3C5A9A549AA1C1452ADDB95934EE6E2D2712E8B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
                         "sha256":  "D1153E1A2FE58D7311127654185399998170CEBB65F49695F41502AFCC7AEC30"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleQueryKeys.ts",
                         "sha256":  "5DB905F815307FD8E65069D32D42DD12205892D7F118D2C20FEA41A5E96DA7BB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
                         "sha256":  "297BDB16802947CF19DA390422E5FDDAC9C3FA0512BEB8EDEF4FAB475513F0F7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
                         "sha256":  "1F274CF304696F055826BA56B4EA3B0571D64FDE763A487A01E6D03F015A7D98"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
                         "sha256":  "FAFED00F278E1562B6A7E4C71602D7B143F108F86B6B38166E05F1A4B52DF56F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
                         "sha256":  "B2F5F6FA05DF7BE29622847856D3F03515CC235457A794A164F6DA392D8A3D7F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsLiveService.ts",
                         "sha256":  "125A1245BE8E29A28A8ECCADDB0BABD2D267F155F870867FFB4427F924A729DC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsLiveService.ts",
                         "sha256":  "6A2466FF2C77DBE86F392EBF1146449DE7EDBFE995A6962F4F189536F373E182"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx",
                         "sha256":  "74330700CC5BF37826598F44FF4E27542A4B158543E13F63101056F96B3C73DD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/dashboardLiveService.ts",
                         "sha256":  "3CB9366A45B0C373EFAEBBFCC8982C593CC928FA5D6097E4171E4AD470B8E3A3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionsLiveService.ts",
                         "sha256":  "72C4C863A522C5B37D1DAE1C32D4727061766F5F5A4495A4780295CE0057D0B6"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/divisions/divisions.ts",
                         "sha256":  "A835887106FA6F5D59A53FCB270A657E7029899C8162053357C21ECA4624F337"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
                         "sha256":  "87C6A02290AFED0AD96C8DCDFA0C567176F91D51CE1C60E31AD3204D51E5DC1E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogDivisionsParams.ts",
                         "sha256":  "636BC9D717E64B06339920236A80704A9149E7DC212865C5F2788E52D70FADEE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/index.ts",
                         "sha256":  "F8BEA64623B210F1DA299B0884BC345F63B436133AA0D64E837D6D771E1C2C96"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts",
                         "sha256":  "2A4CF4EB8C2BC1D6985FE3D07AC3F3785D2E8FBA0FCC537FE3583E78AB1B94B7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleDetail.ts",
                         "sha256":  "2ED0428774CD2F7263026D23867DE3894D0A65D0063F97FFDCD9291EF8A837E9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleRegistrationContext.ts",
                         "sha256":  "2F197D4275A9E1AF76796C9553D79F3A02AF964DFEDE23BE1C7E57EE00F54ADC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleSummary.ts",
                         "sha256":  "00AC0564C23536496EDF92A413D11F374073164914720F5B4A6A2DF7AA633102"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/http.ts",
                         "sha256":  "5DFFDFB282B73DAC98CC2B023B7FAE5D7F95636D0739503BA392B377F533A315"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts",
                         "sha256":  "AFBB73FAAA53B908CA328CE315752E0238C7DFFB38C5DE4C6EF9EC687556C546"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts",
                         "sha256":  "D263FB2CFE4ADACCB81C05AE1C3B2C1DE3055748EDFA80FCDB61AC956E1F7FF1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts",
                         "sha256":  "9D8A3BB412D42EE7C46B82B1D73576FF71045332591983B7BF1D9075AEA6F64B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
                         "sha256":  "193BCA08400D68637FEC6FAE1CEC46CABA7B64EF5CED5C8FE1EEC607BDC6D280"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
                         "sha256":  "D96393F506C69545A4E3DFC6F12CB0EFA99A4A9A509F1C4F98DCA4EDB00B3B2F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
                         "sha256":  "E95EB44D01DF2BBFA6F9371A244C3FA5BAE921B4FA9AA2AB2B9DA9AAB97E3CB1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/catechist-attendance.spec.ts",
                         "sha256":  "E9F4EBA5593F022BF1AE5DE5C95F9C4BE20E97BB94121A020F224646E2F4EBFE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts",
                         "sha256":  "BA26851E832D6933201B09883D34BEEDFD6D183D0AEA05A3F2F1A177F0B762F3"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.AttendanceReporting.Tests/DashboardTests.cs",
                         "sha256":  "34659F8E1CE78C89244ECFFEAB8CE6C2BA7AE96F31E23430A7964B0999874C4F"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.AttendanceReporting.Tests/RosterTests.cs",
                         "sha256":  "98F0860057E8F7F10203BCB8B0E880AB75E519EB8D77F121CE886CCDAD824949"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleLifecycleTests.cs",
                         "sha256":  "035EE1FA36CD38713D0EDC94A06A2146A16456E1C3F3EED86E0E254CC78A37ED"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs",
                         "sha256":  "62F467F824D3356CCD7967BF7D496ED298ECB296769C081C92D309B4171C6C81"
                     },
                     {
                         "path":  "workflow.project.json",
                         "sha256":  "374485DD3AE0DA92F9001167CEF84916A6AD9244F5C1ADA416FAF8F42D4CF224"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/spec.business.en.md",
                          "sha256":  "0B86F68EAA84E2588792A98F9E2249837ACB66351C1E5916FD1F954C95736E36"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/spec.technical.en.md",
                          "sha256":  "E3A83A4A6DBAA0802F95BBE79032670FD1C103BA8631DD6DCEB9EC1EB89D3D56"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/plan.en.md",
                          "sha256":  "9C1A4DA786DE63B74DC075F4B9FBF7F52B66CCEEBDF1A6114AE24AF98443E81C"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/analysis.md",
                          "sha256":  "E86423B7A6DD76AEDBC89F2D125A701BB4F00D45918DFCF2A796C5E4B1DC6368"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/tasks.md",
                          "sha256":  "4701B7634F5A280A85E7442B823A15442DAE4AD68B5C02C5CB97A44C2E8ED4D9"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/approval-business.json",
                          "sha256":  "FB8625757C06388CB4690F0531ADF23144F5CD0AE37CCEF4370ACAB762AA21E0"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/approval-plan.json",
                          "sha256":  "04D7044CA54074C9539BD47308A7982AA121DE0454708FBA067B532C49BCD7FD"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/handoff-checklist.md",
                          "sha256":  "B7A103DA0D9E9A5EE9B8B04FCE6B9F5E7D42A38396580A10CAA68CAA71CCCB1A"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/checklist-report.md",
                          "sha256":  "99B97883B2EFA9246487557A9B9BDDFA1A16AEA04D84EE8F42CF70F47599A0C5"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/handoff-checklist-final-amendment.md",
                          "sha256":  "5B910BD22661397FCA6D256B0F383E5125ABE2C1DB02785C128087FF5C32E27E"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/checklist-report-final-amendment.md",
                          "sha256":  "208C80F9D79518E414110C63DF4032D90915CA610719599DEF35342EEAE45749"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/qa-final-amendment-decision.md",
                          "sha256":  "FB94D354680C80701A6BF8AABF85F660B6D9912A232D10D72C1CDD79F3EBD216"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/qa-final-amendment-evidence.md",
                          "sha256":  "393A8E45BC333DFD10AC1C5FEACCA8C1CAD5A6516CACF853D80FFC5AC6B98BD4"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/test-lock.json",
                          "sha256":  "C899F752C8D3CC0F5C3A2AEFB97717E8C3932E445005AD33325D7AAA33DDEAE6"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/implementation-evidence.md",
                          "sha256":  "96122217AE785A13F4046CB9654DA741A5F7EC214BC2FF0791E23D95B6DD91FE"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/final-verification.md",
                          "sha256":  "36DBFF0B3C335E9F6D1114E13C653D88CCD47391616BD0116263274D771A0F32"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/converge-before.json",
                          "sha256":  "88B6656FFE29C502294A740D06B39648264F17C878CF4C966B29CAF968ECFA62"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/converge-after.json",
                          "sha256":  "D89ABBD1DE80D4127B52A39B95A521D06DB29D5AB21A6B208694D1E337D8138C"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/test-output.log",
                          "sha256":  "E9A736AEF8E643516B9B389FFD38CEF6E92E427DF0EAECC0A1E6E218CD7274A0"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/aggregate-test-output.log",
                          "sha256":  "BA6763C09447276FD826710C2B90B41825B7B1EA266F0C23D63B67C47197A391"
                      },
                      {
                          "path":  "docs/features/attendance-cancellation-and-dashboard/handoff-converge.md",
                          "sha256":  "D182E4F9F72D0E55FF4EDC95C075B23CF8DC8433E4EA13F9E558CB0364C4A63C"
                      }
                  ],
    "test":  {
                 "command":  "node scripts/verify-attendance-cancellation.mjs",
                 "exitCode":  0,
                 "evidence":  {
                                  "path":  "docs/features/attendance-cancellation-and-dashboard/test-output.log",
                                  "sha256":  "E9A736AEF8E643516B9B389FFD38CEF6E92E427DF0EAECC0A1E6E218CD7274A0"
                              }
             }
}
```
