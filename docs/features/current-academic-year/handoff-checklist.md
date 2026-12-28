# Checklist handoff for current-academic-year

Stage 5 · Hard · Codex profile · Independent qa-test-engineer

- Checkout: D:/LongLe/Code/EYMManagement-current-academic-year, branch codex/current-academic-year, base a6de67cedb2175291df9cd06d2c9d40e0928b12f.
- Authors: specification context /root/academic_year_spec, Plan author /root/plan_flag_design, and coordinator /root for Analysis and Tasks.
- Plan reviewer: /root/academic_year_plan_review. Plan candidate digest: 11D24F312DF1BCB70646AAB14A9C741E2D01C9B7DD2461196D081F1CABB38976. The user approved this candidate after the separate Tech Lead approval.
- Criteria: AC-01 through AC-12 and TC-01 through TC-08.
- Fresh project chat: the receiving QA chat must report its own actual reference.
- Output: docs/features/current-academic-year/checklist-report.md.

## Frozen inputs

| Project-relative path | SHA-256 |
| --- | --- |
| docs/features/current-academic-year/spec.business.en.md | FE00747B3CD4A867FC43E388FC2AC9CF6FDC3D2C9A0FD96C5CD346C68E93BF70 |
| docs/features/current-academic-year/spec.technical.en.md | 9193D14BEC4F284232F4A8B75618D80D1BE4F573C7051BB0BF42B1BE936561BC |
| docs/features/current-academic-year/plan.en.md | 01836D8117FFEFCE90B303B4BA691F4A80C729519AB512A02D75CABDD2FE6A08 |
| docs/features/current-academic-year/approval-business.json | 16CB42D8147E4BD9660E70C014997BDB4652DE0367142B6AFA4E01FD134F075C |
| docs/features/current-academic-year/approval-plan.json | F1550B141D226084CA2B118E8AAAE980E9D05AB24DE3F344937531F911F59783 |
| docs/features/current-academic-year/analysis.md | F457177F9FB54EE5381D2BC1732FD60BF50C9616F944DAA5AC39449CDE1AB755 |
| docs/features/current-academic-year/tasks.md | F2DC169E78EF4D1A321063F043BE42C7ABAE60ECF0815FBDE5DDCF840B08DA67 |
| docs/features/current-academic-year/baseline.json | C9C24BCA45D1BE904E38D53DF79DA286A1D163312E6AB2BDEA7474B6C2E6F5FF |
| AGENTS.md | 035E373B113678569A2FB2CB3C5FD3250239BB4AC6865243B698D4601D88608A |
| workflow/modes/HARD.en.md | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| workflow/templates/handoff-checklist.md | 098ECCBD4F5295349A2EB6BF7A4B0EAB6A0134815A5D5FFD4587AE99550953AA |
| workflow.project.json | 51F181F523AFF2B8E58B5385A7D361E737197835D2A46DD3F9EB1A6C5A02514E |
| docs/context/technical/README.md | 20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B |
| .agents/skills/csharp-api-template/references/eymmanagement.md | 83DBAF9B03298E32751C474D2F63FAEAA561223D951D989E60033427FE1B1FC8 |
| docs/features/current-academic-year/checklist-round-1/checklist-report.md | 92B40A02188D7DEECD4326B40DE29F04C622D329EF6B3F72706506AAE9AB78E1 |
| docs/features/current-academic-year/checklist-round-2/checklist-report.md | 9727B9F65C364D207A7912E1BD100EE79522DF0E7BC044B77891903CE08F11E4 |

## Review request

Act as the independent qa-test-engineer in a fresh project chat for the revised Checklist. Confirm that QA-01, QA-02 and QA-03 in the archived reports are resolved by the current configuration and Tasks. The full API project scope includes WebAccess. The historical approval and pre-write authorization work at Test remains explicitly pending. Verify the frozen paths and hashes and run CheckApprovals for current-academic-year using the checkout's Verify-Workflow.ps1. Review scope, source evidence, concurrency, provider migration, permission semantics, criterion coverage and test intent. Each proposed test should cover an observable rule, authorization, state change or failure and be implementable with the real SQL Server fixture. Check how the untouched historical QA locks are handled before protected test edits. The previously reported stale approvals are prerequisites to reconcile with their owners at Test. Record any issue that also prevents freezing this Checklist. Use the supplied baseline manifest to verify unchanged or absent implementation paths. Use only English workflow inputs. Write only the Checklist report. Do not author feature tests, approve any test lock or implement this feature during Checklist.

Start the report with Status: PASS or Status: FAIL. Include the fresh chat reference, all frozen fingerprints, a criterion coverage table, and blocking findings with the return stage. The coordinator advances after verifying the independent report.
