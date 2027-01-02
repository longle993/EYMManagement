# Stage 6 QA decision for the final test amendments

Hard / Codex / independent qa-test-engineer. Fresh Codex project chat 01a2d601-db48-7e61-be10-3173763cfca7 (GPT-6.2 Sol Medium). The coordinator and amendment author used T3 thread 052ab26b-a942-4a71-b6b8-f2ca3712de47. Supplemental Checklist passed in this QA context. checklist-report-final-amendment.md SHA-256 208C80F9D79518E414110C63DF4032D90915CA610719599DEF35342EEAE45749.

**Replacement candidates: APPROVED for all five exact digests below. Aggregate verification: OPEN.** The final reporting aggregate exited 1 during Excel temporary file cleanup. Its nested QR aggregate stopped at the API failure. The targeted replays and earlier passing subruns support the QA decisions on the amended tests. Aggregate closure requires a successful run on the approved snapshot.

## Exact candidate decisions

PowerShell 7.7.1 ran workflow/scripts/Verify-Workflow.ps1 PreviewTests for each owner in order, with -ProjectRoot C:/Users/Admin/AppData/Local/Temp/eym-attendance-stage6-4c9a5c8a and -Evidence docs/features/attendance-cancellation-and-dashboard/qa-final-amendment-evidence.md. All commands exited 0 and matched the frozen digests. The candidate evidence SHA-256 is 393A8E45BC333DFD10AC1C5FEACCA8C1CAD5A6516CACF853D80FFC5AC6B98BD4. PreviewSnapshot with the mirror's implementation-evidence.md reproduced D8CCD3685E1FCE62BF3BE13A4C75B70EBC8077056C2B65F643225DC006041364. The frozen 53-path manifest also matched the files independently.

The existing five lock files matched across the checkout and mirror, and CheckTestLock passed for all five in the primary checkout. Compared with the existing lock, each candidate retains its exact command, file set, scoped files and directories, and directory exclusions. The only protected fingerprints that change are the approved cutoff test and QR fixture, in the owner scopes shown below.

| Owner | Decision and exact digest | Locked command | Protected file count and changes |
| --- | --- | --- | --- |
| attendance-cancellation-and-dashboard | APPROVED A2E0FF0C986DF96A9F55ED28BE9EFF6B950B58FAAC7FFF58CD51D8594E950DBE | node scripts/verify-attendance-cancellation.mjs | 36 files. qrFixture.ts. Exact final run passed 108 tests. |
| backend-operations-followup | APPROVED 81799C5B001A9D39F6C0166FC329A7D31F7C6FE8910564B9159570216D093DDA | node scripts/verify-backend-operations.mjs | 69 files. AttendanceContractTests.cs. Exact run passed 78 API and 3 scheduling tests after the cutoff change. The subsequent QR fixture change is outside this scope. |
| catechist-attendance-report-dashboard | APPROVED 8C300E5E545D0931FD3E9A3AFAEFAFD101213F8AF5204E0DF6CFFDE0286BE6B6 | node scripts/verify-attendance-reporting.mjs | 161 files. Both amended files. The final reporting API and browser runs passed, and the two amended behaviors have targeted green evidence. Reporting aggregate closure is open. |
| catechist-qr-attendance | APPROVED 4D47F1B6617F66105D795012CD651A46E86DCF800BEF753A8E8DDB9A23191BFB | node scripts/verify-catechist-qr-attendance.mjs | 143 files. Both amended files. The final live QR suite passed both cases. The nested aggregate's final API run failed on Excel cleanup before reaching the live browser suite. |
| current-academic-year | APPROVED A3C520BFFCBAB3EEBB49BCC965ACD42716A29AAE045EF10D76D35000724483DE | dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts | 70 files. AttendanceContractTests.cs. The exact API invocation passed 865/865 in the preceding nested run after the cutoff change. The subsequent QR-only change is outside this scope. The final invocation returned the cleanup failure described below. |

## Evidence and outstanding verification

All eight log hashes match the frozen evidence. The first four paths below are within docs/features/attendance-cancellation-and-dashboard in the mirror, except final-reporting-output.log, which is stored in that feature directory in the primary checkout. The .stage6 paths are relative to the mirror root.

| Log | Verified SHA-256 | Observed result |
| --- | --- | --- |
| test-output.log | E9A736AEF8E643516B9B389FFD38CEF6E92E427DF0EAECC0A1E6E218CD7274A0 | Exact focused feature command, 108 passed, exit 0. |
| final-reporting-output.log | 67290CC4F448CA37CAD3BE05A326190D16197A173BB13C184857404CB102A950 | Reporting API 46/46 and browser 7/7. Nested API 864/865, exit 1. The output-limit case of Late_export_failure_precedes_attachment_and_releases_stage failed when Windows denied access to owner.lock during cleanup. |
| final-qr-output.log | 834D82B1F5A1DA880F51DB9D47BE045B2D323F08BE33893BDA2F0D5BC6F782E3 | Dedicated live QR command, 2 passed, exit 0. |
| final-excel-replay-output.log | F2AF982CA54241B7A23DE4289B31F08572AE2B26B6B6338B49517ADF9625EBE7 | Isolated replay of that Excel theory, 3 passed, exit 0. |
| .stage6/cutoff-final-cutoff.log | 5F819D33E7D9D84E9366C88AD0E04ED735947FFFE8BA450E4272044AB3291C6D | Approved cutoff and attendance protection test, 1 passed, exit 0. |
| .stage6/cutoff-final-backend.log | 07D11261C98C58B6F16E8B0CA90990870F6D9573FECB47AF2A122596FCF5B3D1 | Exact backend owner command after cutoff edit, 81 passed, exit 0. |
| .stage6/cutoff-final-reporting-retry.log | D55F365DF0AD6D071287D753D7113125F0FFA07A8706F6F8B1605A854C57703B | The previous reporting attempt passed the complete 865-case API project and intermediate QR regressions. The dedicated live QR PDF name poll failed, exit 1. |
| .stage6/cutoff-final-qr-pdf-focused.log | CA554EC9989640BB0C3CFCF32025AF1AB0D7EF88BCB33E58014E8A3866B51817 | After the fixture edit, the focused live scanner and PDF case passed on each of five iterations, exit 0. |

The cutoff amendment checks the approved change in observable API behavior on the existing implementation. It retains the independent attendance blockers and catechist deletion assertions. The QR amendment addresses the observed clipboard poll failure while retaining decoded payload equality and the existing normalized name checks. The Excel cleanup failure occurred outside both amendments. Its isolated replay passed, and the end-to-end aggregate remains open.

These decisions are for coordinator use when recording the exact replacements. This review used the saved executions and read-only workflow verification commands.
