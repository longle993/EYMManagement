Status: PASS

# Independent Converge review

Hard / Codex / reviewer, round 2. Fresh Codex project chat `01a2d62b-7e5b-79a3-b7a3-47843dbd91e7` (GPT-6.2 Sol Medium), T3 context `mcp:launch:589199024204f175b19aba3b0bd0246ba627cba872d9783933e9ca59c361c76c`. This context is distinct from the coordinator, implementation author, Stage 6 QA approver, both Checklist chats, and round 1 reviewer. Both Checklist references are recorded in the frozen handoffs.

## CVG-LOCK-01 resolved

The six replacement records match the candidate digests independently approved by Stage 6 QA `/root/qa_test_engineer_overlap`. Each record names the QA context, references the verified decision hash, binds the frozen QA evidence, and provides a replacement reason. Each archived predecessor matches the SHA-256 in the QA evidence. Comparing each pair confirmed that the exact command, configured roots, and original file membership were preserved. Each replacement includes four existing Backend Operations tests whose fingerprints match that owner's lock. Of the 16 updated fingerprints per lock, 15 reconcile pre-existing drift. The sole updated file within the feature scope is `AttendanceContractTests.cs`, which moved from `8F77931D0698C3DFC25AEE9D60BEF4CE6A6BEC2D227910D230B521CAB6FDF446` to the tested `62F467F824D3356CCD7967BF7D496ED298ECB296769C081C92D309B4171C6C81`.

PowerShell 7 `Verify-Workflow.ps1 PreviewTests <owner> -Evidence docs/features/attendance-cancellation-and-dashboard/qa-overlap-evidence.md` reproduced all six approved digests. Every protected file fingerprint also matched the immutable tested mirror. Read-only `Verify-Workflow.ps1 CheckTestLock <feature-id>` passed for these six owners and the eight originally passing records for this feature, `backend-operations-followup`, `catechist-attendance-report-dashboard`, `catechist-qr-attendance`, `current-academic-year`, `frontend-operations-followup`, `lesson-scheduling`, and `web-login-and-access`.

| Owner | Verified approved candidate digest | Verified execution |
| --- | --- | --- |
| account-catechist-and-year-access | `C1770B22A486570048A662879ACD36591C68C62D97E6887DAEE7509A2F9DB5BC` | Nested full API, 865 passed |
| jwt-identity | `849B919AEF677B7415E5B9F6381BC637D9AF5EE0E285BD2750FD9085C08FC8C9` | Owner filter, 176 passed |
| catalog-excel-openapi-followup | `9A76EA32BCE219BF5E6E1364587FD0BF3EC61B31BFBB16A722E75F31E12A5531` | Owner filter, 2 passed |
| excel-import-export | `FE1F6084FF4C391FB9644900AC5B65127ECE01168EC70C9F6112F02DBA8F9448` | Owner filter, 279 passed |
| catechist-attendance | `6D0B3E9FE7FD4C958DAFBEB4775D64384F455C80519578025F30195F2B23F354` | Nested full API, 865 passed |
| catechist-classroom-excel | `C4F7E43E9F8285FAA3E6F72A1390D4894F7250CAC5BABB53AF1F7DA781F8E520` | Owner filter, 44 passed |

Line 2 in each fingerprinted `owner-test-output-<owner>.log` matches the exact locked command and filter. Each log reports exit 0, zero failures and zero skips, and the same snapshot digest. The byte-matching reporting and QR runners establish the exact command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` for the two unfiltered owners. The aggregate log records zero failures and skips for that command and exit 0 for both the nested QR step and the full aggregate.

## Tested state and prior findings

Both round 2 manifests have identical bytes at distinct paths. They match the round 1 reviewed snapshot, the exact Tasks scope, and all 53 paths in both the checkout and the immutable tested mirror. `PreviewSnapshot` reproduced the saved implementation evidence digest. `CheckMode` confirmed Hard / Converge.

Workflow-Snapshot-SHA256: D8CCD3685E1FCE62BF3BE13A4C75B70EBC8077056C2B65F643225DC006041364

The frozen `test-output.log` records `node scripts/verify-attendance-cancellation.mjs` with exit 0 and 108 passing cases. The frozen `aggregate-test-output.log` records `node scripts/verify-attendance-reporting.mjs` with exit 0. Both bind to the same tested snapshot. Round 1's review of AC-01 through AC-08 and TC-01 through TC-06 carries forward on those identical bytes. Its final aggregate still covers the prior Windows Excel cleanup and QR PDF clipboard failures. CVG-LOCK-01 was the sole open blocker and the six verified replacements resolve it.

This review used saved test executions and read-only workflow checks. The coordinator archives this report and runs CheckClosure.

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "round": 2,
  "checklistChat": "mcp:launch:0cfc0db55e2a652c918493dc97455679ada2e755df73c7184403d3f840a1c24a",
  "convergeChat": "mcp:launch:589199024204f175b19aba3b0bd0246ba627cba872d9783933e9ca59c361c76c",
  "coordinatorChat": "052ab26b-a942-4a71-b6b8-f2ca3712de47",
  "authorChat": "/root/senior_dev_resume",
  "reviewTarget": {
    "kind": "snapshot",
    "before": {
      "path": "docs/features/attendance-cancellation-and-dashboard/converge-round-2-before.json",
      "sha256": "D89ABBD1DE80D4127B52A39B95A521D06DB29D5AB21A6B208694D1E337D8138C"
    },
    "after": {
      "path": "docs/features/attendance-cancellation-and-dashboard/converge-after.json",
      "sha256": "D89ABBD1DE80D4127B52A39B95A521D06DB29D5AB21A6B208694D1E337D8138C"
    }
  },
  "snapshot": [
    {
      "path": "scripts/verify-attendance-cancellation.mjs",
      "sha256": "D797D1E1DB983FC2C248C5CE8066F9F1F9AEE22CF9F53E9B261BCF38236E131A"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/Divisions/DivisionEndpoints.cs",
      "sha256": "25592DD0095A1D2F2B4909792E73600C7D3DD0853C3F06947B7C686480F92FC2"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
      "sha256": "C7D0D98EB8F384CE0B8FDFB2F29296FB2728B946BA03D16F18A6C425DF0D8E27"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
      "sha256": "5A53750BC6E7D21076BA8CE337842F045B71BC0384CA4A9DD93C6650E2436535"
    },
    {
      "path": "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
      "sha256": "66B279A266AD845FD6726D219A08CDC3F09B77EDE2C6429955D02ACE7692E525"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Divisions/ListDivisions.cs",
      "sha256": "0001BE3401C04D0D82837D7EBEE84CB313083AC157238D806286C0AFEBBC7AFA"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
      "sha256": "409C689583F4D332458F178DDB0866124FAF221F6629C58CFD305C84B51A70A3"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
      "sha256": "9EAADBE26F4CAE96E33CAE2FF162C0A02E9325801983A70021F4C5BD3DAE4C41"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleQueries.cs",
      "sha256": "0615715B3A49C320F1C1D2F3F659A4695865C2878C4541FC278FB8FD97D575F1"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
      "sha256": "E3542E0D7D391F86995FB48193EA501594205E77E813468759507D3A315F6EDC"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Reports/AttendanceRoster.cs",
      "sha256": "AAA810CBCF5C3DE552BB73B8A4D973F31109896664ECEC02A2284A7875BC9156"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
      "sha256": "7719FA40CAABD8E9F1B07BE9976C5AC7571EA4F73F082DDB7C71A40A9EA9DD7D"
    },
    {
      "path": "src/EYMManagement.Web/openapi/v1.json",
      "sha256": "3C0CCA329171F17EC97ADFBE944AD6BDE01363285EDE012E77D15C19C8B7A143"
    },
    {
      "path": "src/EYMManagement.Web/src/features/academic-years/AcademicYearEditorDialog.tsx",
      "sha256": "19C5E58931071E82DD07876710877DEDC6821C481B18C6E6E26E8D66E3D55BDE"
    },
    {
      "path": "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
      "sha256": "AB6AC490FFECA101CB409429E90BD10A95F6BF81024BBD9F7F63A12CDE08B75E"
    },
    {
      "path": "src/EYMManagement.Web/src/features/academic-years/academicYearsLiveService.ts",
      "sha256": "382F173FD232C0FC64C65FE1C4FCE92BCC1C043C8AC2CAD9CB3EAADAE00A9E8F"
    },
    {
      "path": "src/EYMManagement.Web/src/features/academic-years/academicYearsSchema.ts",
      "sha256": "1672735337AF5207B975CDB07446A07E9BE49D941417186F10E51F6B538A1697"
    },
    {
      "path": "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
      "sha256": "B7DA7952FC53995342920ECE63843C08DAC04C26DAD290213E86C14B100A1841"
    },
    {
      "path": "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
      "sha256": "6BF4B1B9B7B410D6FC427D426FBB8063FB7FF097CBBF1027D158B2DEFCAB0A9F"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
      "sha256": "156265B32FAB02ABA21C42D7B3C5A9A549AA1C1452ADDB95934EE6E2D2712E8B"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
      "sha256": "D1153E1A2FE58D7311127654185399998170CEBB65F49695F41502AFCC7AEC30"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleQueryKeys.ts",
      "sha256": "5DB905F815307FD8E65069D32D42DD12205892D7F118D2C20FEA41A5E96DA7BB"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
      "sha256": "297BDB16802947CF19DA390422E5FDDAC9C3FA0512BEB8EDEF4FAB475513F0F7"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
      "sha256": "1F274CF304696F055826BA56B4EA3B0571D64FDE763A487A01E6D03F015A7D98"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
      "sha256": "FAFED00F278E1562B6A7E4C71602D7B143F108F86B6B38166E05F1A4B52DF56F"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
      "sha256": "B2F5F6FA05DF7BE29622847856D3F03515CC235457A794A164F6DA392D8A3D7F"
    },
    {
      "path": "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsLiveService.ts",
      "sha256": "125A1245BE8E29A28A8ECCADDB0BABD2D267F155F870867FFB4427F924A729DC"
    },
    {
      "path": "src/EYMManagement.Web/src/features/classrooms/classroomsLiveService.ts",
      "sha256": "6A2466FF2C77DBE86F392EBF1146449DE7EDBFE995A6962F4F189536F373E182"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx",
      "sha256": "74330700CC5BF37826598F44FF4E27542A4B158543E13F63101056F96B3C73DD"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/dashboardLiveService.ts",
      "sha256": "3CB9366A45B0C373EFAEBBFCC8982C593CC928FA5D6097E4171E4AD470B8E3A3"
    },
    {
      "path": "src/EYMManagement.Web/src/features/divisions/divisionsLiveService.ts",
      "sha256": "72C4C863A522C5B37D1DAE1C32D4727061766F5F5A4495A4780295CE0057D0B6"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/divisions/divisions.ts",
      "sha256": "A835887106FA6F5D59A53FCB270A657E7029899C8162053357C21ECA4624F337"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
      "sha256": "87C6A02290AFED0AD96C8DCDFA0C567176F91D51CE1C60E31AD3204D51E5DC1E"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getApiCatalogDivisionsParams.ts",
      "sha256": "636BC9D717E64B06339920236A80704A9149E7DC212865C5F2788E52D70FADEE"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/index.ts",
      "sha256": "F8BEA64623B210F1DA299B0884BC345F63B436133AA0D64E837D6D771E1C2C96"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts",
      "sha256": "2A4CF4EB8C2BC1D6985FE3D07AC3F3785D2E8FBA0FCC537FE3583E78AB1B94B7"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonScheduleDetail.ts",
      "sha256": "2ED0428774CD2F7263026D23867DE3894D0A65D0063F97FFDCD9291EF8A837E9"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonScheduleRegistrationContext.ts",
      "sha256": "2F197D4275A9E1AF76796C9553D79F3A02AF964DFEDE23BE1C7E57EE00F54ADC"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonScheduleSummary.ts",
      "sha256": "00AC0564C23536496EDF92A413D11F374073164914720F5B4A6A2DF7AA633102"
    },
    {
      "path": "src/EYMManagement.Web/src/services/http.ts",
      "sha256": "5DFFDFB282B73DAC98CC2B023B7FAE5D7F95636D0739503BA392B377F533A315"
    },
    {
      "path": "src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts",
      "sha256": "AFBB73FAAA53B908CA328CE315752E0238C7DFFB38C5DE4C6EF9EC687556C546"
    },
    {
      "path": "src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts",
      "sha256": "D263FB2CFE4ADACCB81C05AE1C3B2C1DE3055748EDFA80FCDB61AC956E1F7FF1"
    },
    {
      "path": "src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts",
      "sha256": "9D8A3BB412D42EE7C46B82B1D73576FF71045332591983B7BF1D9075AEA6F64B"
    },
    {
      "path": "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
      "sha256": "193BCA08400D68637FEC6FAE1CEC46CABA7B64EF5CED5C8FE1EEC607BDC6D280"
    },
    {
      "path": "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
      "sha256": "D96393F506C69545A4E3DFC6F12CB0EFA99A4A9A509F1C4F98DCA4EDB00B3B2F"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
      "sha256": "E95EB44D01DF2BBFA6F9371A244C3FA5BAE921B4FA9AA2AB2B9DA9AAB97E3CB1"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/catechist-attendance.spec.ts",
      "sha256": "E9F4EBA5593F022BF1AE5DE5C95F9C4BE20E97BB94121A020F224646E2F4EBFE"
    },
    {
      "path": "src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts",
      "sha256": "BA26851E832D6933201B09883D34BEEDFD6D183D0AEA05A3F2F1A177F0B762F3"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/DashboardTests.cs",
      "sha256": "34659F8E1CE78C89244ECFFEAB8CE6C2BA7AE96F31E23430A7964B0999874C4F"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/RosterTests.cs",
      "sha256": "98F0860057E8F7F10203BCB8B0E880AB75E519EB8D77F121CE886CCDAD824949"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleLifecycleTests.cs",
      "sha256": "035EE1FA36CD38713D0EDC94A06A2146A16456E1C3F3EED86E0E254CC78A37ED"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs",
      "sha256": "62F467F824D3356CCD7967BF7D496ED298ECB296769C081C92D309B4171C6C81"
    },
    {
      "path": "workflow.project.json",
      "sha256": "374485DD3AE0DA92F9001167CEF84916A6AD9244F5C1ADA416FAF8F42D4CF224"
    }
  ],
  "artifacts": [
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/spec.business.en.md",
      "sha256": "0B86F68EAA84E2588792A98F9E2249837ACB66351C1E5916FD1F954C95736E36"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/spec.technical.en.md",
      "sha256": "E3A83A4A6DBAA0802F95BBE79032670FD1C103BA8631DD6DCEB9EC1EB89D3D56"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/plan.en.md",
      "sha256": "9C1A4DA786DE63B74DC075F4B9FBF7F52B66CCEEBDF1A6114AE24AF98443E81C"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/analysis.md",
      "sha256": "E86423B7A6DD76AEDBC89F2D125A701BB4F00D45918DFCF2A796C5E4B1DC6368"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/tasks.md",
      "sha256": "4701B7634F5A280A85E7442B823A15442DAE4AD68B5C02C5CB97A44C2E8ED4D9"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/approval-business.json",
      "sha256": "FB8625757C06388CB4690F0531ADF23144F5CD0AE37CCEF4370ACAB762AA21E0"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/approval-plan.json",
      "sha256": "04D7044CA54074C9539BD47308A7982AA121DE0454708FBA067B532C49BCD7FD"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/handoff-checklist.md",
      "sha256": "B7A103DA0D9E9A5EE9B8B04FCE6B9F5E7D42A38396580A10CAA68CAA71CCCB1A"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/checklist-report.md",
      "sha256": "99B97883B2EFA9246487557A9B9BDDFA1A16AEA04D84EE8F42CF70F47599A0C5"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/handoff-checklist-final-amendment.md",
      "sha256": "5B910BD22661397FCA6D256B0F383E5125ABE2C1DB02785C128087FF5C32E27E"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/checklist-report-final-amendment.md",
      "sha256": "208C80F9D79518E414110C63DF4032D90915CA610719599DEF35342EEAE45749"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/qa-final-amendment-decision.md",
      "sha256": "FB94D354680C80701A6BF8AABF85F660B6D9912A232D10D72C1CDD79F3EBD216"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/qa-final-amendment-evidence.md",
      "sha256": "393A8E45BC333DFD10AC1C5FEACCA8C1CAD5A6516CACF853D80FFC5AC6B98BD4"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/test-lock.json",
      "sha256": "C899F752C8D3CC0F5C3A2AEFB97717E8C3932E445005AD33325D7AAA33DDEAE6"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/implementation-evidence.md",
      "sha256": "96122217AE785A13F4046CB9654DA741A5F7EC214BC2FF0791E23D95B6DD91FE"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/final-verification.md",
      "sha256": "36DBFF0B3C335E9F6D1114E13C653D88CCD47391616BD0116263274D771A0F32"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/converge-after.json",
      "sha256": "D89ABBD1DE80D4127B52A39B95A521D06DB29D5AB21A6B208694D1E337D8138C"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/test-output.log",
      "sha256": "E9A736AEF8E643516B9B389FFD38CEF6E92E427DF0EAECC0A1E6E218CD7274A0"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/aggregate-test-output.log",
      "sha256": "BA6763C09447276FD826710C2B90B41825B7B1EA266F0C23D63B67C47197A391"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/handoff-converge.md",
      "sha256": "D182E4F9F72D0E55FF4EDC95C075B23CF8DC8433E4EA13F9E558CB0364C4A63C"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/handoff-converge-round-2.md",
      "sha256": "DCA54038C2970FF415580D9A3FA083DA88CF5F21F65CFBFE200D2FB714AFE46C"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/converge-round-1.md",
      "sha256": "5652997D9C05B547D5DBD4281FD9261310D8DF0E4270CE87CFFEBEE518EC491A"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/converge-round-2-before.json",
      "sha256": "D89ABBD1DE80D4127B52A39B95A521D06DB29D5AB21A6B208694D1E337D8138C"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/qa-overlap-evidence.md",
      "sha256": "19FA376858D81F0181A75F597D30220DA64E174E65FF2455BFF4DE5F38BA7FF6"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/qa-overlap-candidates.json",
      "sha256": "E5C653E81AD81B95E59C041FA8BE84A7016C83AD0E6C003F8B0DBACA1C53BE42"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/qa-overlap-decision.md",
      "sha256": "D6388E7D9A95E949265B5FF7E8E0F493A1EA932859BE97B4A5ACADCFAEC38DAA"
    },
    {
      "path": "docs/features/account-catechist-and-year-access/test-lock.json",
      "sha256": "2A56107BBF74FAA056440A82B4F0981B1B8EBF54DA3E4CD3DE5916A253C0A7F0"
    },
    {
      "path": "docs/features/account-catechist-and-year-access/test-lock-history/17B0842C2B83065283342BD9082175D7E5689BE3E2C0B7267981735FB7DD1009.json",
      "sha256": "740BFF729924EA8E356165BF07D4E684E5439AD5F386C9DEAE2B81C80572A015"
    },
    {
      "path": "docs/features/jwt-identity/test-lock.json",
      "sha256": "8A3589D253FAA8117C60ACFF7F7EEB1CA7C84D02B6DD5D3D7301030A8E12888B"
    },
    {
      "path": "docs/features/jwt-identity/test-lock-history/17B0842C2B83065283342BD9082175D7E5689BE3E2C0B7267981735FB7DD1009.json",
      "sha256": "0E38E5718CBF7598B0190DBF0632CF68CC6C2CA4C2B13829F561F7F30FC751C5"
    },
    {
      "path": "docs/features/catalog-excel-openapi-followup/test-lock.json",
      "sha256": "F350124F608F0A7EF4A5314D4CE58D4A2556047D5AAF03099270DD6C362CA583"
    },
    {
      "path": "docs/features/catalog-excel-openapi-followup/test-lock-history/17B0842C2B83065283342BD9082175D7E5689BE3E2C0B7267981735FB7DD1009.json",
      "sha256": "CA2538D456B7D25F127E82C2F0572CE70DA7BB73E16C64485BAC423DE96E7320"
    },
    {
      "path": "docs/features/excel-import-export/test-lock.json",
      "sha256": "4BDFFE06554FA0363B30BC4CA14D75D1FD74D34E16BB8CF12783A8E83896FB4C"
    },
    {
      "path": "docs/features/excel-import-export/test-lock-history/17B0842C2B83065283342BD9082175D7E5689BE3E2C0B7267981735FB7DD1009.json",
      "sha256": "8386509C10C8D39837A559AF51B7B867860EC64F2AC63A06572026A3D6D16A29"
    },
    {
      "path": "docs/features/catechist-attendance/test-lock.json",
      "sha256": "996B42E016635FED0C9AFA1053B989534979C8087B60F09DC9699FCF76F86614"
    },
    {
      "path": "docs/features/catechist-attendance/test-lock-history/17B0842C2B83065283342BD9082175D7E5689BE3E2C0B7267981735FB7DD1009.json",
      "sha256": "3B7FA518E058A9B8C17523BAFF8DDD96A78B57476351BE39C71944339914CBDB"
    },
    {
      "path": "docs/features/catechist-classroom-excel/test-lock.json",
      "sha256": "1D084BB1026D4DE9241AC65DB23C1B7CF4EA2813A42398A1F42D260A30368972"
    },
    {
      "path": "docs/features/catechist-classroom-excel/test-lock-history/17B0842C2B83065283342BD9082175D7E5689BE3E2C0B7267981735FB7DD1009.json",
      "sha256": "212E99E95D9A6B58A4C338A0AA449F610E0EAEBB2ACEEE1FFBC7D62DF28CC8E1"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/owner-test-output-jwt-identity.log",
      "sha256": "64709DDB3E83D0C18BFE20452BCD81A2287AAF00E48886FCF18E7222E267FA0B"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/owner-test-output-catalog-excel-openapi-followup.log",
      "sha256": "8007C7646283D7769498E3263E5D97D3C26EE57454FDD813F0C38F77F83462AE"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/owner-test-output-excel-import-export.log",
      "sha256": "6BB3245731ED4B3F90A4778C4E0D79C0BF0C138D2D63F7A3475C1CE90519EFD1"
    },
    {
      "path": "docs/features/attendance-cancellation-and-dashboard/owner-test-output-catechist-classroom-excel.log",
      "sha256": "9AA0DA5C1D989604CC390043EE16E89B2218C945E96FAF48F95DB1D5AB1FA194"
    }
  ],
  "test": {
    "command": "node scripts/verify-attendance-cancellation.mjs",
    "exitCode": 0,
    "evidence": {
      "path": "docs/features/attendance-cancellation-and-dashboard/test-output.log",
      "sha256": "E9A736AEF8E643516B9B389FFD38CEF6E92E427DF0EAECC0A1E6E218CD7274A0"
    }
  }
}
```
