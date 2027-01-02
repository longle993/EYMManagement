# Checklist handoff round 5 for Attendance Reporting and Dashboard

Hard stage 5 scope recheck during Implement. Use EYMManagement main at b29b114c851800834640830bceb2ae64b40c2f16 with local feature work. The coordinator authored the delta. Review as an independent QA Test Engineer in this fresh project chat and record the actual chat reference. Apply the project-local Pstack test-behavior-not-implementation skill.

Carry forward the prior passing Checklist and its mappings for AC-01 through AC-13 and TC-01 through TC-12. Review only the nine generated Web paths added for Report and Register, the live leave state contract, and any affected gates. The generated leave state gives authorized editors version and eligibility without returning the protected reason. Confirm this fits TC-04 and TC-09, which restrict reason and history to the separate view action.

The coordinator ran Orval 8.55.0 in an isolated workspace using the checked-in config and transformer, the frozen live snapshot below, and the existing transport. The output has 15 additions and 5 modifications. Verify the exact generated delta, scope membership, and before-state originals or absence. Run CheckApprovals and CheckTestLock. Review whether any existing baseline is newly affected. Do not edit tests, locks, source, or the fixture. Write checklist-report-round-5.md under the feature directory only, beginning with Status: PASS or Status: FAIL, with fingerprints, exact checked scope and blockers. The coordinator promotes passing reports.

| Path | SHA-256 |
| --- | --- |
| docs/features/catechist-attendance-report-dashboard/spec.business.en.md | DB2728D0C4EACA90C91C762AB0471DA14CC721CDF3D3EBD0379B12287F5A839B |
| docs/features/catechist-attendance-report-dashboard/spec.technical.en.md | 20C6926B8A413322DFF2DDF4E5A9767B529D9EB829332062AC3D6AABE9601C46 |
| docs/features/catechist-attendance-report-dashboard/plan.en.md | 71560894D3929EF79EB407C015009C220A4B4CBDF4B50381B3B708EED1C16BDE |
| docs/features/catechist-attendance-report-dashboard/approval-business.json | AA460635EF62ADD36B11A9E514453D3A144E4CD499D25D68641502368103CF09 |
| docs/features/catechist-attendance-report-dashboard/approval-plan.json | 1CAA19FEC324E4269330EE00310FD4CA64B475C8C5BC8F755DAA845457E72E67 |
| docs/features/catechist-attendance-report-dashboard/analysis.md | 75DC152CC2446E2ECC7BF5A3FC0BD3158B1B072EC5695E783C6E57D36421070D |
| docs/features/catechist-attendance-report-dashboard/tasks.md | A7A29BEB68721613DC88676D972C33C825E1E798BA6458274655F45F3E59170C |
| docs/features/catechist-attendance-report-dashboard/original-manifest.json | 31A314E72EB9BB17ADC695047045D5BCF6D5C78DBE25E399E2C7C4977583F85B |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-4.md | 119ABBF7E802C890D9677789A1287BCC7F2852C8346D4E3BCAB53B7857CC16EA |
| docs/features/catechist-attendance-report-dashboard/test-lock.json | C29DDFE18E93AA7E1074B6C71B4D884F23E5BC369CF0166F16A77D70E1CF5B65 |
| AGENTS.md | 0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269 |
| src/EYMManagement.Web/AGENTS.md | F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A |
| workflow/modes/HARD.en.md | 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
| .artifacts/report-openapi-web-checklist.json | 96EB0F3887A80704D84FFF6DAE07395C2E6BCB5A59DDD9E6B1D63C0A7D9C93A7 |
| .artifacts/report-orval-scope-diff.json | 784D1A91B4AAA857236FCBC19FE1CFC2F509E7F7FC2D95F794A3E14E6C874923 |
