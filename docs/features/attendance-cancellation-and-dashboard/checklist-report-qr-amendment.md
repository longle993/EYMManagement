Status: PASS

# Stage 5 Checklist for the QR amendment

Hard / Codex / qa-test-engineer. Fresh T3 project chat mcp:launch:187f1ebe490fbe59c487001a05793d82bd7707addd950b8039191f2b5f503443 from the frozen amended handoff. Coordinator and tasks author 052ab26b-a942-4a71-b6b8-f2ca3712de47. Business author /root/specification, plan author /root/technical_author, plan approver /root/tech_lead, and test author /root/senior_dev.

HEAD 20cb79fac2b838189a65c615d16e784236a8310c. All 11 frozen reference hashes and the handoff hash matched. The 29 carried-forward fingerprints in the prior Checklist other than the superseded tasks and baseline matched. PowerShell 7.7.1 workflow/scripts/Verify-Workflow.ps1 CheckApprovals attendance-cancellation-and-dashboard passed. The business and plan approval records bind to the same English inputs. The coordinator chat records the user's explicit approval of the workspace-only QR selector repair. The amended tasks and baseline cover 50 identical paths. Existing paths and their saved copies match the recorded hashes, and paths marked absent are absent. The new path's original SHA-256 is 9A11950ED1FD238B7025D895D34C154877BA8FB56915E8343685FDED81B61EC8.

## Criterion review

The table carries forward the original observable checks after verifying that their business, technical, plan and analysis inputs still match and that amended tasks 1 through 7 retain their coverage. P identifies the plan approach and T identifies the task.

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

## Outcome

The amendment adds one browser test path and a locator-only change in the isolated mirror. It does not expand the application scope, alter any original criterion, or weaken the QR assertion. The original feasibility findings still apply. The local affected account's live eligibility remains unconfirmed. An isolated server-side eligibility failure would return to Plan. Stage 6 may proceed to independent candidate decisions. Stage 5 grants no Test Lock approval.

The selector evidence is the exact command pnpm --dir src/EYMManagement.Web exec playwright test tests/e2e/catechist-attendance.spec.ts --grep second.eligible.QR.candidate --repeat-each=2 --workers=1 from the saved baseline and candidate logs. The baseline log contains two Playwright strict-mode failures and an additional pnpm diagnostic. The amended log reports two passes. These are targeted results.

## Frozen inputs

- docs/features/attendance-cancellation-and-dashboard/handoff-checklist-qr-amendment.md 23C68DDB9039A80A6AF6694C4A4C452AA5DD7F862F3B40AE209B8EAE329C9220
- docs/features/attendance-cancellation-and-dashboard/spec.business.en.md 0B86F68EAA84E2588792A98F9E2249837ACB66351C1E5916FD1F954C95736E36
- docs/features/attendance-cancellation-and-dashboard/spec.technical.en.md E3A83A4A6DBAA0802F95BBE79032670FD1C103BA8631DD6DCEB9EC1EB89D3D56
- docs/features/attendance-cancellation-and-dashboard/plan.en.md 9C1A4DA786DE63B74DC075F4B9FBF7F52B66CCEEBDF1A6114AE24AF98443E81C
- docs/features/attendance-cancellation-and-dashboard/approval-business.json FB8625757C06388CB4690F0531ADF23144F5CD0AE37CCEF4370ACAB762AA21E0
- docs/features/attendance-cancellation-and-dashboard/approval-plan.json 04D7044CA54074C9539BD47308A7982AA121DE0454708FBA067B532C49BCD7FD
- docs/features/attendance-cancellation-and-dashboard/analysis.md E86423B7A6DD76AEDBC89F2D125A701BB4F00D45918DFCF2A796C5E4B1DC6368
- docs/features/attendance-cancellation-and-dashboard/tasks.md 8826D3228464D605585D2FE67420AA00F42E7A88120C5D411D042D3A93F69142
- docs/features/attendance-cancellation-and-dashboard/baseline.json C71575FE9938A8F9A58E02CEDF16C58A0F1E1E04D9AC5640F2DFEBE20A9653C9
- docs/features/attendance-cancellation-and-dashboard/checklist-report.md 99B97883B2EFA9246487557A9B9BDDFA1A16AEA04D84EE8F42CF70F47599A0C5
- docs/features/attendance-cancellation-and-dashboard/test-candidate.md 97316647D6CFEDE79A62266DB759E23EE91BF71CE35975EFDC98ABDF0EEDCA75
- docs/features/attendance-cancellation-and-dashboard/qa-baseline-review.md 7E4F442FE78A9818B4362D6C04483FFAC64D68654FE3533D2AAAFF83E4D26C3D