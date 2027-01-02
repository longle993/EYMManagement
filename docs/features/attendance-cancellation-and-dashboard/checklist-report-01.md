Status: FAIL

# Stage 5 Checklist for attendance-cancellation-and-dashboard

Hard / Codex / independent qa-test-engineer. Fresh project chat mcp:launch:95b5d62a4ff798709bc2a318fabb7e406d7af42510a9ee30269c57a6e0c9b6da. Coordinator and analysis/tasks author 052ab26b-a942-4a71-b6b8-f2ca3712de47. Business author /root/specification, plan author /root/technical_author, independent approver /root/tech_lead.

D:/LongLe/Code/EYMManagement at 20cb79fac2b838189a65c615d16e784236a8310c. All 30 frozen SHA-256 values matched. The 49 task paths matched the baseline path set and their recorded content or absence. PowerShell 7.7.1 Verify-Workflow.ps1 CheckApprovals attendance-cancellation-and-dashboard passed with exit 0. This review evaluates proposed coverage only. No tests ran.

## Blocking finding

**B1 — Return to Stage 4, task 4 (TC-04).** The contract requires direct unauthorized designation through PUT /api/catalog/academic-years/{id}. Task 1 keeps CurrentAcademicYearTests unchanged and task 4 relies on its API coverage. In tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs the permission matrix denies POST with isCurrent at lines 512–515 and 550–553. Its PUT at lines 530–534 succeeds with UPDATE. The proposed checks could all pass if PUT allowed a caller without UPDATE to replace the current year. Hiding the editor would leave this defect undetected.

Assign a direct denied PUT case to an authorized SQL API test path and include it in the focused command, or identify an existing equivalent case and include that case. With A current and B eligible, submit a valid edit of B with isCurrent true as a viewer lacking UPDATE. Assert 403 forbidden and read back A as sole current and B unchanged using an authorized caller. Retain the allowed switch as a positive control. Refresh the frozen handoff for a fresh Checklist after correction.

## Criterion review

AC rows refer to spec.business.en.md and TC rows to spec.technical.en.md. P numbers identify plan.en.md approach items and T numbers identify tasks.md units.

| Source | Coverage | Observable behavior to verify | Result |
| --- | --- | --- | --- |
| AC-01 | P1 T2,5 | Before start, during a session and in a gap, cancellation changes status, preserves roster and closes check-in. | PASS |
| AC-02 | P1 T2,5 | Ended, cancelled, attended and inaccessible schedules reject stale or direct writes without changing records. Known blockers disable both actions. | PASS |
| AC-03 | P1 T2 | Manual and QR races each persist only the winning outcome in both orders. | PASS |
| AC-04 | P2 T4 | First explicit selection and replacement leave one current year. Ordinary edits preserve designation and refreshed status. | PASS |
| AC-05 | P3 T3,5 | A creator without year view can register with permitted current-year choices or without a roster. Verify saved year and unchanged older rosters alongside selector removal. | PASS |
| AC-06 | P3 T3,5 | Missing year gives setup guidance, failed lookup retries and stale submission requires refresh and reselection while retaining schedule fields. No partial save. | PASS |
| AC-07 | P4 T6 | Ordered eligible options use saved, default, then first eligible precedence. Missing year affects widget data only. | PASS |
| AC-08 | P4 T6 | Empty success and absent grant show fallback. Failed lookup recovers on retry. Revocation hides previously accessible data. | PASS |
| TC-01 | P1 T2 | Verify 204 before actual overridden end, 409 lesson_schedule_ended at equality including commit recheck, distinct cancelled/in-use conflicts and access denials. Preserve occurrences. | PASS |
| TC-02 | P1 T2,5 | Contrast a real deadline with blocked null rows. Advance the clock across cutoff in both views, refresh stale rejection and preserve edit restrictions. | PASS |
| TC-03 | P1 T2 | Deterministic SQL blocking must make the waiter observe committed attendance or cancellation. Read back final state for each ordering. | PASS |
| TC-04 | P2 T1,4 | Checked PUT sends true, ordinary PUT omits the flag. Unauthorized PUT and preservation of the prior selection lack assigned API evidence. | FAIL B1 |
| TC-05 | P3 T3,5 | Verify ID-only context, denied year read and denied noncreator, filtered versus legacy divisions, mode grants, marker mismatch 409 and missing year 404, rollback and unmarked compatibility. | PASS |
| TC-06 | P4 T6 | Separate ordered eligible 200 from widget missing-year 404. Exclude disabled, unarranged and nonmatching layouts. Verify retry, selection recovery and access isolation. | PASS |

## Feasibility and scope

The existing transaction gates, persisted occurrence data and current-year write support the proposed approach. Keep explicit SQL contention evidence separate from sequential lifecycle checks. The additive marker preserves legacy clients. Regeneration affects four division callers. Tasks 1 and 3 place filtered division assertions in RosterTests, resolving the plan's reliance on unchanged DivisionTests for new behavior. Keep unfiltered regression coverage distinct. A selector absence alone cannot establish registration correctness. Pair it with submitted and persisted year checks. No other proposed coverage depends solely on presence, call counts or implementation details.

Local Dashboard configuration does not establish account eligibility. Reproduce the two responses separately in the isolated fixture and return a demonstrated server defect to Stage 2. Existing drift for the seven locks recorded in analysis.md remains a Stage 6 QA dependency before protected edits. This report grants no lock replacement or implementation authorization.

## Verified inputs and SHA-256

- docs/features/attendance-cancellation-and-dashboard/spec.business.en.md 0B86F68EAA84E2588792A98F9E2249837ACB66351C1E5916FD1F954C95736E36
- docs/features/attendance-cancellation-and-dashboard/spec.technical.en.md E3A83A4A6DBAA0802F95BBE79032670FD1C103BA8631DD6DCEB9EC1EB89D3D56
- docs/features/attendance-cancellation-and-dashboard/plan.en.md 9C1A4DA786DE63B74DC075F4B9FBF7F52B66CCEEBDF1A6114AE24AF98443E81C
- docs/features/attendance-cancellation-and-dashboard/approval-business.json FB8625757C06388CB4690F0531ADF23144F5CD0AE37CCEF4370ACAB762AA21E0
- docs/features/attendance-cancellation-and-dashboard/approval-plan.json 04D7044CA54074C9539BD47308A7982AA121DE0454708FBA067B532C49BCD7FD
- docs/features/attendance-cancellation-and-dashboard/analysis.md E86423B7A6DD76AEDBC89F2D125A701BB4F00D45918DFCF2A796C5E4B1DC6368
- docs/features/attendance-cancellation-and-dashboard/tasks.md 209719FB96D8DAA61077E7F2BFC6F20CACF2E52DEA95947EBAA1D54DD531BB98
- docs/features/attendance-cancellation-and-dashboard/baseline.json 42F372A691ECEB00AF007A994C9C3BDA77B377F76274BB8ECF31CFB003F62E37
- AGENTS.md DE991C375D757B69E87C35BBC9A4B0ACCA59EF0C0DE4C5CFB145F262647AE483
- MAP.md D0B75155AC2F4C1396769BEEF44F2E2B13E0FB790F7A1EFAB9C1450E0F19C8B3
- src/EYMManagement.Web/AGENTS.md F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A
- workflow/WORKFLOW.en.md 9BEDA927198076A7CFCDC9CE43E946D9C2DD66B97929795CFC2EC652143F0BCF
- workflow/modes/HARD.en.md 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319
- workflow/SKILLS.md C14F59C3DFD644E64B3762D691AB56F7177498BF3E7AC1F2A1AEF2F89A0F40FF
- workflow/PROFILES.md 2354F13811F9BCAA2ECA1F522FB7CDB6C19629C0D9B207E3DF932A796297198C
- workflow/ROUTING.en.md 43259AC0630085B90E345FCA7E7CF04F21C54D0D3D05FDDFD032D36BF2523FA8
- workflow/templates/handoff-checklist.md AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6
- docs/context/technical/README.md 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7
- docs/context/business/README.md EC02AFA91F3D863599271CD9E6F32328C298C3ABB481BE50BC8438A7AF32F48C
- .codex/agents/qa-test-engineer.toml BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689
- .agents/skills/frontend-form/SKILL.md 2E964FF233EFFB19E8B0FAA4C54D97B8127E07C9106332004D340AD92D9C6E78
- .agents/skills/frontend-feature/SKILL.md D2B200D7DE22EDCE8120A323D2D0CCE0D699DB30F784E266D045C46E9210BAB0
- .agents/skills/csharp-api-template/SKILL.md 6410C76381BC70BF7D06279DD77428A3428FB975A0B0F196441CCAE4F70E5C2A
- .agents/skills/spec-driven-workflow/SKILL.md 189589818DB78AAB75E013F6B643338099477DE5CD34EEEA0FAE418BC71C1040
- .agents/skills/ponytail/SKILL.md 9BADD22A32E19CB884E46DFA8D3AAE82BB81DFA5484105B8B4F0262DF823A509
- .artifacts/pstack-codex/plugins/pstack/skills/principle-foundational-thinking/SKILL.md 008E640125A66A9985FBDC601127C71CA05C2CE02C7EE1CF1BF6C1E5221B617A
- .artifacts/pstack-codex/plugins/pstack/skills/architect/SKILL.md 158A00F72CA9A1A36775550528A04270D8B2ED29B61EC28D0E8271BE8643E0D5
- .artifacts/pstack-codex/plugins/pstack/skills/blast-radius/SKILL.md 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049
- .artifacts/pstack-codex/plugins/pstack/skills/principle-sequence-verifiable-units/SKILL.md 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743
- .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4
