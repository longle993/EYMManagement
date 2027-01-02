Status: FAIL

# Checklist report — Frontend operations follow-up, round 2

Hard · Stage 5 · Codex · Independent QA Test Engineer

- Round 1 gate chat reused for this review [Frontend operations checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:398fa993d088ae0ea2644926ed32c3b8cd279b9d08842fe01ef93fcb35f933c2).
- Coordinator and author context [List APIs Missing FE Integration](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/0c7f3cb6-70ed-40a5-af9a-16e1cc83de6c). The T3 client lists the gate as a distinct top-level project chat. Its launch message supplied the round 1 handoff. The coordinator sent the revised handoff into this existing chat.
- Checkout D:/LongLe/Code/EYMManagement at c3edcd8cf895a61779c38ad77019b5781fa9eb3d with the Backend Operations Follow-up changes present. The 160 declared paths match the baseline inventory, including the hashes of 136 existing files and the absence of 24 planned additions.
- Round 2 CheckApprovals exited 0 under the provided PowerShell 7 using workflow/scripts/Verify-Workflow.ps1 CheckApprovals frontend-operations-followup. The English business and plan approval records bind to the reviewed artifacts. The business spec's pending-approval sentence predates the verified approval record.
- All 25 technical inventory method/path pairs exist in the frozen OpenAPI snapshot. The relevant backend handlers and current code paths were inspected directly. The December 25 Graphify query did not resolve either Roles workspace or assignment-dialog caller.
- The proposed command is **pnpm --dir src/EYMManagement.Web test:acceptance**. Package scripts and runner includes confirm it covers Vitest unit, component and offline contract tests plus the default Playwright suite. Node 22.22.2 and pnpm 10.32.1 were available via the local Node installation and Corepack. Planned test and lock execution belongs to Stage 6. This gate reviewed test intent.

## Criterion review

AC rows cite spec.business.en.md and TC rows cite spec.technical.en.md. P and T refer to plan.en.md and tasks.md. Covered means the proposed evidence addresses the criterion at Checklist.

| Criterion | Plan / task | Observable behavior reviewed | Result |
|---|---|---|---|
| AC-01 | P1/P3/P7, T1/T3/T7 | Later pages and searches show the expected server results, obsolete filters have no effect, and verified off-page selections stay usable. | Covered |
| AC-02 | P3, T3 | Current year and authorized classroom entry load one verified year. Invalid scope or missing setup gives guidance while supported filters and paging show the right rows. | Covered |
| AC-03 | P5/P7, T5/T7 | A later-page role can be selected and acted on in both surfaces. Existing workbook tests exercise template-driven workflows. The added QR scenario selects the second candidate and checks the routed scan and confirmed result. | Covered (Q-01 resolved) |
| AC-04 | P2, T2 | Fresh details replace stale row values. A missing or inaccessible record prevents saving. | Covered |
| AC-05 | P2, T2 | The off-page current year appears, absence differs from failure, and details and Dashboard display the exact authorized total. | Covered |
| AC-06 | P2, T2 | Confirming one or multiple targets changes the intended rows through the corresponding route. Conflicts preserve affected rows and a scope change blocks dispatch. | Covered |
| AC-07 | P4, T4 | Both parent entry points page their own active records and keep accessible enrollment rows visible under partial grants. | Covered |
| AC-08 | P4, T4 | An eligible enrollment appears in both authorized views, a repeated enrollment leaves one row, and a different same-year classroom requires transfer. | Covered |
| AC-09 | P4, T4 | Transfer replaces the active enrollment, a stale source refreshes the views, and withdrawal removes the selected active row. History remains service-owned. | Covered |
| AC-10 | P5, T5 | Vietnam month and filters yield the expected rows, including QR-origin records. Opening a row returns its exact detail. | Covered |
| AC-11 | P5, T5 | Backfill uses the lesson month and seconds. Invalid or duplicate input leaves the existing rows intact. The added scenario proves two distinct seconds produce independently openable rows and an exact duplicate preserves both. | Covered (Q-02 resolved) |
| AC-12 | P5, T5 | Correction changes only the chosen record's time. Removal affects only that record and a stale write gives failed-write feedback. | Covered |
| AC-13 | P6, T6 | An eligible later occurrence saves on the same date after an earlier occurrence has started, updates the QR window and preserves siblings. | Covered |
| AC-14 | P6, T6 | Conflict and cancellation preserve saved hours. Recurrence changes warn. The added scenarios cover a cutoff reached only by the proposed hours and an allowed series edit that preserves an override. | Covered (Q-03 resolved) |
| AC-15 | P7, T7 | Mismatch suppression, secure dispatch and clearing are proposed. The routed HTTPS fixture covers the actual form and transport, and the isolated backend scenario covers target-session invalidation. | Covered (Q-04 resolved) |
| AC-16 | P7, T7 | Confirmation binds to the selected account, custom role or membership. Refreshed lists and effective access show the intended revocation and a retained grant from another role. | Covered |
| AC-17 | P7, T7 | Self-actions warn and change the initiating session. Protected and last-Administrator conflicts preserve access. Late replies leave a replacement session usable. | Covered |
| AC-18 | P4/P5/P7, T4/T5/T7 | Denied labels preserve authorized rows, skip reference reads and clear stale scoped state. The added lost-response scenario blocks a repeat write until the authorized state is revalidated. | Covered (Q-05 resolved) |
| TC-01 | P1/P3/P7, T1/T3/T7 | Requests follow navigation, Load more and supported filters. Later results, exact-ID labels and verified selections remain usable under paging and search. | Covered |
| TC-02 | P3, T3 | Default, alternate and classroom-derived years load only after verification. Invalid deep links cannot load unauthorized assignments. | Covered |
| TC-03 | P2, T2 | Detail and edit use fresh authorized values. Counts come from the scoped total. A change in year blocks dispatch from a stale classroom editor. | Covered |
| TC-04 | P2, T2 | Individual and bulk paths retain their distinct outcomes. The selected target, conflict feedback and unchanged affected rows accompany request assertions. | Covered |
| TC-05 | P4, T4 | Scoped enrollment reads and exact IDs produce an observable replacement or withdrawal. Stale transfer and denied references leave the views in a usable authorized state. | Covered |
| TC-06 | P5, T5 | Fixed-clock month and date assertions, exact record identity and safe writes are proposed. The two-timestamp case verifies that seconds survive through the user flow. | Covered (Q-02 resolved) |
| TC-07 | P6, T6 | Time and QR changes, midnight clamping and sibling preservation are observable. The proposed-window boundary and override-preserving edit now have separate outcome assertions. | Covered (Q-03 resolved) |
| TC-08 | P7, T7 | Requests bind to stable targets and server conflicts preserve access. The added secure UI scenario covers clearing, exposure, HTTPS, redirect refusal and replay behavior. | Covered (Q-04 resolved) |
| TC-09 | P7, T7 | The initiating session ends or refreshes after the write, a late result cannot restore lost access, and a replacement login remains usable. | Covered |
| TC-10 | P1–P5/P7, T1–T5/T7 | Verify role editor grants, denied labels and expired results through routed outcomes. The stateful transfer fixture applies the write before losing the response and verifies reconciliation before retry. | Covered (Q-05 resolved) |

## Round 2 findings

All five round 1 test-intent findings are resolved in the revised Tasks. Only the Tasks fingerprint changed among the 20 frozen input rows. The authorized scope still matches all 160 baseline entries. The unchanged evidence and the five new outcome scenarios support all 28 criteria at the proposed-test level.

| Finding | Revised evidence in Tasks | Result |
|---|---|---|
| Q-01 | T5 selects the second existing QR candidate, confirms the exact scan target and checks the visible result. The workbook regression still uses the existing suites. | Resolved |
| Q-02 | T5 creates separately openable records at two seconds in the same minute, then proves an exact duplicate preserves both. | Resolved |
| Q-03 | T6 holds the clock between the proposed and stored QR openings and verifies persisted hours. A separate permitted series update verifies override preservation without the replacement warning. | Resolved |
| Q-04 | T7 specifies a routed HTTPS browser fixture for the real password form and Fetch transport. It covers clearing, exposure, redirect refusal, dispatch and replay, plus separate target-session evidence on the isolated backend. | Resolved |
| Q-05 | T4 simulates a committed transfer with a lost response, holds revalidation, and observes the interim feedback, blocked retry and reconciled views. | Resolved |

## Blocking issue

- **Q-06 · Stage 5 (Checklist) context.** The archived handoff binds Tasks at 7D3869BD18CD3A19CDF197685BDD402CC330E358BEB0B914FC76B10F4E319729. The revised handoff binds Tasks at F165F24D2433763157B25D14E40F57F5660C8422699D0D80839DB590BF319DAC. The T3 client confirms this is the same top-level chat that received the round 1 handoff. The [Hard session reuse rule](../../../workflow/WORKFLOW.en.md#reuse-named-agents-and-sessions) requires a fresh chat when reviewed inputs change. The handoff also requires a distinct chat initialized with its frozen inputs. The round 2 reuse instruction conflicts with both. The coordinator must return to Stage 5 with this verified handoff in a fresh project chat before advancing to Test.

- Archived round 1 report: checklist-report-round-1.md, SHA-256 608B9C86E0C30966D8B5EFDCCA25E4A6CA20BF28777201419070B01A17AA2347.

## Verified frozen inputs

- docs/features/frontend-operations-followup/checklist-handoff.md — 00D5C6A0D5D49A17B65A1BB2A24C2D635EA509FFA50FAC93B2CECFBEEF702DF1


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

## Additional decision inputs

| Input | SHA-256 |
|---|---|
| workflow/WORKFLOW.en.md | 47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E |
| workflow/PROFILES.md | 2354F13811F9BCAA2ECA1F522FB7CDB6C19629C0D9B207E3DF932A796297198C |
| MAP.md | 9FF1197BAFFC860194EB17C93F6CC850AD0BA431FA5F11219621CC2FCC06FEDA |
| AGENTS.md | 0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269 |
| .agents/skills/spec-driven-workflow/SKILL.md | 189589818DB78AAB75E013F6B643338099477DE5CD34EEEA0FAE418BC71C1040 |
| .agents/skills/frontend-review/SKILL.md | 359679F2D3BD670AFB2A40D3F86772EC9567B7322C3B2061FB5AFDD7BB255811 |
| .codex/agents/qa-test-engineer.toml | BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
| src/EYMManagement.Web/package.json | 0A68AA8959BC81B6ED812C38E83EEA18436F3451F8529E9547F81B069CEFBF32 |
| src/EYMManagement.Web/playwright.config.ts | 9D58FA0B1261BDF082D09A259EFA93C3E30FA8E24D347A2A6322E60ABA771889 |
| src/EYMManagement.Web/vitest.config.ts | FC79B103DC744A4696F5DB93E51D32248E0E0F4A2F11A64312B1091D62524887 |

The Pstack review skill was loaded from the checkout pinned at 270c71fa27e0f5128a073424e3e6fe3042606555. Review judged expected outcomes, visible state and real request contracts. Presence, mock invocation and fixture setup alone did not count as evidence.

