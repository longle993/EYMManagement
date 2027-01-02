# Checklist handoff for catechist attendance Report and Dashboard

Hard stage 5, Codex profile. Assign to an independent QA Test Engineer in a fresh project chat. Author context is the coordinator in the feature chat and the Plan approval context is /root/tech_lead_plan_review.

Use the project root D:/LongLe/Code/EYMManagement at main, base b29b114c851800834640830bceb2ae64b40c2f16, with the local feature artifacts and pre-existing edits. The receiving chat records its actual reference in the report. Review AC-01 through AC-13 and TC-01 through TC-12. Use project-local Pstack test-behavior-not-implementation. Read English inputs only.

Run CheckApprovals and verify every SHA-256 below. Review spec clarity, feasibility, lock impact, criterion coverage and test behavior. Flag prerequisites that must be met before test authoring or before implementation, including exact closure scope. Write docs/features/catechist-attendance-report-dashboard/checklist-report.md starting with Status: PASS or Status: FAIL, with the chat reference, reviewed fingerprints, criterion coverage table and any blockers with affected stage. Edit only that report.

| Path | SHA-256 |
| --- | --- |
| docs/features/catechist-attendance-report-dashboard/spec.business.en.md | DB2728D0C4EACA90C91C762AB0471DA14CC721CDF3D3EBD0379B12287F5A839B |
| docs/features/catechist-attendance-report-dashboard/spec.technical.en.md | 20C6926B8A413322DFF2DDF4E5A9767B529D9EB829332062AC3D6AABE9601C46 |
| docs/features/catechist-attendance-report-dashboard/plan.en.md | 71560894D3929EF79EB407C015009C220A4B4CBDF4B50381B3B708EED1C16BDE |
| docs/features/catechist-attendance-report-dashboard/approval-business.json | AA460635EF62ADD36B11A9E514453D3A144E4CD499D25D68641502368103CF09 |
| docs/features/catechist-attendance-report-dashboard/approval-plan.json | 1CAA19FEC324E4269330EE00310FD4CA64B475C8C5BC8F755DAA845457E72E67 |
| docs/features/catechist-attendance-report-dashboard/analysis.md | 75DC152CC2446E2ECC7BF5A3FC0BD3158B1B072EC5695E783C6E57D36421070D |
| docs/features/catechist-attendance-report-dashboard/tasks.md | CC8AC2A4781B3784BDF15FD440DB677378F257C44AC9D3276BBF1083B4B6F24D |
| AGENTS.md | 0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269 |
| src/EYMManagement.Web/AGENTS.md | F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A |
| docs/context/technical/README.md | 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7 |
| docs/context/technical/frontend.en.md | 690339EE7DCE9D3E7AF1334EC60BFF8E479DF3BB293E9EC4F81001C9EABEAA16 |
| workflow/modes/HARD.en.md | 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319 |
| workflow/templates/handoff-checklist.md | AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6 |
| .artifacts/pstack-codex/plugins/pstack/skills/blast-radius/SKILL.md | 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-sequence-verifiable-units/SKILL.md | 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
| docs/features/catechist-attendance-report-dashboard/original-manifest.json | 94E833ECF6F04798C3D180E24E63C2AD9515CADBDD053D373F804DEA00F6EC9B |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-1.md | 7B3C376B0DB9A6FD3BF755DFB35630286F0F96C9B3355F6775A2CDB4F1079CF6 |
| workflow.project.json | 08D9D97502253CBF5573C7587C7F70F27142C2C89D1DC9CB73BD8EF1C21CCF6D |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-2.md | 9A759FC28FB7AFC61A885373640B151ED51A581AA5932783D7072FBE95E2ECF9 |

This revised handoff addresses QA-01 through QA-03. Verify the feature-specific command and test inputs, the exact path list and original manifest, and assigned migration, workload and production verification. The workflow configuration in the baseline was taken from Git HEAD before the feature override.

Round 3 adds the actual roster dialog, schema and draft paths and original copies, plus the read-only Orval HTTP mutator in the test input scope.
