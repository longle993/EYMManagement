# Stage 6 replacement test candidate evidence (Web `soonLessonWindow`, `AC-01` midnight-safe date & search locator, and 120s scenario timeouts)

## Scope and fingerprints

Only `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` was modified for this replacement test candidate. Production Web code, backend code, `playwright.config.ts`, `test-lock.json`, workflow state, and the archived QA decision (`web-test-relock-review.en.md`) were left untouched.

| File | Original Lock SHA-256 | Candidate SHA-256 |
| --- | --- | --- |
| `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` | `BAEC6BC76658DCB06C859EFF560CE9A068437491A8ECB2A3FAE5E9F88F5D7F65` | `4C120F5B55233C77D2AC722F14721ED2454AB0208C0094D60778211F1B9B2FCB` |

## Change summary

1. **Shared near-term roster fixture (`soonLessonWindow`, lines 52–72; shared by call sites at lines 563, 776, 1078):**
   - Computes `leadSeconds = Math.max(startOffsetSeconds, 5)` and `clampedDurationSeconds = Math.min(Math.max(durationSeconds, 1), 59)`.
   - Rounds scheduled start up to an upcoming whole-minute boundary (`startUtcMs = Math.ceil((Date.now() + leadSeconds * 1000) / 60_000) * 60_000`), matching `LessonScheduleWriter.RequireBeforeOpening` minute-truncated QR opening cutoff.
   - Preserves short lesson duration (`3s`) and `completeAtUtcMs = endUtcMs + 1000`, and keeps `startTime` and `endTime` on the same Vietnam calendar date across midnight rollover.
2. **Anchored `AC-01` intentionally invalid out-of-year date to seeded year start (addresses QA-01, lines 44–48, 756–765, 854):**
   - Added `addIsoDays(isoDate, offsetDays)` and captured `yearStartDate = localDate(-30)`, `yearEndDate = localDate(90)`, and `outOfYearFromDate = addIsoDays(yearStartDate, -1)` before creating the year and waiting for lesson completion.
   - Used `outOfYearFromDate` in the out-of-year Report navigation (`fromDate=${outOfYearFromDate}`), guaranteeing `fromDate < yearStartDate` even when `waitUntilUtcMs` crosses Vietnam midnight.
3. **Narrowed `AC-01` Report search locator (lines 837–839):**
   - Changed `page.getByRole("searchbox").or(page.getByRole("textbox", { name: /tìm giáo lý viên/i }))` to `page.getByRole("searchbox", { name: /tìm giáo lý viên/i }).or(page.getByRole("textbox", { name: /tìm giáo lý viên/i }))` to avoid Playwright strict-mode collision with the global header searchbox (`aria-label="Tìm chức năng menu"` in `WorkspaceHeader`).
4. **120-second per-test timeout on the three `soonLessonWindow` scenarios only:**
   - Added `test.setTimeout(120_000)` to `AC-07` (line 544), `AC-01` (line 740), and `AC-11–AC-13` (line 1044) to cover the worst-case minute-boundary wait (`~69s`) plus HTTPS fixture startup (`~12s`) and live browser assertions (`~15s`).
   - Kept `playwright.config.ts` and all assertion timeouts unchanged.
   - Preserved every production behavior and test assertion, including all held-response and same-session permission revocation checks.

## Deterministic Vietnam midnight probe (QA-01 verification)

Executed via Node (`exit 0`) simulating `AC-01`'s exact date capture (`yearStartDate`, `yearEndDate`, `outOfYearFromDate`, `soonLessonWindow(3, 3)`) before advancing the clock across Vietnam midnight to `lesson.completeAtUtcMs`:

| Start `now` (Vietnam UTC+7) | `yearStartDate` | `yearEndDate` | `outOfYearFromDate` | `lessonDate` | `lessonWindow` | Post-wait Vietnam date | Strict `outOfYearFromDate < yearStartDate` & `lessonDate` in year |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `2027-01-01T23:59:10.000+07:00` | `2026-12-02` | `2027-04-01` | `2026-12-01` | `2027-01-02` | `00:00:00-00:00:03` | `2027-01-02` | Pass (`2026-12-01 < 2026-12-02`) |
| `2027-01-01T23:59:55.000+07:00` | `2026-12-02` | `2027-04-01` | `2026-12-01` | `2027-01-02` | `00:00:00-00:00:03` | `2027-01-02` | Pass (`2026-12-01 < 2026-12-02`) |
| `2027-01-01T23:59:56.000+07:00` | `2026-12-02` | `2027-04-01` | `2026-12-01` | `2027-01-02` | `00:01:00-00:01:03` | `2027-01-02` | Pass (`2026-12-01 < 2026-12-02`) |
| `2027-01-01T23:59:59.999+07:00` | `2026-12-02` | `2027-04-01` | `2026-12-01` | `2027-01-02` | `00:01:00-00:01:03` | `2027-01-02` | Pass (`2026-12-01 < 2026-12-02`) |

## Command execution results

### 1. Playwright discovery (all cases)

Command (from `src/EYMManagement.Web`):
`node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --list`

Exit code: `0`

Output:
- `attendance-reporting.spec.ts:474:1` — `AC-03–AC-04, TC-02: schedule editor defaults to the eligible current year and persists a changed year roster`
- `attendance-reporting.spec.ts:540:1` — `AC-07, AC-11, TC-04: attendance register manages excused leave with reason protection and Report never leaks reasons`
- `attendance-reporting.spec.ts:737:1` — `AC-01, AC-09–AC-11, TC-05, TC-08–TC-09, TC-11: built Report supports cascade filters, tabs, date validation, Excel export and clears stale data across same-session in-flight revocation`
- `attendance-reporting.spec.ts:992:1` — `AC-12–AC-13, TC-10: Administrator configures a Dashboard layout, assigns roles and widgets, and saves arrangement`
- `attendance-reporting.spec.ts:1041:1` — `AC-11–AC-13, TC-11–TC-12: Overview falls back before configuration, renders multi-widget layouts with drill-down, remembers selection and clears stale data across same-session in-flight revocation`
- `Total: 5 tests in 1 file`

### 2. Focused live Report tests (`AC-03`, `AC-07`, `AC-01`)

Command (from `src/EYMManagement.Web`):
`node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --grep "AC-03|AC-07|AC-01"`

Exit code: `1` (`2 passed, 1 failed`, total duration `1.9m`, zero test-timeout errors):

1. **`AC-03–AC-04, TC-02` (schedule editor roster): PASSED.**
2. **`AC-01, AC-09–AC-11, TC-05, TC-08–TC-09, TC-11` (Report cascade filters, tabs, search, Excel `.xlsx` export, anchored out-of-year date validation, held in-flight `200 OK` response + same-session `CATECHIST_ATTENDANCE:VIEW` revocation + zero stale marker paint across release and revisit while preserving eligible academic year combobox): PASSED.**
3. **`AC-07, AC-11, TC-04` (register excused leave + reason revocation): FAILED at line 669 — useful red reproducing the separate Stage 7 Web production modal defect (assertion preserved unchanged).**
   - Passed: writer created excused leave (`PUT .../leave/{id}` → `201`), Report `Chi tiết` showed `Vắng có phép` with zero leaked reason text, reader opened leave dialog and viewed `privateReason`, backend revoked `CATECHIST_ATTENDANCE_LEAVE:VIEW`, `visibilitychange` refreshed `/api/access/me` (`200`), and `privateReason` count immediately dropped to `0`.
   - Failed at line 669 (`5000ms` assertion timeout, no 120s test timeout): `expect(readerPage.getByRole("heading", { name: "Sổ điểm danh giáo lý viên", exact: true })).toBeVisible()` because `AttendanceLeaveDialog` remained open as a modal Radix Dialog after losing all leave permissions, keeping `aria-hidden="true"` on the background `<main>` heading. Production was intentionally left untouched during Stage 6.
   - Timing note (QA-02): In this run, `AC-07` completed well within the 120s test timeout (total 3-test suite duration `1.9m`); end-to-end `AC-07` timing will be rechecked in Stage 7 once the modal defect is fixed.
