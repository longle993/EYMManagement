# Test evidence — Frontend operations follow-up

Hard Stage 6 · Codex · Senior Dev author contexts `/root/senior_dev` and `/root/senior_dev_resume`.

The [Checklist report](checklist-report.md) passed in the independent third round. The [approved workflow inputs](approval-plan.json) and [Tasks scope](tasks.md) apply. This candidate awaits independent QA approval before implementation.

## Candidate identity

Checkout revision `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`. Comparing all 160 entries in the [before manifest](baseline-paths.json) found changes in 13 test and fixture files and the coordinator's feature registration in `workflow.project.json`. The remaining 146 entries matched their baseline hashes or recorded absence. Candidate paths and individual file digests are in `.artifacts/frontend-operations-followup-test/qualified-files.sha256`. Its SHA-256 is `4CFBB8BEFEA7BA0355BE5463A54C5A884D1B6C83A8A825A27109FA87D688E06D`.

## Verification

Run the acceptance command with Node 22.22.2 and pnpm 10.32.1 on PATH. It covers Vitest and the default Playwright route suite. The raw logs and native exit codes below are saved in `.artifacts/frontend-operations-followup-test/`.

| Command | Outcome |
|---|---|
| `pwsh -File workflow/scripts/Verify-Workflow.ps1 CheckMode frontend-operations-followup` | Exit 0. Hard, Test. |
| `pwsh -File workflow/scripts/Verify-Workflow.ps1 CheckApprovals frontend-operations-followup` | Exit 0. Business and Plan fingerprint checks passed. |
| `pnpm --dir src/EYMManagement.Web test:acceptance` | [Pre-Test baseline](baseline-verification.md) exited 0. 139 Vitest and 68 Playwright cases passed. The baseline log is `baseline.log`. |
| `pnpm --dir src/EYMManagement.Web typecheck` | Candidate exited 0. The log `qualified-typecheck.log` has SHA-256 `4E4722C7D242BA3FBEEE07DB775206CCDCCA9EB2FB51C10E58A25F0EA9A75C7C`. The native exit code is in `qualified-typecheck.exit`. |
| `pnpm --dir src/EYMManagement.Web test:acceptance` | Candidate exited 1 on expected behavior failures. Vitest passed 138 of 139. Playwright passed 48 of 115 and failed 67 in 6.9 minutes. The log `qualified-red.log` has SHA-256 `16A5567D0CD8D93AE058A99A22C6FCA8352DDCF31817640C388B86B178D1600E`. The native exit code is in `qualified-red.exit`. The candidate's 160-path source comparison was repeated after the run and yielded the same file list and hashes. |
| `git -c core.whitespace=cr-at-eol diff --check -- src/EYMManagement.Web/tests workflow.project.json` | Exit 0. This check allows the existing Windows line endings. |
| `node scripts/verify-backend-operations.mjs` | Coordinator ran against the isolated Development backend. Exit 0. 78 API and 3 scheduling cases passed, including target session invalidation and signing in with the replacement credential using disposable users. |
| `node src/EYMManagement.Web/scripts/openapi.mjs check` | Coordinator supplied the isolated Development API origin through `EYM_API_BASE_URL` and trusted its temporary CA. Exit 0. The snapshot matched live OpenAPI and 118 generated client files matched Orval. |

Scoped ESLint also exited 0. It ran `pnpm --dir src/EYMManagement.Web exec eslint` with the 13 test paths from the candidate manifest, relative to the web package.

## Red classifications

The pre-feature app reaches the first unmet assertion in each red case. Later assertions cover behavior that becomes reachable when the corresponding operation is implemented.

| Suite | Failures | First divergence on pre-feature source |
|---|---:|---|
| `frontend-operations-followup.spec.ts`, `academic-years.spec.ts`, `divisions.spec.ts`, `children.spec.ts` | 18 | Missing catalog pages, exact-ID reads, detail actions, scoped counts and explicit current-year states. Stale classroom deletion reaches confirmation without verifying both captured IDs. Singleton child deletion still opens the generic multi-selection dialog. Includes two new assignment-entry cases at their first missing verified context or classroom action. |
| `catechist-assignments.spec.ts`, `year-read-scope.spec.ts` | 19 | Previous assignment and year-scope endpoints and controls do not satisfy the new context, pagination or reconnect assertions. Previous list rows still display counts, detail counts are unavailable, and the classroom singleton delete still uses the previous bulk route. |
| `child-enrollments.spec.ts` | 6 | The pre-feature app lacks the classroom or child enrollment entry, so the transfer, conflict, page and mismatch scenarios stop before their enrollment operations. |
| `catechist-attendance.spec.ts` | 6 | Monthly register and manual composer routes are missing. |
| `attendance-schedules.spec.ts` | 7 | Individual occurrence editing, recurrence warning and date-clamped display are missing. |
| `access-admin.spec.ts`, `access-redirect.spec.ts` | 11 | Reset, retirement and membership actions and paged role or catechist pickers are missing. |
| `admin-accounts.test.tsx` | 1 Vitest | The dialog retains the previously selected catechist ID after revocation. |

The passing browser cases include the exact two-ID bulk child deletion, the second eligible QR candidate check-in, and the existing workbook template and export flows.

## Routed scenarios

Paths in this table are relative to `src/EYMManagement.Web/tests`.

| Unit and criteria | Executable coverage |
|---|---|
| T1 · AC-01, TC-01, TC-10 | `e2e/frontend-operations-followup.spec.ts` compares the exact initial 25 and next seven catalog rows in server order and checks each page's request parameters. It supplies an off-page current year through the separate current-year read, checks for eager collection and count requests, and verifies authorized exact-ID labels and a Load more choice beyond page one. |
| T2 · AC-04–06, TC-03–04, TC-10 | `e2e/frontend-operations-followup.spec.ts` compares a fresh exact-ID classroom detail and edit with the table, exercises unsuccessful fresh editor reads for 404, 403 and 503 in separate cases, and separates absent current year from other 404 and 503 states. Dashboard uses the exact total of 57 returned with one item. A year change before the classroom save must prevent dispatch. A year change after capturing two classroom delete targets requires two exact-ID 404 replies with no singleton or bulk delete dispatch. Singleton child deletion retains a conflicted row, and multi-child deletion uses one bulk call with exactly the captured IDs and leaves the unselected row. Academic year and division regressions move counts from rows into details. `e2e/children.spec.ts` checks successful singleton deletion and cancellation. The assignment flow preserves classroom dependency conflicts. |
| T3 · AC-01–02, TC-01–02, TC-10 | `e2e/frontend-operations-followup.spec.ts` holds the verified current-year response and checks the exact assignment request after release. Classroom entry derives authorized year and filter with no year-view permission. `e2e/year-read-scope.spec.ts` checks invalid historical URLs and classroom hydration, default-year resolution, stale response rejection, a mismatched marker with one bounded recovery, failed reconnect and retry, paging with authorized labels, and suppression of late picker results. Without permitted year context the assignments workspace gives guidance and suppresses reads. |
| T4 · AC-07–09, AC-18, TC-05, TC-10 | `e2e/child-enrollments.spec.ts` asserts server paging, same-year transfer choices, stale-source reconciliation, label-access guards, repeated enrollment and exact-ID withdrawal. Direct enrollment into a second same-year classroom returns 409 and keeps the original placement without issuing an implicit transfer. The marker-disagreement case returns an old enrollment with the new year's marker during reconnect and requires cleared rows and actions until a matching retry. In Q-05 a stateful transfer fixture commits before dropping the reply, holds refresh to prove action suppression, then verifies both authorized parent views. |
| T5 · AC-03, AC-10–12, AC-18, TC-06, TC-10 | `e2e/catechist-attendance.spec.ts` sets the Vietnam rollover clock in Los Angeles and backfills two different seconds in the same minute, opens each exact ID and rejects an exact-second duplicate (Q-02). It checks filtering, paging, QR-origin results, date/time validation, and stale correction and deletion. A create-only session opens the composer without register reads or QR access. A camera/decoder fixture exercises selection of the second QR candidate and confirms the exact schedule and lesson in its request and receipt (Q-01). Existing classroom and child workbook browser cases remain in the suite. |
| T6 · AC-13–14, TC-07 | `e2e/attendance-schedules.spec.ts` changes one dated lesson after the series starts and checks the fixed date, sibling times, new QR opening, equality at cutoff and midnight handling. It guards attendance, overlap and cancellation failures, warns about replacing overrides on recurrence change, and checks how a name-only series update preserves the override when the proposed cutoff would already be closed (Q-03). |
| T7 · AC-01, AC-03, AC-15–18, TC-01, TC-08–10 | `e2e/access-admin.spec.ts` exercises role 101 in the workspace and picker, late search results, selection retention, permission editor grants, retirement and membership removal, protected Administrator and last-admin conflicts. Session cases cover self-retirement/reset, a late pre-write access reply after self-membership removal and a held self-reset reply after replacement sign-in. This suite and `e2e/access-redirect.spec.ts` exercise reset through the real browser form and Fetch over Playwright-routed HTTPS, with exact dispatch and response, field clearing, exposure checks, HTTP blocking, 401, and 307/308 with no replay or request to the receiver (Q-04). `component/admin-accounts.test.tsx` exercises clearing an in-flight picker selection after revoking catechist view. |

The migrated year-scope suite keeps detection and suppression of historical rows, out-of-order replies, scope-marker disagreement, retry recovery and access loss. It replaces the obsolete unverified assignment entry with verified context and guidance, and moves year and division count checks to their authorized detail surfaces. Restricted Academic Years reconnect is still exercised with and without classroom view, and the dashboard and division refresh scenarios continue to hold a scoped count during a year switch.
