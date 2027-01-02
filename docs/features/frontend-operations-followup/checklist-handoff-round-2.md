# Checklist handoff ? Frontend operations follow-up

Stage 5 ? Hard ? Codex ? QA Test Engineer

- Feature `frontend-operations-followup`. Checkout `D:/LongLe/Code/EYMManagement` at `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`, with the existing Backend Operations Follow-up worktree changes providing the new API contracts.
- Author context is the original coordinator chat. This gate must run in a distinct new project chat initialized with this handoff. Record the actual gate context from the launch message or client.
- Criteria `AC-01` through `AC-18` and `TC-01` through `TC-10`. Proposed test command `pnpm --dir src/EYMManagement.Web test:acceptance` on Node 22.22.2 and pnpm 10.32.1. Configuration to be recorded during Test after this review.
- Output `docs/features/frontend-operations-followup/checklist-report.md`. Only the gate context writes the report.

| Frozen artifact or dependency | SHA-256 |
|---|---|
| `docs/features/frontend-operations-followup/spec.business.en.md` | `C151317D94AE3AE7988D93B9FBF6FD0152F082F24C9A3D876813AE3B8750C987` |
| `docs/features/frontend-operations-followup/spec.technical.en.md` | `4DB7C07BF055F43D893F5739F154F4B9B38778D378E3142895F7D7A8D86A396F` |
| `docs/features/frontend-operations-followup/plan.en.md` | `AB33E99355C23B540C03508E50016296E1AD64692410A232D42922DEFFBD3753` |
| `docs/features/frontend-operations-followup/approval-business.json` | `03FE316D81A8C480AF5D645AB71BBAE1B3090010F4368D73B9971C4BF9CC22C4` |
| `docs/features/frontend-operations-followup/approval-plan.json` | `E7B7C66A92F790CBC97C40002775263C07B14C475B02B436872FE758A4793FCB` |
| `docs/features/frontend-operations-followup/analysis.md` | `0889E5BCDCDBD23C813AB4918A07C879635E5D8250544D9E69EA4BFEEBFC851A` |
| `docs/features/frontend-operations-followup/tasks.md` | `F165F24D2433763157B25D14E40F57F5660C8422699D0D80839DB590BF319DAC` |
| `docs/features/frontend-operations-followup/baseline-paths.json` | `360EAEF724C246C00882FFB66FDDC371C08261934BE6907E5FA682E9A0E2328B` |
| `docs/features/frontend-operations-followup/workflow.json` | `47CFB4B6B9624B68FFF9E58635A9D1CDD9D24FFDA18D2363F9767FCF3BA152AD` |
| `workflow/modes/HARD.en.md` | `1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `docs/context/technical/frontend.en.md` | `690339EE7DCE9D3E7AF1334EC60BFF8E479DF3BB293E9EC4F81001C9EABEAA16` |
| `src/EYMManagement.Web/AGENTS.md` | `F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A` |
| `design-system/eymmanagement/MASTER.md` | `6640FC43E0E522160D51AA09371D01607FC3D0B9692210D0F9C321EB84D01BAD` |
| `.agents/skills/frontend-api/SKILL.md` | `BE644BE1E14F210FC91A1876AFBC88525A444ECB9A591DD17E7EFF4E9E856530` |
| `src/EYMManagement.Web/openapi/v1.json` | `E58F40637910B6D0466A4FFB7C05FAACEFADFE67E7A2BBAE76BA011159ACD927` |
| `src/EYMManagement.Web/src/services/generated/child-enrollments/child-enrollments.ts` | `411659B923F4165C93041C54F92C14012A59D358F9B689E90BBEA83FF5F484CB` |
| `src/EYMManagement.Web/src/services/generated/academic-years/academic-years.ts` | `CBC17CF03025C31E44B55868F8AA0C03B553C5A98E850C4B9F33EE9561CA4FE7` |
| `src/EYMManagement.Web/src/services/generated/access/access.ts` | `3CFD583B091DCD8E8780550E3C95A68909478592B6634A98C6760F2E3DD64FC9` |
| `src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts` | `B28BCEC20754DDDDCD65BC558BB297B3EE999F41F588B3184B34F412CE5ED1FF` |

Verify each fingerprint and approval using `workflow/scripts/Verify-Workflow.ps1 CheckApprovals frontend-operations-followup` under PowerShell 7. Check scope, entry points, coverage and behavior-first tests using `pstack:principle-test-behavior-not-implementation`. The checked-in `workflow/templates/handoff-checklist.md` specifies the report format. Report PASS only if the proposed tests and verified inputs cover all criteria. Report missing inputs or blocking findings with the stage to revisit. Do not author tests or change implementation in this review.

Round 2 reuses the original independent Checklist chat. Review the new Tasks evidence for Q-01 through Q-05 and reconfirm the frozen inputs. Previous report `docs/features/frontend-operations-followup/checklist-report-round-1.md` SHA-256 `608B9C86E0C30966D8B5EFDCCA25E4A6CA20BF28777201419070B01A17AA2347`.
