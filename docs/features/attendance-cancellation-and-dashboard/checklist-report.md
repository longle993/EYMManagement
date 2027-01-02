Status: PASS

# Stage 5 Checklist for attendance-cancellation-and-dashboard

Hard / Codex / qa-test-engineer. Fresh project chat `mcp:launch:1dd26a306225665c49f2884fdf9b651d3028e9a642256c49123e7d9dcc7d0667`.
Coordinator and analysis/tasks author `052ab26b-a942-4a71-b6b8-f2ca3712de47`. Business author `/root/specification`, plan author `/root/technical_author`, approver `/root/tech_lead`.

Checkout D:/LongLe/Code/EYMManagement at 20cb79fac2b838189a65c615d16e784236a8310c. All 30 frozen SHA-256 values matched. PowerShell 7.7.1 CheckApprovals passed. The 49 task paths match baseline.json. Existing files and their saved copies matched the recorded hashes, and paths marked absent were absent.

## Criterion review

AC rows refer to spec.business.en.md and TC rows to spec.technical.en.md. P numbers identify plan.en.md Approach items and T numbers identify tasks.md units. T1 and T7 cover verification across units.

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

## Feasibility and scope

The existing transaction gates support the proposed ordering and year recheck. The page projection separates cancellation from editing. The additive registration marker preserves older callers. The plan accounts for all four affected division client callers and contract regeneration. T3 places new filtered division checks in RosterTests and retains existing acceptance suites unchanged. T4 adds a direct denied write with persisted readback and an authorized control.

SQL checks establish durable state and permissions. Component and browser checks establish timed actions, form decisions, selection and recovery. These protect distinct outcomes. No presence-only, implementation-mirroring or duplicate test proposal identified. Live account eligibility remains unconfirmed. If the isolated eligible read reveals a server defect, return to Stage 2 before expanding Overview scope.

## Blocking findings

None for Stage 5. Stage 6 requires independent QA resolution of the seven existing lock drifts recorded in analysis.md before protected edits. This review approves no lock or replacement. No tests or implementation performed.

## Input SHA-256

- docs/features/attendance-cancellation-and-dashboard/handoff-checklist.md B7A103DA0D9E9A5EE9B8B04FCE6B9F5E7D42A38396580A10CAA68CAA71CCCB1A
- docs/features/attendance-cancellation-and-dashboard/spec.business.en.md 0B86F68EAA84E2588792A98F9E2249837ACB66351C1E5916FD1F954C95736E36
- docs/features/attendance-cancellation-and-dashboard/spec.technical.en.md E3A83A4A6DBAA0802F95BBE79032670FD1C103BA8631DD6DCEB9EC1EB89D3D56
- docs/features/attendance-cancellation-and-dashboard/plan.en.md 9C1A4DA786DE63B74DC075F4B9FBF7F52B66CCEEBDF1A6114AE24AF98443E81C
- docs/features/attendance-cancellation-and-dashboard/approval-business.json FB8625757C06388CB4690F0531ADF23144F5CD0AE37CCEF4370ACAB762AA21E0
- docs/features/attendance-cancellation-and-dashboard/approval-plan.json 04D7044CA54074C9539BD47308A7982AA121DE0454708FBA067B532C49BCD7FD
- docs/features/attendance-cancellation-and-dashboard/analysis.md E86423B7A6DD76AEDBC89F2D125A701BB4F00D45918DFCF2A796C5E4B1DC6368
- docs/features/attendance-cancellation-and-dashboard/tasks.md BDF77478558C7D183E14359FFAAA25830340D7D0EBB6F2465199F4F6A376E2BA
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
