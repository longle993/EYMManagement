# Stage 7 Report Web implementation evidence (Units 3 and 5)

All three focused live Report Web acceptance scenarios (**AC-03**, **AC-07**, **AC-01**) **PASSED** against the freshly built Web bundle and isolated HTTPS LocalDB API fixture under the QA-approved replacement test lock (`E170882B2C9B984D26D0B0687218B70F207DCDBA1FA6577CB341DE13D19B0427`, [web-test-relock-review-round-2.en.md](web-test-relock-review-round-2.en.md)). No Dashboard files, test files, locks, backend code, or workflow state files were modified.

## AC-07 production defect fix summary

- **Register workspace ([CatechistAttendanceWorkspace.tsx](../../../src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx)):**
  - Gated the open `"leave"` dialog on `canManageLeave` (any of `CATECHIST_ATTENDANCE_LEAVE:{VIEW,CREATE,UPDATE,DELETE}`).
  - Added an access-revocation effect that immediately cancels and removes `["catechist-attendance", "leave-reason"]` and `["catechist-attendance", "leave-history"]` whenever `CATECHIST_ATTENDANCE_LEAVE:VIEW` is lost, and additionally cancels/removes `["catechist-attendance", "leave-state"]`, clears `openedDialog` (`setDialog(null)` so the dialog cannot reappear if grants are later restored), and restores focus safely to the trigger if still connected/enabled or falls back to the focusable page heading `<h1 ref={headingRef} tabIndex={-1}>Sổ điểm danh giáo lý viên</h1>` when the last leave grant is lost.
  - When another leave action grant (e.g. `CREATE`/`UPDATE`/`DELETE`) remains while `VIEW` is revoked, the dialog stays usable for authorized writes while protected reason/history queries are purged.
- **Leave live service ([catechistAttendanceLiveService.ts](../../../src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceLiveService.ts)):**
  - Added pre- and post-request `(status, generation, accessRevision, CATECHIST_ATTENDANCE_LEAVE:VIEW)` checks to `getReason` and `getHistory` so any in-flight response whose access scope changed before settlement is discarded instead of populating the cache.

## Verification commands and results

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Preflight approvals | `Verify-Workflow.ps1 CheckApprovals -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |
| Preflight test lock | `Verify-Workflow.ps1 CheckTestLock -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |
| TypeScript | `tsc --noEmit` (in `src/EYMManagement.Web`) | `0` | Clean |
| ESLint | `eslint .` (in `src/EYMManagement.Web`) | `0` | Clean |
| Production build | `vite build` (in `src/EYMManagement.Web`) | `0` | Built `dist/` (`dist/index.html` SHA-256 `02F22FF025E8CB7F323DD5B56521C255BA3A10DF2D50054A20DAE99BDBD86F01`) |
| OpenAPI drift | `node scripts/openapi.mjs check` (in `src/EYMManagement.Web`) | `0` | `Verified 133 generated files.` |
| Focused live Report Web suite | `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --grep "AC-03\|AC-07\|AC-01"` (in `src/EYMManagement.Web`) | `0` | **3 passed (2.0m)** — `AC-03–AC-04, TC-02`, `AC-07, AC-11, TC-04`, and `AC-01, AC-09–AC-11, TC-05, TC-08–TC-09, TC-11` all passed |
| Post-check approvals | `Verify-Workflow.ps1 CheckApprovals -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |
| Post-check test lock | `Verify-Workflow.ps1 CheckTestLock -Feature catechist-attendance-report-dashboard` (PowerShell 7.5) | `0` | Passed |

## Verified SHA-256 source and artifact fingerprints

| Path | SHA-256 |
| --- | --- |
| `src/EYMManagement.Web/openapi/v1.json` | `2AB8D21796308A37C0C81B5B04E442F3A7E7EB0CFE690F401776F0F5053C6760` |
| `src/EYMManagement.Web/src/features/access/permissions.ts` | `7047E900B6AAD128DA501AD0752417C7D34712897F4FF2D3CA8DBB132D029093` |
| `src/EYMManagement.Web/src/routes/index.tsx` | `8DB5FDC2FE01DCA3418F142BF94DF1BB2BFA981BEE3D5DA12CD11FC133BCF2E0` |
| `src/EYMManagement.Web/src/pages/AttendanceReportPage.tsx` | `79EB850B8C7F78092D18956737F9C0CFAADFE3254A86FF93A85FF40608E11444` |
| `src/EYMManagement.Web/src/features/attendance-reporting/AttendanceReportWorkspace.tsx` | `8D325474DED9FD6B0587EE2E77DC2B89EB2EEA775A551372CCB40E4C400B85F3` |
| `src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportQuery.ts` | `1653A7ED07B170A0A9CADC7FBBE18AC2B743DB82E6F11A0925463E024A3AA2AE` |
| `src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportService.ts` | `F16C3E53CB231058651326B5DC95529678195C94661E773C50E9749F3CDB02C4` |
| `src/EYMManagement.Web/src/features/attendance-reporting/index.ts` | `73309773B71F9AB84E9E51C2F184612159BF1BFE768D322F959DF4F19FEDB634` |
| `src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx` | `D2AB75F6B9EA5D0FD177114BE5763B5E5B35F70BB9989043803D34F76E887435` |
| `src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx` | `91E267EFFCFA15D93E7D34A7986B8DB6B427E74E9F0E28216BF0D5B1DB44ECDE` |
| `src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts` | `9A5D7FE5CCF06245B7A8C60EE735F7DF36CFE9254786A6A0016598426763A13F` |
| `src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts` | `6374735FC81D02E3EECB63D065EAB36C9325B96B84C365291A21C3747E062171` |
| `src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts` | `11DB6EE740BCCD752D6AC985DBC2BBC40720BC8125F58F69762813CCD908003B` |
| `src/EYMManagement.Web/src/features/catechist-attendance/AttendanceLeaveDialog.tsx` | `4BE83A6CDD21328195AA4B676AEA1632621BB0B43DEBEEF656B7FB8E7993AC82` |
| `src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx` | `0178BA3AE06E96AB9D7C4D6518011C65548D8B5355A0EF5272D0D0363C693039` |
| `src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceLiveService.ts` | `5026F5B5B8CE850CDDB4C8AAD6CF4405E7A12CBC25B3111E0244973FD145821A` |
| `src/EYMManagement.Web/dist/index.html` | `02F22FF025E8CB7F323DD5B56521C255BA3A10DF2D50054A20DAE99BDBD86F01` |
