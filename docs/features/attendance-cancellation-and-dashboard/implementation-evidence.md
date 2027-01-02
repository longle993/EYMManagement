# Final Stage 7 implementation evidence

Initial implementation evidence is in implementation-report.md. The final amendment changes only the existing API cutoff assertion and the QR PDF clipboard retry. The snapshot below binds the exact focused verification and the linked owner verification to the preserved candidate.

```json workflow-closure
{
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
  ]
}
```
