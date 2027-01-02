Status: PASS

# Stage 5 Checklist for the live QR amendment

Hard / Codex / qa-test-engineer. Independent fresh T3 project chat mcp:launch:3283a18ca9a2af9e97d1c6128d72cf0e72edcec93c3947693bd2a68734a050bd, Codex session 01a2d543-f798-7ca3-87b8-2739fdc03097, GPT-6.2 Sol Medium. The coordinator and amendment author used T3 thread 052ab26b-a942-4a71-b6b8-f2ca3712de47; the original test author was /root/senior_dev. This QA context authored neither candidate.

HEAD 20cb79fac2b838189a65c615d16e784236a8310c. The frozen handoff SHA-256 36531F519F2EEE5FD84FCE4B5FDC97B152E6A148742898C29BDBD44401FC9D4E and all 15 listed fingerprints matched. I also verified the 29 unchanged fingerprints in checklist-report.md and the 10 unchanged fingerprints in checklist-report-qr-amendment.md. Only tasks and baseline were superseded in each comparison. PowerShell 7.7.1 workflow/scripts/Verify-Workflow.ps1 CheckApprovals attendance-cancellation-and-dashboard passed. The approved business and plan inputs match the preceding reviews.

## Criterion review

The criterion rows carry forward the preceding independent review. I checked them against the frozen specifications and current tasks 1 through 8. Task 9 is the sole new verification unit. P identifies the plan approach and T identifies the task.

| Source | Coverage | Observable behavior to verify | Result |
| --- | --- | --- | --- |
| AC-01 | P1 T2,5 | Before start, mid-session and in a gap, confirm cancellation and read back cancelled status, retained roster and closed check-in. | PASS |
| AC-02 | P1 T2,5 | Ended, cancelled, attended and unauthorized or out-of-scope requests preserve data. Both action variants reflect known blockers and refresh after stale rejection. | PASS |
| AC-03 | P1 T2 | Force each winner for manual and QR writes. Read back only the winning change and verify the losing request fails. | PASS |
| AC-04 | P2 T4 | Designate from none, then replace A with B. Read back exactly one current year. A viewer's valid PUT leaves A current and B unchanged. | PASS |
| AC-05 | P3 T3,5 | With a different first visible year, verify current-only choices and saved roster year without a selector. Existing rosters keep their year. | PASS |
| AC-06 | P3 T3,5 | Distinguish setup guidance, retry and stale-year refresh. Preserve schedule fields, clear stale choices and require resubmission without a partial save. | PASS |
| AC-07 | P4 T6 | Verify configured order and eligible saved, default and first choices. Missing widget year leaves selection usable with guidance. | PASS |
| AC-08 | P4 T6 | Empty success and denied access show fallback. Failed lookup recovers on retry. Revocation hides previously visible restricted data. | PASS |
| TC-01 | P1 T2 | Override the final persisted end before the recurrence range ends. Expect 204 before cutoff and 409 lesson_schedule_ended at equality, including a clock crossing before commit. Check distinct conflict and access responses. | PASS |
| TC-02 | P1 T2,5 | Compare a permitted row's deadline with null on blocked rows. Advance the clock across cutoff on both toolbars while preserving independent edit and roster rules. | PASS |
| TC-03 | P1 T2 | Use deterministic SQL blockers so each waiting writer sees committed attendance or cancellation. Assert persisted outcomes through real reads. | PASS |
| TC-04 | P2 T4 | Check omitted intent on ordinary edit and true on selection, refreshed status, direct 403 and successful authorized control. | PASS |
| TC-05 | P3 T3,5 | Verify ID-only context with create but no year view, denial without create, mode grants, filtered and unfiltered divisions, marked unrostered creation, invalid or mismatched intent, missing 404, changed 409 and legacy writes. | PASS |
| TC-06 | P4 T6 | With two arranged eligible layouts and no current year, verify ordered 200 then widget 404. Exclude inactive, disabled and unarranged choices. Verify selection, retry and access isolation in the browser. | PASS |
| Approved QR recovery | T8 | The isolated candidate scopes the click to the workspace. The second-candidate selection and scan assertions still exercise the same behavior. The existing selector matched the navigation and workspace buttons in both baseline replays. Both amended targeted replays passed. | PASS |
| Approved live QR recovery | T9 | The workspace-scoped action preserves the authorized scanner flow, camera behavior, and denied-state checks. The registration case seeds one current academic year through the fixture API and checks 201 before exercising create, reload, edit, and persisted cancellation. | PASS |

## Amendment and outcome

The baseline and task scope contain the same 51 paths. All present baseline paths match the current checkout and the saved copies. Paths marked absent were verified absent. The final overlay adds exactly one row to the preceding overlay, src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts, with baseline 0BEC8796FD0EACDF508492A55D7753A2B7B1159E8D5425863318DD9180DBAC4C and candidate D263FB2CFE4ADACCB81C05AE1C3B2C1DE3055748EDFA80FCDB61AC956E1F7FF1. The coordinator recorded explicit user approval of the scoped locator and fixture change in the user response at 2027-01-02T07:15:06.988Z, thread position 188.

The diff limits the two scanner locators to the workspace and provisions the current year in the registration fixture's disposable database. The dedicated browser command is pnpm --dir src/EYMManagement.Web exec playwright test --config tests-qr-attendance/playwright.config.ts. The fingerprinted pre-amendment log shows the duplicate locator and exit 1. The fingerprinted final log shows two passes and exit 0. Prior feasibility findings carry forward. The affected local account's live dashboard eligibility remains unconfirmed. A reproduced server-side eligibility defect returns to Plan.

Stage 6 owner reviews may proceed. This Checklist decision grants no Test Lock approval.
