Status: FAIL

# Checklist report — Frontend operations follow-up

Hard · Stage 5 · Codex · Independent QA Test Engineer

- Fresh gate chat [Frontend operations checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:398fa993d088ae0ea2644926ed32c3b8cd279b9d08842fe01ef93fcb35f933c2).
- Coordinator and author context [List APIs Missing FE Integration](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/0c7f3cb6-70ed-40a5-af9a-16e1cc83de6c). The T3 client lists the gate as a distinct top-level project chat. Its launch message supplied the frozen handoff.
- Checkout D:/LongLe/Code/EYMManagement at c3edcd8cf895a61779c38ad77019b5781fa9eb3d with the Backend Operations Follow-up changes present. The 160 declared paths match the baseline inventory, including the hashes of 136 existing files and the absence of 24 planned additions.
- CheckApprovals exited 0 under the provided PowerShell 7 using workflow/scripts/Verify-Workflow.ps1 CheckApprovals frontend-operations-followup. The English business and plan approval records bind to the reviewed artifacts. The business spec's pending-approval sentence predates the verified approval record.
- All 25 technical inventory method/path pairs exist in the frozen OpenAPI snapshot. The relevant backend handlers and current code paths were inspected directly. The December 25 Graphify query did not resolve either Roles workspace or assignment-dialog caller.
- The proposed command is **pnpm --dir src/EYMManagement.Web test:acceptance**. Package scripts and runner includes confirm it covers Vitest unit, component and offline contract tests plus the default Playwright suite. Node 22.22.2 and pnpm 10.32.1 were available via the local Node installation and Corepack. Planned test and lock execution belongs to Stage 6. This gate reviewed test intent.

## Criterion review

AC rows cite spec.business.en.md and TC rows cite spec.technical.en.md. P and T refer to plan.en.md and tasks.md. Covered means the proposed evidence addresses the criterion at Checklist.

| Criterion | Plan / task | Observable behavior reviewed | Result |
|---|---|---|---|
| AC-01 | P1/P3/P7, T1/T3/T7 | Later pages and searches show the expected server results, obsolete filters have no effect, and verified off-page selections stay usable. | Covered |
| AC-02 | P3, T3 | Current year and authorized classroom entry load one verified year. Invalid scope or missing setup gives guidance while supported filters and paging show the right rows. | Covered |
| AC-03 | P5/P7, T5/T7 | A later-page role can be selected and acted on in both surfaces. Existing workbook tests exercise template-driven workflows. The QR navigation probe never exercises candidate selection. | Gap Q-01 |
| AC-04 | P2, T2 | Fresh details replace stale row values. A missing or inaccessible record prevents saving. | Covered |
| AC-05 | P2, T2 | The off-page current year appears, absence differs from failure, and details and Dashboard display the exact authorized total. | Covered |
| AC-06 | P2, T2 | Confirming one or multiple targets changes the intended rows through the corresponding route. Conflicts preserve affected rows and a scope change blocks dispatch. | Covered |
| AC-07 | P4, T4 | Both parent entry points page their own active records and keep accessible enrollment rows visible under partial grants. | Covered |
| AC-08 | P4, T4 | An eligible enrollment appears in both authorized views, a repeated enrollment leaves one row, and a different same-year classroom requires transfer. | Covered |
| AC-09 | P4, T4 | Transfer replaces the active enrollment, a stale source refreshes the views, and withdrawal removes the selected active row. History remains service-owned. | Covered |
| AC-10 | P5, T5 | Vietnam month and filters yield the expected rows, including QR-origin records. Opening a row returns its exact detail. | Covered |
| AC-11 | P5, T5 | Backfill uses the lesson month and seconds. Invalid or duplicate input leaves the existing rows intact. The proposal needs the distinct-second success case. | Gap Q-02 |
| AC-12 | P5, T5 | Correction changes only the chosen record's time. Removal affects only that record and a stale write gives failed-write feedback. | Covered |
| AC-13 | P6, T6 | An eligible later occurrence saves on the same date after an earlier occurrence has started, updates the QR window and preserves siblings. | Covered |
| AC-14 | P6, T6 | Conflict and cancellation preserve saved hours. Recurrence changes warn. Coverage omits the proposed-hours cutoff as an independent boundary and the allowed non-recurrence edit that preserves an override. | Gap Q-03 |
| AC-15 | P7, T7 | Mismatch suppression, secure dispatch and clearing are proposed. The form-to-session behavior, redirect handling and credential exposure checks need concrete evidence under the locked command. | Gap Q-04 |
| AC-16 | P7, T7 | Confirmation binds to the selected account, custom role or membership. Refreshed lists and effective access show the intended revocation and a retained grant from another role. | Covered |
| AC-17 | P7, T7 | Self-actions warn and change the initiating session. Protected and last-Administrator conflicts preserve access. Late replies leave a replacement session usable. | Covered for self-action and permission behavior. Reset success also depends on Q-04. |
| AC-18 | P4/P5/P7, T4/T5/T7 | Denied labels preserve authorized rows, skip reference reads and clear stale scoped state. The authorized action should stay disabled after an unconfirmed write until state is revalidated. | Gap Q-05 |
| TC-01 | P1/P3/P7, T1/T3/T7 | Requests follow navigation, Load more and supported filters. Later results, exact-ID labels and verified selections remain usable under paging and search. | Covered |
| TC-02 | P3, T3 | Default, alternate and classroom-derived years load only after verification. Invalid deep links cannot load unauthorized assignments. | Covered |
| TC-03 | P2, T2 | Detail and edit use fresh authorized values. Counts come from the scoped total. A change in year blocks dispatch from a stale classroom editor. | Covered |
| TC-04 | P2, T2 | Individual and bulk paths retain their distinct outcomes. The selected target, conflict feedback and unchanged affected rows accompany request assertions. | Covered |
| TC-05 | P4, T4 | Scoped enrollment reads and exact IDs produce an observable replacement or withdrawal. Stale transfer and denied references leave the views in a usable authorized state. | Covered |
| TC-06 | P5, T5 | Fixed-clock month and date assertions, exact record identity and safe writes are proposed. A two-timestamp case is needed to prove seconds survive through the user flow. | Gap Q-02 |
| TC-07 | P6, T6 | Time and QR changes, midnight clamping and sibling preservation are observable. The proposed-window boundary and override-preserving edit lack explicit behavior tests. | Gap Q-03 |
| TC-08 | P7, T7 | Requests bind to stable targets and server conflicts preserve access. Credential lifecycle and transport guarantees need a secure fixture and outcome assertions. | Gap Q-04 |
| TC-09 | P7, T7 | The initiating session ends or refreshes after the write, a late result cannot restore lost access, and a replacement login remains usable. | Covered for session sequencing. Reset fixture tracked in Q-04. |
| TC-10 | P1–P5/P7, T1–T5/T7 | Verify role editor grants, denied labels and expired results through routed outcomes. The technical spec names a post-dispatch network failure, but no work unit supplies evidence of recovery before another attempt. | Gap Q-05 |

## Blocking issues

1. **Q-01 · AC-03 · Return to Stage 4 (Tasks).** P5 specifies an existing QR route and permission probe. T5 covers manual register behavior. The proposed cases do not select an eligible QR candidate and confirm the selected candidate is used by the existing check-in interaction. The checked-in Playwright suites contain workbook workflow coverage, including the classroom download and the child import/export, but I found no routed QR candidate interaction in the proposed acceptance suite. Assign one candidate-selection regression in an authorized browser suite. This can share fixture setup with the QR navigation case.
2. **Q-02 · AC-11 / TC-06 · Return to Stage 4 (Tasks).** P5 and T5 verify seconds in a backfill payload and a same-second rejection. That combination can pass if the register merges records by minute or if a second eligible check-in never reaches the API. Require two successful check-ins for the same catechist and lesson within one minute but at different seconds. Assert two independently openable rows, then show that an exact duplicate leaves both intact.
3. **Q-03 · AC-14 / TC-07 · Return to Stage 4 (Tasks).** TC-07 requires the old and proposed QR openings to remain in the future and preserves overrides for permitted name, note and allowance changes. P6 and T6 propose a cutoff equality case and the recurrence replacement warning. They leave open whether a save is blocked when only the proposed earlier opening has reached the clock, and whether a permitted non-recurrence save preserves the persisted override without a replacement warning. Require those two observable cases. The backend writer checks the windows separately and regenerates based on the normalized recurrence.
4. **Q-04 · AC-15 / TC-08 · Return to Stage 4 (Tasks).** The default Playwright runner launches the application on HTTP. P7 and T7 mention HTTPS, form clearing and secure fixtures, but leave the successful form path and its verification boundary unspecified. A service-body assertion cannot establish that a user can confirm, that both controls clear, or that the secret stays out of observable client state. Identify the secure UI fixture under the proposed command and pair the successful synthetic reset and failure branches with outcomes for redacted feedback, URL/browser storage, redirect refusal and no replay. State how target-session invalidation will be verified on the isolated backend. The backend AccessLifecycleTests already identifies the bearer/renewal behaviors to confirm.
5. **Q-05 · AC-18 / TC-10 · Return to Stage 4 (Tasks).** TC-10 requires revalidation after a network failure after dispatch. T4 covers a stale transfer conflict, T5 covers duplicate or stale attendance writes, and T7 covers stale access replies and known conflicts. Those cases do not exercise a write whose server outcome is unknown to the browser. Assign a stateful fixture in which the server applies a selected write and its response is lost. Assert contextual feedback, disabled repeat action during revalidation and the reconciled visible state before another write can proceed.

These issues concern proposed evidence. The existing technical contract states the corresponding behaviors. Preserve the approved specs and use the revised Tasks evidence to refresh the frozen handoff before rerunning Checklist.

## Verified frozen inputs

- docs/features/frontend-operations-followup/checklist-handoff.md — 5341BD1D40FF64317EB503A52065039F0B5B1C8E8C757E22F665A67EB184352D


| Frozen artifact or dependency | SHA-256 |
|---|---|
| `docs/features/frontend-operations-followup/spec.business.en.md` | `C151317D94AE3AE7988D93B9FBF6FD0152F082F24C9A3D876813AE3B8750C987` |
| `docs/features/frontend-operations-followup/spec.technical.en.md` | `4DB7C07BF055F43D893F5739F154F4B9B38778D378E3142895F7D7A8D86A396F` |
| `docs/features/frontend-operations-followup/plan.en.md` | `AB33E99355C23B540C03508E50016296E1AD64692410A232D42922DEFFBD3753` |
| `docs/features/frontend-operations-followup/approval-business.json` | `03FE316D81A8C480AF5D645AB71BBAE1B3090010F4368D73B9971C4BF9CC22C4` |
| `docs/features/frontend-operations-followup/approval-plan.json` | `E7B7C66A92F790CBC97C40002775263C07B14C475B02B436872FE758A4793FCB` |
| `docs/features/frontend-operations-followup/analysis.md` | `0889E5BCDCDBD23C813AB4918A07C879635E5D8250544D9E69EA4BFEEBFC851A` |
| `docs/features/frontend-operations-followup/tasks.md` | `7D3869BD18CD3A19CDF197685BDD402CC330E358BEB0B914FC76B10F4E319729` |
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

