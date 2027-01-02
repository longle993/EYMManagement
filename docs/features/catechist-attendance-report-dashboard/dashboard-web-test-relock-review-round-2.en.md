# Dashboard Web replacement test lock review, round 2

**REJECT** `FD27C75AC850C806827D96DFB2F712F48B2D3125C0D618C020BE2FB103445C15`. The Overview synchronization correction passed its final revocation and stale-paint assertions under independent trace. The same case then timed out during cleanup, leaving the full Web run at 4/5. The independent focused rerun passed.

## Independent QA context

Hard Stage 6, Codex profile, Standard service tier, GPT-6.2 Sol with medium reasoning, reviewed on 2027-01-01. Applied the project-local Pstack TDD guidance at `270c71fa27e0f5128a073424e3e6fe3042606555`. The shared checkout was based on `b29b114c851800834640830bceb2ae64b40c2f16` with the feature changes present locally.

- The independent QA review ran in Codex session `01a2d0af-e7e9-7261-9573-ed4c4eebfe4d`. [QA recheck of Dashboard revocation test synchronization](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ac6ce63fd-498c-49ad-b3e5-8d24f9aa71f1%3Adelegate-task%3A99e26699-fca5-4df1-bda7-1d7f8a52e2a4)
- The Web author and fixing context ran Gemini 4 Neon Medium. QA independently reviewed the submitted inputs. [Implement Attendance Report Web workflow](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa40351d1-cb40-440a-8261-96683607beab%3Adelegate-task%3A4738a4ec-f461-4692-b18f-ff7cd8dcb842)

## Candidate integrity

PowerShell 7.5.4 ran `workflow/scripts/Verify-Workflow.ps1 PreviewTests catechist-attendance-report-dashboard -Evidence docs/features/catechist-attendance-report-dashboard/dashboard-web-test-relock-evidence.en.md`, exited 0 and returned the exact candidate digest. QA checked all 161 file entries and the three approved document fingerprints in the existing lock. The current Web spec is the sole file mismatch. The Report snapshot matches the existing lock's spec fingerprint. Recomputing canonical candidates from the lock with the corresponding spec and evidence reproduced both the rejected round 1 digest `D2153CC1FF1AA3412C4FA6D25674592C8E7E3441AE7A35F9981ED2CCD3E75101` and the current round 2 digest.

| Reviewed input | SHA-256 |
| --- | --- |
| `dashboard-web-test-relock-evidence.en.md` | `E8F1050004AFC1E03293F19ABE9DEBADF252F9249D96EBDAEB61D8A5688BC555` |
| `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` | `988EA935E108204C16E2333940320A97C1940D4E5F538B82AF7072C4C62B86CF` |
| `.artifacts/attendance-reporting-test-evidence/attendance-reporting.spec.report-lock.ts` | `4C120F5B55233C77D2AC722F14721ED2454AB0208C0094D60778211F1B9B2FCB` |
| `.artifacts/attendance-reporting-test-evidence/attendance-reporting.spec.dashboard-qa-1.ts` | `832B3EDBB9E2537855CFC6D9C802DE628FF62A97696E1A12BF5FAB9B80A0FD03` |
| `test-lock.json` | `930F0E7DF0D1E9398068AAB5C31FA8F317F8CBCBC7779311AD54B7185067117C` |
| `src/EYMManagement.Web/dist/index.html` | `FACEDAA926B63E0BBBE435CB1C966A56BBDA6E6C695688DDD623E05402F2893C` |

## Diff and behavior review

- **AC-12–AC-13 / TC-10.** Compared with the Report lock, the candidate seeds a valid ASCII role through the API, assigns it through the Admin UI, adds a second widget, and saves the layout and arrangement. API readback checks the persisted role, widget count, exact ordering and default layout. The Admin diff matches round 1 and passed independent live QA again in round 2.
- **QA-01 / AC-11–AC-13 / TC-11–TC-12.** Round 2 retains the 150-second scenario ceiling. The trace corroborates the author's selector diagnosis. The second-layout widget read returned `403`, followed by `GET /api/access/me` returning `200` and a successful eligibility refresh. The eligible query is keyed on the access revision, and its loading state temporarily replaces the selector. The candidate waited for the access response and the selected second layout and denial message before releasing the held response and opening the dropdown again. The revisit click completed.
- The real held upstream widget response returned `200` and contained the synthetic protected marker. The case revoked the source grant in the same browser session, checked the fresh response for both markers, released the held response and confirmed request settlement. It selected the original eligible layout, checked the selection and denial message, advanced two animation frames, and checked any observed revisit widget responses before verifying the URL and marker absence. The application disabled the widget query for the revoked scope, and the trace showed no revisit widget response. The mutation and frame observer stayed active from before release through the revisit and its final scan. The final `toEqual([])` at line 1323 completed successfully.
- The source diff removes the final page-wide `networkidle` wait in favor of those observable conditions. The author summarized the discarded diagnostic trace in the submitted evidence. The independent round 2 trace verifies the corrected sequence and the original round 1 QA report records both failure modes.

## Independent execution

Commands ran from `src/EYMManagement.Web` against the existing built Web bundle and its isolated HTTPS LocalDB fixture. The output paths preserve the author's runner results. The author reported two focused passes and 5/5 in a full Web run. The existing feature lock command is `node scripts/verify-attendance-reporting.mjs`. This recheck exercised its Web slice.

| Command | Exit | Observed result |
| --- | --- | --- |
| `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --output ../../.artifacts/dashboard-web-relock-qa-round-2-01a2d0af --trace on` | 1 | 4 passed, 1 failed in 4.7m. Overview passed the final stale-paint assertion and then hit the 150-second scenario limit. |
| `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --grep "Overview falls back before configuration" --output ../../.artifacts/dashboard-web-relock-qa-round-2-focused-01a2d0af` | 0 | 1 passed in 43.8s. |

## Blocking finding

**QA-02 — Overview can still time out during cleanup.** In the independent full run, the trace records line 1323 completing at monotonic time 173544 ms and Playwright entering its After Hooks at 283261 ms after reporting the scenario timeout. The remaining test path is the two cleanup blocks at lines 1328–1331. The held response had already been released and its request settled. That leaves the outer `fixture.close()` await as the likely point of the stall. The trace does not identify which fixture close operation stalled. The focused pass confirms that the failure is intermittent across the observed runs.

The selector and revisit findings in QA-01 are resolved. Return QA-02 to Stage 6 to isolate the cleanup stall and demonstrate that the exact candidate completes the full Web suite, including teardown. The existing test lock remains in force.

Trace archive for QA-02 is `.artifacts/dashboard-web-relock-qa-round-2-01a2d0af/attendance-reporting-AC-11-99da8-ession-in-flight-revocation/trace.zip`, SHA-256 `BC46D3E2A313E836DE58E9BC41002DDBB79AAA7EDF9D0CD3AA56D2434E37C21A`.
