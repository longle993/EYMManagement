# Stage 6 test candidate

**Status. Candidate verification in progress. Independent QA decisions pending.**

Hard / Codex / senior-dev context `/root/senior_dev`. Checkout baseline `20cb79fac2b838189a65c615d16e784236a8310c` with the working-copy changes recorded at QA intake. Candidate root `C:\Users\Admin\AppData\Local\Temp\eym-attendance-stage6-4c9a5c8a`. The same root contains the evidence directory `.stage6`.

The mirror byte-copy verified 1,212 working-copy files before the test overlay. It excludes build output, unrelated feature records and Vietnamese workflow reference copies. The seven copied owner locks reproduced the intake's stale-content result. The new feature's business and plan approvals verified on the mirror. The overlay comprises eight approved test or fixture files, the new runner, and the feature-scoped config entries. The active copies of the changed protected inputs still match the copy baseline. `http.ts`, `CurrentAcademicYearTests.cs`, `DivisionTests.cs` and the owner commands and test scopes were preserved. SQL and HTTPS tests create disposable fixture databases.

| Criteria | Exact behavior and Stage 6 result |
| --- | --- |
| AC-01–03 / TC-01–03 | The focused lesson baseline passed 3/3. The full candidate lesson suite reported 21 pass and seven expected reds. Before-start cancellation, retention, slot release and edit restrictions pass. Mid-session, gap and final eligible tick still get conflict. The exact final end and a blocked save that crosses the cutoff still report `lesson_schedule_started`. The expected deadline field is absent. The four deterministic manual/QR race permutations pass on the scoped candidate and preserve the saved roster and occurrences. The attended-schedule cancellation test reaches the expected `resource_in_use` result before failing on the absent projection. |
| AC-04 / TC-04 | SQL authorized first selection, viewer-denied PUT with complete readback, ordinary edit and authorized replacement pass. The Web live transport omits `isCurrent` on ordinary edits, then fails at the missing explicit designation control. |
| AC-05–06 / TC-05 | The registration context route is absent. Existing strict JSON binding rejects the new marker as `binding_failed`, and the divisions endpoint returns the unfiltered inventory for the year query. Web currently misses the context request and the retry path. Tests cover the marker, create-only actor, scoped choices, unchanged roster year, stale refresh and reselection. |
| AC-07–08 / TC-06 | The new SQL eligibility test passes. Two enabled arranged choices are ordered and available with no current year. The permitted widget call alone reports `current_academic_year_not_selected`. Disabled, unarranged and inaccessible layouts remain hidden. The existing live stale-request regression passed. New browser cases reached missing widget-year guidance and missing eligibility retry. |

The candidate focused command is `node scripts/verify-attendance-cancellation.mjs`, using .NET SDK 10.0.405, Node 22.22.2, pnpm 10.32.1, and SQL Server LocalDB. The runner executes each focused project/browser suite in sequence and records each exit. The owner runners remain configured with their original commands.

Evidence in the mirror's `.stage6` directory

- `baseline-sha256.txt`, `overlay-sha256.json`, `overlay.diff` record the copy baseline, changed-file hashes and the current-to-candidate diff.
- `owner-baseline.log` records the copied owner lock state.
- `lesson-baseline.log`, `reporting-baseline.log`, `web-components-baseline.log` record the pre-overlay focused checks.
- `feature-scoped-command.log` records the exact candidate run. Earlier exploratory logs include a race setup issue, corrected by taking the blocker session ID before opening the transaction and using an update lock for cancellation-first. The corrected race results are in the scoped run.
- `web-install-pinned.log` records frozen install. The exploratory `web-install.log` records the unpinned Corepack default that was replaced by the pinned toolchain.


Backend Operations passed 78 API tests and three lesson persistence tests with its exact command. Web Access passed 11 API tests. Its full component run reported 138 pass and seven feature reds. General Web browser acceptance reported 121 pass, the expected compact cancellation red and an unrelated existing QR candidate picker timeout. The final overlay reaches the intended compact failure after correcting browser fixture authentication time and row selection. Full reporting owner verification and baseline replay of the QR timeout are still in progress.

## Resume verification and approved QR regression recovery

The isolated mirror kept the active test sources intact. The coordinator resumed the reporting owner command. Its SQL reporting segment had 37 pass and nine expected feature reds. Typecheck, lint and production build passed. The reporting browser segment had four pass and three expected feature reds. The nested full API run was interrupted after roughly ten minutes to proceed with focused regression recovery. The resumed aggregate provides no completed owner-level result. The final aggregate still requires a completed run on implemented sources.

The unmodified QR test reproduced two strict-mode failures. The navigation and workspace buttons both matched the test's locator. The user approved narrowing this selector to the workspace in their explicit approval of the QR test repair. The exact targeted Playwright command was repeated twice on the amended overlay and both tests passed. The live checkout is held pending QA. Pre-amendment aggregate logs are evidence for the unchanged feature tests. They are not aggregate results for the amended overlay.

### Saved log fingerprints

- .stage6/baseline-sha256.txt 62B6117BFF058156FDB7CC03976D06B9135DA12BAD5205F7A6FD408DB8A384EE
- .stage6/overlay-sha256.json B027E70C1D263BA4C2BDE0C59FC378B1FFB55513B1AC61C6D68132E798B22846
- .stage6/feature-scoped-command.log A78C8616EA68C0D7134CFA6F26654DC1962C05CC35B4FF50EDA711ADEF21AA70
- .stage6/owner-backend-operations.log F5B1AC68CF611B73DF7722149E5FF16ED30A69BA531DCFA3579E3C9F26C0DD49
- .stage6/owner-web-login.log FBE21AEAD65E343BC0EA757222E438405BA321881172F8689A966A948201323C
- .stage6/owner-attendance-reporting-resumed.log F5C330AE040EA8B26948061DA9A3AACB9ADD9DC83FD4D77F91BC67BD8B326721
- .stage6/baseline-qr-candidate.log 01A6489B15849103D5F05DCBA01D82F6A82A6CEC590FF04B6D9BAD56040AC0D4
- .stage6/candidate-qr-selector.log 681D2B1015538F6AC643E7E5E21E742078B39127F9DF2A26310E518A1A984673
