Status: PASS

# Stage 5 Checklist for the final cutoff and QR fixture amendments

Hard / Codex / qa-test-engineer. Independent fresh Codex project chat 01a2d601-db48-7e61-be10-3173763cfca7 (GPT-6.2 Sol Medium). The coordinator and amendment author used T3 thread 052ab26b-a942-4a71-b6b8-f2ca3712de47. The original test author was /root/senior_dev, as recorded by the preceding Checklist. This review context authored neither candidate.

Checkout HEAD 20cb79fac2b838189a65c615d16e784236a8310c. Verified handoff-checklist-final-amendment.md SHA-256 5B910BD22661397FCA6D256B0F383E5125ABE2C1DB02785C128087FF5C32E27E and all 12 fingerprints below. PowerShell 7.7.1 ran workflow/scripts/Verify-Workflow.ps1 CheckApprovals attendance-cancellation-and-dashboard successfully. The preceding live QR Checklist provides the unchanged scope and criterion evidence.

## Criterion review

The preceding Checklist's AC-01 through AC-08, TC-01 through TC-06 and approved QR recovery rows carry forward for Tasks 1 through 9. The two final rows address the Tasks additions.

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
| AC-01/02, TC-01 | P1 T2,10 | With attendance present, the API still rejects protected schedule changes and catechist deletion. Removing the first of two check-ins keeps cancellation blocked. Removing the second allows cancellation before cutoff. For the later 08:00–11:00 occurrence, deleting its last check-in at 08:00 leaves only the time rule. At the persisted 11:00 end the API returns 409 lesson_schedule_ended. Catechist deletion still succeeds. | PASS |
| Approved live QR recovery | T9,11 | The existing real-browser test still requires the decoded QR from the PDF to equal the original payload and every supplied expected name field to appear after the same normalization. Focusing the PDF and repeating the existing copy during polling improves the clipboard observation. | PASS |

## Scope and approval

The user expressly approved the legacy API test change at coordinator thread position 240 and delegated the remaining completion decisions at position 245. Tasks 10 and 11 add only AttendanceContractTests.cs and qrFixture.ts to the 51-path scope from the preceding Checklist. The current Tasks scope, preserved baseline and final mirror manifest contain the same 53 paths. Every preserved original matched its recorded SHA-256, or its recorded absence. The two files in the primary checkout match those originals. Both mirror diffs are confined to the approved behavior check and clipboard fixture changes, and the other 51 mirror paths match the primary checkout and tested manifest.

| Amended file | Preserved SHA-256 | Mirror SHA-256 |
| --- | --- | --- |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs | 8F77931D0698C3DFC25AEE9D60BEF4CE6A6BEC2D227910D230B521CAB6FDF446 | 62F467F824D3356CCD7967BF7D496ED298ECB296769C081C92D309B4171C6C81 |
| src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts | 9207C5D8323772B6E79E277163879FE9E12C49108DF99F13A853F99FA98D5347 | 9D8A3BB412D42EE7C46B82B1D73576FF71045332591983B7BF1D9075AEA6F64B |

The approved cutoff continues to use the last persisted occurrence, including its end time, and the HTTP test checks the exact equality boundary. The QR fixture retains both content checks. The preceding Checklist's live dashboard eligibility observation remains open. A reproduced server-side eligibility defect returns to Plan. The two amendments pass supplemental Checklist and proceed to independent Stage 6 candidate review.

## Verified frozen inputs

- docs/features/attendance-cancellation-and-dashboard/spec.business.en.md 0B86F68EAA84E2588792A98F9E2249837ACB66351C1E5916FD1F954C95736E36
- docs/features/attendance-cancellation-and-dashboard/spec.technical.en.md E3A83A4A6DBAA0802F95BBE79032670FD1C103BA8631DD6DCEB9EC1EB89D3D56
- docs/features/attendance-cancellation-and-dashboard/plan.en.md 9C1A4DA786DE63B74DC075F4B9FBF7F52B66CCEEBDF1A6114AE24AF98443E81C
- docs/features/attendance-cancellation-and-dashboard/approval-business.json FB8625757C06388CB4690F0531ADF23144F5CD0AE37CCEF4370ACAB762AA21E0
- docs/features/attendance-cancellation-and-dashboard/approval-plan.json 04D7044CA54074C9539BD47308A7982AA121DE0454708FBA067B532C49BCD7FD
- docs/features/attendance-cancellation-and-dashboard/analysis.md E86423B7A6DD76AEDBC89F2D125A701BB4F00D45918DFCF2A796C5E4B1DC6368
- docs/features/attendance-cancellation-and-dashboard/tasks.md 4701B7634F5A280A85E7442B823A15442DAE4AD68B5C02C5CB97A44C2E8ED4D9
- docs/features/attendance-cancellation-and-dashboard/baseline.json 132ED3DA02C189F78F5B1B2317349B1E01BCF5C4ED189B56D1042CD92235F6E7
- docs/features/attendance-cancellation-and-dashboard/handoff-checklist-live-qr-amendment.md 36531F519F2EEE5FD84FCE4B5FDC97B152E6A148742898C29BDBD44401FC9D4E
- docs/features/attendance-cancellation-and-dashboard/checklist-report-live-qr-amendment.md 2054AF67FC762B66A4A19DCB9B751DDA4BC33F9D27D7E73CFB4D332EDDA3D82F
- docs/features/attendance-cancellation-and-dashboard/qa-final-amendment-evidence.md 393A8E45BC333DFD10AC1C5FEACCA8C1CAD5A6516CACF853D80FFC5AC6B98BD4
- docs/features/attendance-cancellation-and-dashboard/implementation-tested-scope-final.json 24A4423E6C249A023F030245E233BEC5623C530F8B646CDEE369F794BA12399F
