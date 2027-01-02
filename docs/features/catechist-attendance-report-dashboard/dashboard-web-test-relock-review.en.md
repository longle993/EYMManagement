# Dashboard Web replacement test lock review

**REJECT** candidate `D2153CC1FF1AA3412C4FA6D25674592C8E7E3441AE7A35F9981ED2CCD3E75101`. The Dashboard admin repair passed live QA. The Overview scenario hit its 150-second ceiling in both the independent five-case run and the focused rerun, leaving the final access-revocation assertion unverified.

## Independent QA context

Reviewed on 2027-01-01 as the independent `qa-test-engineer` for Hard Stage 6, Codex profile, Standard service tier, GPT-6.2 Sol at medium reasoning. Used project-local `pstack:tdd` at `270c71fa27e0f5128a073424e3e6fe3042606555`. The checkout base was `b29b114c851800834640830bceb2ae64b40c2f16` with the feature changes present locally.

- The [independent QA context](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A8d27d0f6-d1db-4eed-979a-e2536c293f98%3Adelegate-task%3A84eb685d-3284-44c5-97c1-dccfce086e9b) ran in Codex session `01a2d09c-bf79-7e63-9a0e-96e50261e8f9`.
- The [candidate author context](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa40351d1-cb40-440a-8261-96683607beab%3Adelegate-task%3A4738a4ec-f461-4692-b18f-ff7cd8dcb842) authored the Web spec and the submitted evidence. QA had no part in authoring either input.

## Candidate integrity

PowerShell 7.5.4 ran `workflow/scripts/Verify-Workflow.ps1 PreviewTests catechist-attendance-report-dashboard -Evidence docs/features/catechist-attendance-report-dashboard/dashboard-web-test-relock-evidence.en.md` before and after execution. It exited 0 and returned the rejected digest both times. QA verified all 161 previous lock file inputs. The spec was the sole differing file. Rebuilding the canonical candidate from the previous lock with just the new evidence and spec produced the same digest. The feature command in the existing lock is `node scripts/verify-attendance-reporting.mjs`.

| Reviewed input | SHA-256 |
| --- | --- |
| `dashboard-web-test-relock-evidence.en.md` | `43DC2D29C404D4294517EC8D19040F109AA0FF14CF686293AF50003585BCC139` |
| `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` | `832B3EDBB9E2537855CFC6D9C802DE628FF62A97696E1A12BF5FAB9B80A0FD03` |
| `.artifacts/attendance-reporting-test-evidence/attendance-reporting.spec.report-lock.ts` | `4C120F5B55233C77D2AC722F14721ED2454AB0208C0094D60778211F1B9B2FCB` |
| `test-lock.json` | `930F0E7DF0D1E9398068AAB5C31FA8F317F8CBCBC7779311AD54B7185067117C` |
| `src/EYMManagement.Web/dist/index.html` | `FACEDAA926B63E0BBBE435CB1C966A56BBDA6E6C695688DDD623E05402F2893C` |

## Diff review

- **AC-12–AC-13 / TC-10.** `Dashboard Test Viewer` satisfies the ASCII validator, which allows interior spaces. The fixture creates the role through the real API. The browser then checks that role in the actual admin form, adds one widget to the form's default widget, creates the layout, adds it to the arrangement, sets it as default, and saves. Independent GETs verify the exact layout name, membership of the seeded role ID, exactly two widgets, the exact one-item order, and the matching default ID. The admin routes read those values from the SQL store. This case passed in the independent suite.
- **AC-11–AC-13 / TC-11–TC-12.** The exact diff against the Report lock snapshot changes only this scenario's enclosing ceiling from 120 to 150 seconds. All individual assertion and request deadlines, waits, held-response checks, access revocation, revisit checks, and the zero stale paint assertion are identical. The fixture can wait approximately 69 seconds for a whole-minute boundary. The author recorded a timeout during the final revisit at 120 seconds and subsequently reported five live passes in 3.5 minutes at 150 seconds.

## Independent execution

Commands ran from `src/EYMManagement.Web` using the existing built bundle and isolated HTTPS LocalDB fixture. The QA output directories preserved the author's runner output. Execution covered the Web slice of the feature command.

| Command | Exit | Observed result |
| --- | --- | --- |
| `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --list` | 0 | Five cases discovered |
| `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --output ../../.artifacts/dashboard-web-relock-qa-01a2d09c` | 1 | Four passed, one failed in 4.4m. Overview exceeded 150 seconds. |
| `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --grep 'Overview falls back before configuration' --output ../../.artifacts/dashboard-web-relock-qa-focused-01a2d09c` | 1 | The same Overview case exceeded 150 seconds in isolation. |

## Blocking finding

**QA-01 — Overview revocation revisit times out at the candidate ceiling.** In the full run, Playwright located the first-layout option for the final revisit at `attendance-reporting.spec.ts:1294`. The option detached during the click and the enclosing timeout expired. The focused run also timed out, with the first layout selected and the access-denied alert visible in its failure snapshot. Playwright supplied no line-specific error for the focused failure. The alert confirms access-denied feedback was rendered. The timeout leaves the final zero stale paint assertion unverified. The browser output establishes the timeout and the full-run detachment. The underlying cause remains open.

Return QA-01 to Stage 6. Demonstrate that the final revisit and stale paint assertions complete reliably with the existing access checks before submitting a new candidate. If investigation identifies a production defect, route it to Stage 7. The existing lock was left in place.
