# Stage 7 Web fixes evidence after Converge round 1 (`AR-CVG-02` and `AR-CVG-03`)

Addressed both in-scope Web findings from [converge-round-1.md](converge-round-1.md) (SHA-256 `F56CD93B6074782391A7D6F38311B032DFA4AFB8BA6D6F7AA443E89B151750A7`). Only four approved Web source files were modified; locked tests, `test-lock.json`, API/backend, approvals, and workflow state were left untouched. `AR-CVG-01` remains tracked separately.

## Summary of fixes

1. **`AR-CVG-02` (High, Security RED FLAG — Report export stale Blob download defense):**
   - [attendanceReportService.ts](../../../src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportService.ts): Added `hasExportReportPermissions`, `isExportQueryAuthorized`, and `isExportScopeMatching` using `buildYearReadQueryScope(..., REPORT_SCOPE_PERMISSIONS)`. `exportWorkbook` captures `(generation, accessRevision, permissions, yearScopeMode)` before the HTTP request and re-verifies `isExportScopeMatching` (plus `!signal?.aborted`) after the response arrives, throwing `AttendanceReportError(..., "stale-access")` if any required grant (including export-only `REPORT:EXPORT`), cohort grant, or year-scope mode changed in flight.
   - [AttendanceReportWorkspace.tsx](../../../src/EYMManagement.Web/src/features/attendance-reporting/AttendanceReportWorkspace.tsx): Tracks an `AbortController` (`exportAbortRef`) aborted immediately whenever `scopeFingerprint` changes or on unmount; switches the export button handler to `exportMutation.mutate()` (preventing unhandled rejections on `stale-access`); and synchronously re-checks `isExportScopeMatching(session.state(), capturedScope, capturedQuery)` right before `URL.createObjectURL(blob)` and `<a download>.click()`, preserving authorized downloads and empty `204`/error handling.
2. **`AR-CVG-03` (Medium — Configured calendar widget reuses `LessonCalendar` month-grid & navigation):**
   - [DashboardWidgets.tsx](../../../src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx): Extended `LessonCalendar` with optional `initialMonth?: Date` (defaulting to `new Date(2026, 11, 1)` to preserve existing Overview behavior) and optional `emptyMessage?: string`.
   - [ConfiguredDashboard.tsx](../../../src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx): Replaced the date-grouped agenda list in `CalendarWidgetBody` with `<LessonCalendar>` driven by the configured widget's `DashboardRowModel[]` lessons, anchored to the month of the first upcoming/today lesson (or latest past lesson), supporting month navigation across past and upcoming lessons, truthful empty states, and immediate clearing on permission revocation.

## Changed file SHA-256 fingerprints

| Path | SHA-256 |
| --- | --- |
| `src/EYMManagement.Web/src/features/attendance-reporting/attendanceReportService.ts` | `703A7EFD561BA55BA5D1683FA57BF3641005802FAC1B7366067B04E6017035F3` |
| `src/EYMManagement.Web/src/features/attendance-reporting/AttendanceReportWorkspace.tsx` | `2FA1DFF5B39E0C21F4B1D433D64CEFC1E33DDDC4AD486FF6532CC5D154F54A1F` |
| `src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx` | `D4C8C1AA5C1B9A63637348222450244B574AB440A4312A83BFE2215AC1B5EE07` |
| `src/EYMManagement.Web/src/features/dashboard/ConfiguredDashboard.tsx` | `E1A62C6C8631F08ADA73649CA57ABB189992972F9CF90A8CA831A9F76D81AF9E` |
| `src/EYMManagement.Web/dist/index.html` (rebuilt bundle) | `EFDC1F85FCDB9A1588F8987367EAF6482A5A186284089C1239069314AA765311` |
| `.artifacts/converge-r1-web-probes/converge-r1-probes.test.tsx` (isolated probe outside locked paths) | `93DF53B93E35AF49DFEAEABC5B31208964D646875F70D6328F1860C4BDE17DF0` |

## Verification results

Environment note: Node `22.22.2` was not present in this shell's search paths; Web checks ran on installed Node `v24.22.1`. Coordinator's broad locked verifier can run on Node `22.22.2` as configured.

| Check | Command | Exit | Result |
| --- | --- | ---: | --- |
| Preflight test lock | `$env:TEMP\eym-integration-pwsh75\pwsh.exe -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckTestLock -Feature catechist-attendance-report-dashboard` | `0` | Passed |
| Isolated defense & behavior probes (`AR-CVG-02` & `AR-CVG-03`) | `vitest run --config ../../.artifacts/converge-r1-web-probes/vitest.probe.config.mjs` (in `src/EYMManagement.Web`) | `0` | **4 passed (4)** — proved stale export rejection on `REPORT:EXPORT` loss and on `all-years` → `current-only` year-scope downgrade, zero `createObjectURL`/anchor download on stale export while authorized download succeeds, and configured `LessonCalendar` month-grid rendering, prev/next month navigation across past & upcoming lessons, empty-month state, and revocation clearing |
| TypeScript | `tsc --noEmit` (in `src/EYMManagement.Web`) | `0` | Clean |
| ESLint | `eslint .` (in `src/EYMManagement.Web`) | `0` | Clean |
| Production build | `vite build` (in `src/EYMManagement.Web`) | `0` | Built `dist/` |
| OpenAPI drift | `node scripts/openapi.mjs check` (in `src/EYMManagement.Web`) | `0` | `Verified 150 generated files.` |
| All 5 locked Web Playwright cases | `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts` (in `src/EYMManagement.Web`) | `0` | **5 passed (3.5m)** — `AC-03`, `AC-07`, `AC-01`, `AC-12–AC-13`, `AC-11–AC-13` |
| Post-check test lock | `$env:TEMP\eym-integration-pwsh75\pwsh.exe -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckTestLock -Feature catechist-attendance-report-dashboard` | `0` | Passed |
