Status: PASS

# Hard Stage 8 Converge, round 2

All three round 1 findings are closed. The exact locked integration run exited 0. Both independent export and calendar probe runs passed all four cases.

## Review provenance

- [Independent Converge round 2](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:9cda8fb9d466a68b5244808772f89c6c0b0e8e06935c4173578b27539b78e907), Codex session 01a2d184-27b5-7de0-ae4c-ac484a729b3c, GPT-6.2 Sol with medium reasoning. The handoff requested Standard service tier. The effective tier was not separately observable. The [coordinator](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/46223a21-15c4-461f-bb8b-403925e3b512), [fix author](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa40351d1-cb40-440a-8261-96683607beab%3Adelegate-task%3A4738a4ec-f461-4692-b18f-ff7cd8dcb842) and [Checklist round 6 reviewer](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:3029ffdc2846e796e017a5af1c22c1a61a3ae59a2626d734043510f98c1b1415) used distinct project chats.
- Applied the Codex spec-driven workflow and project-local Pstack blast-radius and principle-prove-it-works. PowerShell 7.6.9 verified mode, recorded approvals and the saved lock.
- The [canonical handoff](handoff-converge.md) matches SHA-256 0D54EB5C639D7A60FC54F5BF477017F2D7F61BE13F48753FDCCA191F84DC796A. All 35 listed inputs matched. Verified all 137 authorized entries, including recorded absences, in the preserved round 1 and round 2 states. The round 1 archive binds the before manifest. The live checkout matches the after manifest and exact pre-run draft. HEAD is b29b114c851800834640830bceb2ae64b40c2f16.
- Reviewed only the new diffs in AttendanceReportWorkspace.tsx, attendanceReportService.ts, ConfiguredDashboard.tsx and DashboardWidgets.tsx. The 11-path regression recovery has its own [independent Standard review](../attendance-regression-recovery/independent-review.en.md).

Workflow-Snapshot-SHA256: 17AFFC5DC6A771D96DEF0B228F7F8546C251595E3CDFFE7E0EA0F41887363399

## Findings reconciled

| Finding | Disposition and evidence |
| --- | --- |
| AR-CVG-01 | Closed. The exact locked run exited 0 and binds both snapshots and the final QA-approved lock. The five workbook fixes passed independent QA's targeted replay. The existing API suite passed 865/865 in the final run. Verified the four independent QA decisions, their candidate fingerprints, and the recovery runner's before-run and after-run hash checks. |
| AR-CVG-02 | Closed, security fix verified. The Report service rejected held nonempty workbooks after same-session export revocation and a downgrade to current-year scope. The workspace started a fresh held request before revocation, then discarded the response without creating an object URL or clicking the download anchor. The authorized control downloaded once. The workspace rechecks current access immediately before download. |
| AR-CVG-03 | Closed. The configured calendar uses the shared month grid. The independent probe observed weekday headers, the upcoming January lesson, the past December lesson via previous-month navigation, the empty February state via next-month navigation, and data removal after grant revocation. The existing calendar callers retain their default props. |

The four new source diffs yielded no additional blocking findings.

## Criterion coverage

| Criteria | Evidence |
| --- | --- |
| AC-01, AC-02, TC-05 | Report API and built-browser Report checks cover year/date defaults, explicit and missing years, scope, search and cohort options. |
| AC-03, AC-04, TC-01, TC-02, TC-03 | Roster, migration, concurrency and scheduling evidence covers inclusive year bounds, legacy schedules, frozen memberships, unopened rebuilds and rollback. Round 1 independently replayed the catalog and schedule writer gates. |
| AC-05, AC-06, AC-08, AC-09, TC-06, TC-07 | API cases cover earliest surviving check-in, start-minute and end boundaries, started and completed lessons, weighted rates, off-roster and unassigned attendance, and deduplication. |
| AC-07, TC-04 | Leave API and register browser cases cover grants, stale versions, audit, roster removal and restoration, reason protection and check-in precedence. |
| AC-10, AC-11, TC-08, TC-09 | Workbook and API cases cover three sheets, unpaged export, literal text, empty output, cleanup and grants. Round 2 independently exercised held export revocation and authorized delivery. |
| AC-11, AC-12, AC-13, TC-10, TC-11, TC-12 | Dashboard API and built-browser cases cover arrangement, role union, saved selection, fallback, revocation, duplicate widgets, weighted series, upcoming data and drill-down. Round 2 independently exercised month navigation and grant revocation. |

The [locked integration log](../../../.artifacts/attendance-regression-recovery/final-integration-reset/integrated-test.log) records 31 feature API, five built-browser acceptance, 865 existing API, 20 scheduling, 18 pagination, 23 bulk-delete, 139 Web unit, 122 adjacent browser and two QR browser cases passing. Typecheck, lint, build and drift verification of 150 generated files exited 0. I verified the frozen full-run evidence and ran the focused probes independently.

The [strengthened probe replay](../../../.artifacts/converge-r1-web-probes/independent-round-2-strengthened.log) ran the actual service, workspace and calendar with controlled HTTP responses and session state in jsdom. It returned exit 0 with four passing tests. Its log SHA-256 is FE5A664D49300FFDD99159ED4C80CE098E97738416EEA75A0E93C272BDFA3BFF.


## Closure integrity check

The canonical CheckClosure command exits 1 at the round-history check. Its archive filter also counts the frozen converge-round-1-web-fixes-evidence.en.md, so it finds three matching files for two completed rounds. The canonical report and round 2 archive are byte-identical, and both numbered archives exist. A read-only diagnostic run limited the filter to numbered archives in memory and passed the remaining checks. The independent review verdict is PASS. Workflow closure remains pending a validator correction.

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "round": 2,
  "checklistChat": "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:3029ffdc2846e796e017a5af1c22c1a61a3ae59a2626d734043510f98c1b1415",
  "convergeChat": "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:9cda8fb9d466a68b5244808772f89c6c0b0e8e06935c4173578b27539b78e907",
  "coordinatorChat": "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/46223a21-15c4-461f-bb8b-403925e3b512",
  "authorChat": "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa40351d1-cb40-440a-8261-96683607beab%3Adelegate-task%3A4738a4ec-f461-4692-b18f-ff7cd8dcb842",
  "reviewTarget": {
    "kind": "snapshot",
    "before": {
      "path": "docs/features/catechist-attendance-report-dashboard/converge-after-manifest.json",
      "sha256": "CA3DB5EC12A2A37A504398F02627FDF8A73AFD7A8960425F795369A43B6468DD"
    },
    "after": {
      "path": "docs/features/catechist-attendance-report-dashboard/converge-after-manifest-round-2.json",
      "sha256": "09BD31ED877483B8AE4005DA5A23041E89008F44127D309E3E481670342A026A"
    }
  },
  "snapshot": [
    {
      "path": "scripts/verify-attendance-reporting.mjs",
      "sha256": "C6C44CB7306435306746BE125B2A81C2C37CED24E4D50FF6406367B8F0DD130E"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
      "sha256": "A19D8135C51BB891FAA500586B5C11F04DADBE230E75D74CEA9871209DAA4CCC"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
      "sha256": "0A50756BB260DC78282454FD57D188B4805B6574A16694D770FF33FDFB5B69A5"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
      "sha256": "45D8FC8FF437D6E209A4F9DDD42AF1E6490F4A0939C7595BDA6A0120BFE79B3C"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/Reports/AttendanceLeaveEndpoints.cs",
      "sha256": "FADF068F63D8797549E238B2A5C0C82F026E57DA873B1440D3D14AE0031CC1C4"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/Reports/AttendanceReportEndpoints.cs",
      "sha256": "365695E305849BE6A3CFD31ECD916DD3F77F80F4F0B85D5C5F2092F1162A9CAB"
    },
    {
      "path": "src/EYMManagement.Api/Dashboards/DashboardEndpoints.cs",
      "sha256": "5674344E520A62670C3351D2822975BC890BA24754049A05861B876B4CC779A7"
    },
    {
      "path": "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
      "sha256": "F1D813B283596DD1F17B7C7FB93B703F4A3A58FD6DFD99A0A7F8F2C9120FC049"
    },
    {
      "path": "src/EYMManagement.Api/Program.cs",
      "sha256": "9DCB370D4FF34F131730DDA4585413E369F717CF2C7B2D42E1CE98B455617B09"
    },
    {
      "path": "src/EYMManagement.Application/Access/AccessContracts.cs",
      "sha256": "4718520FD5BBFA5D66AD6BD49C4899C8CF8DFEBA125525C6D515746A00DABF48"
    },
    {
      "path": "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
      "sha256": "EB7E0E1ADF9BBE55AC30E92D72B89F91E1F9F2A5714ECC4E8B2584A691C0F9D4"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/DeleteAcademicYear.cs",
      "sha256": "5E4A80B5C43F99208E788A22F61C82568272C7BA3254033133BF88B7F568D1F1"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/UpdateAcademicYear.cs",
      "sha256": "389090CF6A15F07632A02FC7351ADE8167AE636D849465369ECD624886D57EE2"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatechistAssignments/CreateCatechistAssignment.cs",
      "sha256": "442F8199C24E470993AB3C7EF03DE69C30B3D7C25D01B1AA519F406D8EFD7B3B"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatechistAssignments/DeleteCatechistAssignment.cs",
      "sha256": "5257E0A60564684ECE11BAF8340DFF7BE53A3A467B0BC7E14487B71F4601FE88"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Catechists/BulkDeleteCatechists.cs",
      "sha256": "B2BFCD296F7F30E837157EE8C9FD13062AF9C423AE375C4DD90C0ED9414B8F0F"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs",
      "sha256": "F59ECB3A31CA64B167C58CB4922A5CDC72D920329D894D45B1D2AD0462A5A0AE"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Catechists/UpdateCatechist.cs",
      "sha256": "D6A329F8FA7E0D311706E0B4096A3784276A4A651D68B4934F8158288B4BB946"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Classrooms/BulkDeleteClassrooms.cs",
      "sha256": "FF1F166E04B5CC3062BCFC95A9BEAF30B6E1A71340BA948702A57CCD546CFBC9"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Classrooms/DeleteClassroom.cs",
      "sha256": "0E55899007F2858497A6B1E34A2E7F2A85DDC447C1A589D788D3A75FD484D247"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Classrooms/UpdateClassroom.cs",
      "sha256": "9C2D641BA77320BA4E7475EB386B089D9F4C7CCE518173A79113F6CAF1C1D292"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Contracts/CatalogBulkDelete.cs",
      "sha256": "A41E62628D1AA4B8D842DDD6E5628CC88A3731C7981BEC69C8C21AA46E7146FC"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Contracts/IUnitOfWork.cs",
      "sha256": "E290DEE7E8A9513EE6E44B3024F84E649E463B468DD5EB01F647A5D3F66DAED8"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Divisions/DeleteDivision.cs",
      "sha256": "0C2860B36DD5741F547C1AC34EC450598EC7A6DD150E19F6F099403D1CD34062"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Divisions/UpdateDivision.cs",
      "sha256": "3212D74E983C38F95E7289CEA11EA88A3923CD415AFCCD8DD4C27836B3EE56E4"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
      "sha256": "2FC4328D07C9B6401C54D3B1E45EEC5B95411C52620764FE580F01673676A264"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
      "sha256": "9ABEE6ADD090C3AA86F953D227A238BB39C7D53D0B6266960EA7D3B454C0F7BE"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
      "sha256": "EF5F38E0CC3A7211F751B7CD2AB89FB6159FDEEAA4D56B0A75674F5FE1403BE9"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Reports/AttendanceLeave.cs",
      "sha256": "E24A29C770FB6FD5C7C1C8BCC418312A24C0CA51B0C0A7EE1C18C5670E183005"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Reports/AttendanceReport.cs",
      "sha256": "AEC47161CF0923DE019583E7D9503F194E4BB2B229D0FCEF143FDDF3824C7851"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Reports/AttendanceRoster.cs",
      "sha256": "A9919651A7DD4BB50A71B24559C2A59A11E2ADB8B7E6C167BE2CD4957B1836D5"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Workbook/Import/CatalogWorkbookImport.cs",
      "sha256": "302A2B5833CA1A6EBBA162FE74908B97644415A5E20E5EA4956D09CF05AA928A"
    },
    {
      "path": "src/EYMManagement.Application/Dashboards/DashboardConfiguration.cs",
      "sha256": "8FBFCEF091753A9388159C521B6EA2F5684FDCFDB7970F9704B7B0F60979DC25"
    },
    {
      "path": "src/EYMManagement.Application/DependencyInjection.cs",
      "sha256": "1C13CB2764D6BA24947FF999434D257ABDAD00E639B9CAAF687CFE86C01A9DBB"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/AttendanceReporting/AttendanceLeave.cs",
      "sha256": "7CE8237CDAEEE27D755BA3F25767D978F2D7B033E8CEA20796570139C0BD9317"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/AttendanceReporting/AttendanceRoster.cs",
      "sha256": "FE600B15311305DE0E6F781723D129CE746BDD129160BAA31D68E9F34CCC15C5"
    },
    {
      "path": "src/EYMManagement.Domain/Dashboards/DashboardLayout.cs",
      "sha256": "EAA68489948006153EC7EF0A77839B5708337FBBF724F008DF93027ECF4293C0"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
      "sha256": "724BD28B265DE1BE7C6F8D9F0AEC08BDAF6E4C80FE03478C29567F894373D39F"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceMonthStorage.cs",
      "sha256": "111938BF2F85587D1468B301E5797EE0F1CCD4F301F532005DD3939481E50D88"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
      "sha256": "A0EA00D98FE9CDC5D74E1DEF332DB6EF2F3641B62F4E357CEB35D80B9D931C19"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/Reports/AttendanceReportWorkbookWriter.cs",
      "sha256": "A48317BCEB37B4E951C96AC3D7E902A84A86570C636B4F11BBB34E4774A18C6A"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/Reports/AttendanceReportingModel.cs",
      "sha256": "96E787380951F9240EFF16D0D7EB0F934207C5BA9A986340D0E669A7DEFD79FE"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/Reports/SqlAttendanceLeaveStore.cs",
      "sha256": "76515BFDCA0B56BA647F0E32766105ACFB7F6576BBCCB1C4FF08A5D88B237DFD"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/Reports/SqlAttendanceReportReader.cs",
      "sha256": "0D13B0D9FBA21DEF6AD1C2E88BD0467F3FC4AB17C94E9D7DA7F67CE33ABB6813"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/Reports/SqlAttendanceRosterStore.cs",
      "sha256": "06A5E1D608A16BB42401C2EE3A347CFACD0F206FD0840C02C82840C553D942EB"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Dashboards/DashboardModel.cs",
      "sha256": "FF3950A1C46A285D0766F8D95FCEB35FB7C81B87A2680AA6CA27226B64D5E278"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Dashboards/SqlDashboardStore.cs",
      "sha256": "8B4BDB40D960D3ADC5B436F8A61CB247C1F527ECBD700768936B79A65402A8AB"
    },
    {
      "path": "src/EYMManagement.Infrastructure/DependencyInjection.cs",
      "sha256": "082C455099CCF5F878DD23A79E12F310EA96656332A72583D777A3178FDF27A0"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs",
      "sha256": "1FFA715D30D60B8AEC395B8341523DFD46A6FB4543343115842CC69D2E8B5F61"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
      "sha256": "2F6F9800DCA3387331AC6804D3833F0A6FD587835DCB8781022A6D43290517E7"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000000_AddAttendanceReporting.Designer.cs",
      "sha256": "0498A70E6D4356EE61178FE8B5D2EAA911FE13D2755ECAF8655C2F9D36DE6FCE"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000000_AddAttendanceReporting.cs",
      "sha256": "C6DABEB1EF431345CB227FEB365B93C8F943D57CC2C1CCBD7BFC34C37BF22C8B"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000100_AddDashboardLayouts.Designer.cs",
      "sha256": "FCBBDAC5A2B6BD308FDA01030BEA79BB4D9FD208B0E4A5492C9F6004CF683C23"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20270101000100_AddDashboardLayouts.cs",
      "sha256": "0A2670E1388C5BA4037A176A1780969FD2B81A6E7903F7702DE2DA7FD9DF31BF"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
      "sha256": "62B922E8E4420F41C3F4B17B8CA897BB32A00DC193675A56F9AE63EEB37986A1"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
      "sha256": "C6ABECF2DEA31FEC68131174AE6577CF9DBA4BB4A8C1CC3B2B49FF2325CE4FBB"
    },
    {
      "path": "src/EYMManagement.Web/openapi/v1.json",
      "sha256": "52B8B9A3F92B47DD3FA08962A810066CE439EC3422F4B586C339A9468A76726B"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/permissions.ts",
      "sha256": "7C3E964D812171034C2F4098184F34F6D759BF5A3C8736D7A99C82255ED469AB"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-reporting/AttendanceReportWorkspace.tsx",
      "sha256": "2FA1DFF5B39E0C21F4B1D433D64CEFC1E33DDDC4AD486FF6532CC5D154F54A1F"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportQuery.ts",
      "sha256": "1653A7ED07B170A0A9CADC7FBBE18AC2B743DB82E6F11A0925463E024A3AA2AE"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportService.ts",
      "sha256": "703A7EFD561BA55BA5D1683FA57BF3641005802FAC1B7366067B04E6017035F3"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-reporting/index.ts",
      "sha256": "73309773B71F9AB84E9E51C2F184612159BF1BFE768D322F959DF4F19FEDB634"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
      "sha256": "D2AB75F6B9EA5D0FD177114BE5763B5E5B35F70BB9989043803D34F76E887435"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
      "sha256": "11DB6EE740BCCD752D6AC985DBC2BBC40720BC8125F58F69762813CCD908003B"
    },
    {
      "path": "src/EYMManagement.Web/src/features/catechist-attendance/AttendanceLeaveDialog.tsx",
      "sha256": "4BE83A6CDD21328195AA4B676AEA1632621BB0B43DEBEEF656B7FB8E7993AC82"
    },
    {
      "path": "src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx",
      "sha256": "0178BA3AE06E96AB9D7C4D6518011C65548D8B5355A0EF5272D0D0363C693039"
    },
    {
      "path": "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceLiveService.ts",
      "sha256": "5026F5B5B8CE850CDDB4C8AAD6CF4405E7A12CBC25B3111E0244973FD145821A"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx",
      "sha256": "E1A62C6C8631F08ADA73649CA57ABB189992972F9CF90A8CA831A9F76D81AF9E"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/DashboardConfigurationWorkspace.tsx",
      "sha256": "DCAB649C992DAE4588DC76584FF0E1BC251426B11DB402ECB5AA04BB6E2CCFAB"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
      "sha256": "D4C8C1AA5C1B9A63637348222450244B574AB440A4312A83BFE2215AC1B5EE07"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
      "sha256": "0761E02B12D775C908E0217B86CAEDDC96FAF04E6DBBE67E7E0F87441010D5C2"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/dashboardLiveService.ts",
      "sha256": "85CC41C85C433AB736FAEAC96938C9B8D939F2BEE2FDB2D05878E09A5FBCFA45"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/index.ts",
      "sha256": "FFEDE3B17B8A592DE8568C619AAF6DFF53CFB4E0827096E13B26563B7ECA7FF8"
    },
    {
      "path": "src/EYMManagement.Web/src/pages/AttendanceReportPage.tsx",
      "sha256": "79EB850B8C7F78092D18956737F9C0CFAADFE3254A86FF93A85FF40608E11444"
    },
    {
      "path": "src/EYMManagement.Web/src/pages/DashboardConfigurationPage.tsx",
      "sha256": "6409F76FA4B96E7EC8B71BEE9CDAB8F806FB01C0A1B12B455AA4B69F18A154CD"
    },
    {
      "path": "src/EYMManagement.Web/src/pages/DashboardPage.tsx",
      "sha256": "502EC462047E28EBEFB05F020CB76E9F6E615D9B3EBF797FDD59D0C2D1AA2918"
    },
    {
      "path": "src/EYMManagement.Web/src/routes/index.tsx",
      "sha256": "E175C2E26395CB95D90799AFFBF0F4901A14408BD102522089005512659C7558"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/attendance-leave/attendance-leave.ts",
      "sha256": "880E85751CFE6D3386BA91AE1869C4E440BBF96E7A0E598C4693BBC05BC7145C"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/attendance-report/attendance-report.ts",
      "sha256": "D5D3E0EFEA83F903ADAF8F9D9D98044DDF4979C42F080AE9AFE306B5B6D878F8"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/dashboards/dashboards.ts",
      "sha256": "D20A00C1974147791948E2469BBDAAA261A846A93B3E0BBA620A92EA5087FD67"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
      "sha256": "2FA2C73CC8AFA18140DAEF7E6533AD4A336741DDD0C081A9D3A6BA122D140232"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveBody.ts",
      "sha256": "304992A9CC1D79CAD89B6261636D19751144B10905778CED2A6A8D548BD85C1F"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveDto.ts",
      "sha256": "61BF0BFF3678BD32AD35BF91C769E27A0C4AFD669A1946A529C68C81634F53F6"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceReportDto.ts",
      "sha256": "D8366602990821E5AC8473FB4D9FD6DB228C1BEFD091E6F38A4CE3C2B8AF1D15"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceReportQuery.ts",
      "sha256": null
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceReportRow.ts",
      "sha256": "AFBC97888EF60E75DD6DE6F64D209BEDDED8F1A855BF254A081B2ED07FB0AE36"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceReportSummary.ts",
      "sha256": "DA539AD5331A1CC1512B6A5369C86B101472FBD43FF42B98E5B89E1441D32E00"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardArrangementBody.ts",
      "sha256": "64E85B70298CBBA38F85353ACEB93C7B4070346A720E7C8A900C6EF799D7D2C9"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardLayoutBody.ts",
      "sha256": "0DD1825B3319144DC8A2268C3C98DA06551932EC6F4FEB6D374C1B86942B41BB"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardLayoutDto.ts",
      "sha256": "40044592FD7AE45A817E1DDCD2ABB5AAC449DAABC0FD165155484C721D9AB974"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardSelectionBody.ts",
      "sha256": "2582C16E6B8D625FA277CA0773DEACAB100093B7FDAEB065A7A281311CCA3292"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetDto.ts",
      "sha256": "EDFD297F81FF74EFECDA54020E85586CDB0BBB34E063040B1D968C64ADF48D4A"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/index.ts",
      "sha256": "C065817A7FC22FC7C9133ACDBD4BA4FB8BB3D3BF928362C7B5E72FEC6FF33252"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonRosterSelection.ts",
      "sha256": "A4D7B969AD82050EE40BB978AF89F255E543C9316A63ABAECA7A228A80288046"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonScheduleCreateBody.ts",
      "sha256": null
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonScheduleDetail.ts",
      "sha256": "C601AA9DF8F30FD3F3CBC774255EAA0EFAF511D0CC38E32BD6CF9816E1F71384"
    },
    {
      "path": "src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts",
      "sha256": "CBCA44476367FB5F627FEA4B7D0945CB18510DB169B5CD98C5D87EFA9C5131DB"
    },
    {
      "path": "src/EYMManagement.Web/tests-attendance-reporting/playwright.config.ts",
      "sha256": "A7CE4E5725649B159D26105D9AC2104D22C1083FC65B6FE8D0413AC71559E914"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/DashboardTests.cs",
      "sha256": "01EBE8A49C82A94E1F7349128091FD316ABD35BF53C734DA4033C01340A19E70"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj",
      "sha256": "E60216E7816022EC4CFCD9B43489E5EBDB4294B060396C8ED1833A9340AB8A2F"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/LeaveTests.cs",
      "sha256": "C5F91EAF9079B398E50767413CB2E02F855C1FD0156AEB1F62869AE7B04CC32B"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportConcurrencyTests.cs",
      "sha256": "935BB9F232CC3B97FA7130409DBF4CF29D7E4E85E01683C7C259DF1D3A8A9FE6"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportMigrationTests.cs",
      "sha256": "FA9236AD0B2D3DDD3479AB874418419BE6ECFC8C08C3AB36147F0A385B95EB63"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportTests.cs",
      "sha256": "F8C842577C30CDC96EA3BA2FFB3F99770A25A8960F6A8003C08E0B9C8ACDAFD4"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportingFixture.cs",
      "sha256": "DD7A9283E6A9472E3C133A678EB8A00CE7B2C1C787F839038775E0B396E76420"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/ReportingWorkloadTests.cs",
      "sha256": "ACC12C2D063E9622FD29A2A435687533851BEEEFFA4748C14B92CF76EE7EEA4C"
    },
    {
      "path": "tests/EYMManagement.Api.AttendanceReporting.Tests/RosterTests.cs",
      "sha256": "D68C7FCE61244276BB181CE3B3DECE1897EAA9E98A2B8E733E363FD67AD8035F"
    },
    {
      "path": "workflow.project.json",
      "sha256": "08D9D97502253CBF5573C7587C7F70F27142C2C89D1DC9CB73BD8EF1C21CCF6D"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
      "sha256": "91E267EFFCFA15D93E7D34A7986B8DB6B427E74E9F0E28216BF0D5B1DB44ECDE"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
      "sha256": "9A5D7FE5CCF06245B7A8C60EE735F7DF36CFE9254786A6A0016598426763A13F"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
      "sha256": "6374735FC81D02E3EECB63D065EAB36C9325B96B84C365291A21C3747E062171"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
      "sha256": "BE284D3F138097E39370FB35C759D4BB38271652FB62E267575B263AD6989305"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
      "sha256": "218BD272AD3AF4910DB17B2B310A5065E2831492F92CD274B15C4F4F6EF373FC"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
      "sha256": "AD7A6F9DC38DCC37266C046133F868DC877A7F30A0CCA9B6AF39B61763935BBE"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
      "sha256": "A1953AEFF86A71F896F4E1E3425B392A7BC16FEAA8A8365049EC154D3322D9F5"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
      "sha256": "A4C9AD6842E3FCE0099C11ACDAD1BA268B6AEF7523205C3A6D059763D9ED4134"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
      "sha256": "64489019C2424DDF7A26655DAD026843EDEC2953D82216EEDB357B01CC6FE48A"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/index.ts",
      "sha256": "252D7A1E6CD60ED38D2C68A4A1BD5C52D9E05B7B172A04D22E995B10258D88D9"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts",
      "sha256": "E166314F824E3AA8609F71523D3A8A593E95BCCCF4568748619B6D4ED9E32CD7"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveAudit.ts",
      "sha256": "19AEF809B4EA1D71D23828F5BA66B5199B8224C5637A356B6F0D06CC0D4EB709"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveReason.ts",
      "sha256": "720142DD1B88F827E901A7478E2879ACF91E1F5946F4E00F3E78A9BA9ADC4232"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceReportOption.ts",
      "sha256": "1495581FC26AC80DC6FB1B050004773FED17C5F67FF4A880986E089E7C0D8C2C"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceReportOptions.ts",
      "sha256": "167CF65E2D8D4A3F14356018548708D3634D8414D4CCC780C9F933DCED081F7D"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/exportAttendanceReportParams.ts",
      "sha256": "6A04C0AE0CB8484789D430F11B9BDDCE5DE5699A22E82178D8491938CD48DE3A"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getAttendanceReportParams.ts",
      "sha256": "A9B1E970FD0E7DC9584C250EF1F2FBD748379DD4D3125B0F3C167F0B47F255B0"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/attendanceLeaveState.ts",
      "sha256": "AD3D6D699A89D560F65DBA5E8578ADF6004FF92E2A6FB0E1ABE929517EA7B7F4"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardArrangementDto.ts",
      "sha256": "496648AD78F9D4BE28AA77FD4B2CA0B4AEE65897AA0C115A2719646DEA2D1710"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardEligibleDto.ts",
      "sha256": "D9A0519FF4086A9CB8916C6FEE5929999042FAF5BF57ADBA53FD66394BC52294"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardLayoutChoice.ts",
      "sha256": "DFC552F7B578062BE0FF9FAD754033B6E8FBD41A0146ECA36F9998A13FE05ECB"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetBody.ts",
      "sha256": "240ADAC4057C71145899F3EA022CB0C7503D7E896E99A322BF2886B2E242F4EC"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetOptions.ts",
      "sha256": "8DAFBD46492D7A0113CABC552A28C07256FF4F231F817EF9826FDDD6E52F6057"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/dashboardWidgetsDto.ts",
      "sha256": "58D14C75B220BFF4B1710C2D4582FE8B4AEE73A7AD868A4CF6699D5D6994FC29"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgets200.ts",
      "sha256": "6716D490829D4623D8C909DE911F5965417C94A0B061AFE11BD51A67D5571C88"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgets200ItemsItem.ts",
      "sha256": "08FAA7F5FF449C2B92A9F3F8243192B4505C390EB045885EECEE0F448AE398A3"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgets200ItemsItemData.ts",
      "sha256": "CE1709399CF9E48BA4BD1ADE35FAAC7E20195095ED0B34BB7A7332BBE9D00842"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getDashboardWidgetsParams.ts",
      "sha256": "1A62FA72D86E59F939D9114F4B5340B21F7A0081DB03788EFFB9E1CE5FA836C8"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/jsonElement.ts",
      "sha256": "57F2A7B1E9274E21D1846166FE5436432D2C5BD24BDC3C6FEE2946035E085506"
    }
  ],
  "artifacts": [
    {
      "path": "docs/features/catechist-attendance-report-dashboard/handoff-converge.md",
      "sha256": "0D54EB5C639D7A60FC54F5BF477017F2D7F61BE13F48753FDCCA191F84DC796A"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/spec.business.en.md",
      "sha256": "DB2728D0C4EACA90C91C762AB0471DA14CC721CDF3D3EBD0379B12287F5A839B"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/spec.technical.en.md",
      "sha256": "20C6926B8A413322DFF2DDF4E5A9767B529D9EB829332062AC3D6AABE9601C46"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/plan.en.md",
      "sha256": "71560894D3929EF79EB407C015009C220A4B4CBDF4B50381B3B708EED1C16BDE"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/analysis.md",
      "sha256": "75DC152CC2446E2ECC7BF5A3FC0BD3158B1B072EC5695E783C6E57D36421070D"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/tasks.md",
      "sha256": "64E5DA53E9AD1C5CD69B7908C33D97DBB4C48780080375D4F24BABB134E8DA09"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/approval-business.json",
      "sha256": "AA460635EF62ADD36B11A9E514453D3A144E4CD499D25D68641502368103CF09"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/approval-plan.json",
      "sha256": "1CAA19FEC324E4269330EE00310FD4CA64B475C8C5BC8F755DAA845457E72E67"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/handoff-checklist.md",
      "sha256": "518E935CF6046EF9C60C5D80F4F448B9BF98D3D7B7FA603C1AF14940AB461A00"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/checklist-report.md",
      "sha256": "119ABBF7E802C890D9677789A1287BCC7F2852C8346D4E3BCAB53B7857CC16EA"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/handoff-checklist-round-6.md",
      "sha256": "ED0ACBC5D1E39010DFD38B0C983D2C73245E9F1B6BFC1C071B4D6AC89579B61A"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/checklist-report-round-6.md",
      "sha256": "CBD4343211209697C5FE0C6AEABAC139692FB96F7AB3F8129A910FB12AC20382"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/test-lock.json",
      "sha256": "2B0A3FC93F1340D7BF3F1F3AAE856A848ED87150FFA7BDA3BCC17C5DB6EE3047"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/dashboard-web-test-relock-review-round-3.en.md",
      "sha256": "739DE91976DB584EAA132EDB3D04DE100EDEE6292D65AAB2B99D3FDDEBDCCA28"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/implementation-evidence.md",
      "sha256": "A3E46BB254D2114F81903EEC73C3BDB26EB1C67B4B57D47B526B370D00B83304"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/converge-round-1.md",
      "sha256": "F56CD93B6074782391A7D6F38311B032DFA4AFB8BA6D6F7AA443E89B151750A7"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/converge-round-1-web-fixes-evidence.en.md",
      "sha256": "CD30D3D835D5B9B7F303B56D51FC804F442771844623BD61D14E4AC498710F16"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/converge-after-manifest.json",
      "sha256": "CA3DB5EC12A2A37A504398F02627FDF8A73AFD7A8960425F795369A43B6468DD"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/converge-after-manifest-round-2.json",
      "sha256": "09BD31ED877483B8AE4005DA5A23041E89008F44127D309E3E481670342A026A"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/legacy-test-lock-impact.json",
      "sha256": "D1647CF9F74315517515E61F2C9ED3CCCB3D45A7AD9DAA322755A012CCF6E24F"
    },
    {
      "path": "docs/features/attendance-regression-recovery/spec.business.en.md",
      "sha256": "39B0FBD9717C8C5217793171AB10F642405B1085625749BF25FAFAC7F5AA8D2F"
    },
    {
      "path": "docs/features/attendance-regression-recovery/plan.en.md",
      "sha256": "BDEE51FF90A6C51D77319B2A46AA259F3948289C1A3ED635F86A963BF2E9F4B3"
    },
    {
      "path": "docs/features/attendance-regression-recovery/workbook-test-qa.en.md",
      "sha256": "FFA50B3199220447D06F805CE3991F3BAD4B24F9FD8CCE7192DEB863D97179DE"
    },
    {
      "path": "docs/features/attendance-regression-recovery/browser-test-qa.en.md",
      "sha256": "C06C3F9D65788351709E6706B6D1054F7C6A2D0E13A1C59285809BA8488DF4B9"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/candidate-manifest.json",
      "sha256": "10BB65658A3875E3B13FD2947533B444E60D6A88FD779793B28065FF0E042BCC"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/browser-candidate-manifest.json",
      "sha256": "72DB14A957D64C4695908709A191DE62C1065F59044906FA74A0C30772B1D6F6"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/final-integration-reset/recovery-snapshot.json",
      "sha256": "D283688B4F80E3A28CB17B4A1BF1CCC42B71BC17671497E057965C10FE49BD59"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/final-integration-reset/recovery-test.log",
      "sha256": "7B07932E1088A3F7B5FB20EB284B1D01B89177C2F11DFD808B0209FAFF4418DA"
    },
    {
      "path": "docs/features/catechist-attendance-report-dashboard/regression-recovery-integration.en.md",
      "sha256": "6FEA7B831B8570EF7B92DAA41CB21405E5C423ECF3D1EEB1B159142C3D4786BD"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/final-integration-reset/integrated-test.log",
      "sha256": "05960D30CA16A77B3776E6422E3AC9D3492930239514F9756057107101C2EC16"
    },
    {
      "path": "docs/features/attendance-regression-recovery/export-retry-test-qa.en.md",
      "sha256": "029BD97CB0987EE2503B4F0526995C2F8688097F898C8784F00AC3D3D02F6F2A"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/export-retry/manifest.json",
      "sha256": "645B863E939B6A4759CF4406D646EB701E66A10A1FFA620D499608FC325373E2"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/final-integration/integrated-test.log",
      "sha256": "B73B91AA7B7F3E26D02FDDF8028B91F496E51D46A43F71279D87C5493994F63C"
    },
    {
      "path": "docs/features/attendance-regression-recovery/reset-teardown-test-qa.en.md",
      "sha256": "B3B343EC3901F160642862DDF9CC068587D1DCE66241AD43ABFE9E456C9973C4"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/reset-teardown/manifest.json",
      "sha256": "C867D3CE033B155EA929EAC72CA25F2394FCA2F3ECA83B03CBED773E3D7A0641"
    },
    {
      "path": ".artifacts/attendance-regression-recovery/final-integration-retry/integrated-test.log",
      "sha256": "159A301360258254B8273EFC560EB101C208841A7BCEE5E0752960886EB6D9AA"
    },
    {
      "path": ".artifacts/converge-r1-web-probes/independent-round-2.test.tsx",
      "sha256": "43656E37CD121D3F590A5ED6C3D88460E517B0BA6FD188D694C23D87D439B09C"
    },
    {
      "path": ".artifacts/converge-r1-web-probes/vitest.independent-round-2.config.mjs",
      "sha256": "5BA5498398F0AA93DF8DC11398BF2BE43D8414209F688650172C8FCC3AD75108"
    },
    {
      "path": ".artifacts/converge-r1-web-probes/independent-round-2-strengthened.log",
      "sha256": "FE5A664D49300FFDD99159ED4C80CE098E97738416EEA75A0E93C272BDFA3BFF"
    }
  ],
  "test": {
    "command": "node scripts/verify-attendance-reporting.mjs",
    "exitCode": 0,
    "evidence": {
      "path": ".artifacts/attendance-regression-recovery/final-integration-reset/integrated-test.log",
      "sha256": "05960D30CA16A77B3776E6422E3AC9D3492930239514F9756057107101C2EC16"
    }
  }
}
```
