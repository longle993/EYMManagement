Status: FAIL

# Independent Hard Checklist for catechist QR attendance

Stage 5, Codex profile, qa-test-engineer, GPT-6.2 Sol Medium.

- Fresh reviewer chat [QR attendance · Hard Checklist 2](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:a003534f67b52c4653d26e4978a2e000c756e4b48097d8b9b88bc684075d54da). The initial assignment came from coordinator and Analyze/Tasks author `56140dce-67ad-4375-90d1-6eef2434a87c`. This chat is also distinct from the archived round-one reviewer.
- Shared checkout `D:\LongLe\Code\EYMManagement` at `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`. Git showed no tracked changes from that revision. Pre-existing untracked feature artifacts and the Web build-info file were present.
- `CheckMode` returned Hard, Checklist, non-legacy. `CheckApprovals` exited 0 for the exact English business spec and technical spec and plan pair. The saved records identify the user business decision, independent Tech Lead plan approval and the separately requested user plan approval for the same digest.
- The frozen handoff SHA-256 is `6565A7DBC17467FB0C8580B8843196FFF7A55C7823117DAC964929E1237D5F88`. All 26 listed inputs matched. Of the 23 inputs shared with round one, 22 retained their hashes. Only `tasks.md` changed. The three added inputs are the before-state manifest, archived report and archived handoff. The approved specs, plan, approval records, workflow state, analysis and registry inputs retain the round-one hashes.

## Archived findings

- **C5-01 resolved for the enumerated candidate.** [Tasks](tasks.md#authorized-source-test-and-configuration-paths) and [before-state](before-state.json) contain the same 104 unique paths. All 48 existing hashes match the checkout and all 56 planned additions are absent. Existence agrees with the baseline Git tree. I independently applied all saved file and directory scopes and their exclusions to every listed path, including absent paths. The manifest correctly records 13 overlapping paths across 10 owners. All 11 existing `CheckTestLock` commands exited 0, including `retire-legacy-access-login`. The current overlap inventory is accurate for those 104 paths. C5-03 identifies required regression work outside that list.
- **C5-02 resolved.** [Tasks](tasks.md#checklist-corrections) now requires a literal total of 12 and exactly ten named rows, with a repeat attendee, a neighboring occurrence and equal latest times on either side of the cutoff. Exact names and times plus the repeated read exercise the deterministic ID tie-break. The authorized empty case and denial without scan permission exercise separate outcomes. This catches a total derived from the ten-row projection.

## Blocking finding

### C5-03 · Return to Stage 4 (Tasks)

The planned switch to live schedule registration invalidates assumptions in the required frontend acceptance suite. The [approved technical spec](spec.technical.en.md#web-and-operational-boundaries) keeps the Dashboard on its existing demo service and makes registration live. [Plan](plan.en.md#test-strategy-and-feasibility) and [Tasks](tasks.md#test-owned-paths-and-sequencing) require the frontend acceptance runner, which executes both Vitest and the default Playwright suite ([package scripts](../../../src/EYMManagement.Web/package.json#L19), [Playwright configuration](../../../src/EYMManagement.Web/playwright.config.ts#L6)).

- The [component test](../../../src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx#L11) supplies only a demo schedule service to the workspace and then asserts seeded rows and state transitions. Its later [workspace setup](../../../src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx#L153) also injects the demo service. The new authenticated API service needs deterministic schedule responses for these scenarios.
- The [browser test](../../../src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts#L4) uses the [shared Catalog stub](../../../src/EYMManagement.Web/tests/fixtures/browser.ts#L1052), which has no lesson-schedule handler. The same test [asserts](../../../src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts#L195) that a schedule created through registration appears on the Dashboard calendar. Even with a schedule API fixture, that assertion depends on the shared demo write that the approved design removes.
- The exact Tasks scope and before-state omit these test files. The existing `web-login-and-access` lock contains the [component test](../web-login-and-access/test-lock.json#L115), [browser test](../web-login-and-access/test-lock.json#L203), and [shared fixture](../web-login-and-access/test-lock.json#L247). A clean current lock does not authorize the adaptations needed by T05.

Record the exact test and fixture paths affected by the chosen adaptation, capture their original state and refresh the overlap inventory. Plan to exercise live registration against deterministic API responses and keep the Dashboard demo projection independently covered. Preserve conflict, cutoff, cancellation and viewport checks. Route any change to protected inputs through owning QA at Test. Refresh the handoff and rerun Checklist before advancing.

## Feasibility and trust boundaries

- A scoped Graphify query located the access reader and schedule writer. Source inspection supplied the current OR grant member and attendance path that the graph misses. The [Access route group](../../../src/EYMManagement.Api/Access/AccessEndpoints.cs#L21) separates signed-in routes from the administrator subgroup. The [Catalog group](../../../src/EYMManagement.Api/Catalog/CatalogEndpoints.cs#L30) uses the Catalog policy and the [grant reader](../../../src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs#L19) reads live grants. The proposed route matrix exercises direct API and Web access, and distinguishes staff authority, personal link ownership and the attendee identified by a scan.
- The [SQL unit of work](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L21), [attendance store](../../../src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs#L21), [catechist lock](../../../src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs#L178) and [month resolver](../../../src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceMonthStorage.cs#L19) support the proposed sharing of the schedule gate, parent serialization and paired write. Planned SQL barriers observe committed rows and the results after reissue, grant changes, clock changes, rollback and last-record deletion.
- [API startup](../../../src/EYMManagement.Api/Program.cs#L37) and [HTTP middleware](../../../src/EYMManagement.Api/Program.cs#L106) provide the existing protection, no-store and logging integration points. The plan checks protected rendering through real outputs, failure with preserved state, sanitized logs and responses, separate QR key recovery, and cross-version import confirmation with persisted rows.
- The [registration controller](../../../src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts#L21) and [Dashboard](../../../src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx#L128) currently share the demo schedule service. The [session boundary](../../../src/EYMManagement.Web/src/features/access/accessSession.ts#L2245) provides authenticated calls and cancellation for the proposed Web services. The planned Chromium flow checks observed camera cleanup, receipt and summary state under session changes and ambiguous transport outcomes.
- Checklist reviewed verification intent. Baseline test runs cited in Analysis and Tasks are supplied evidence. The directly rerun commands here were workflow checks. Executable QR tests, baseline red evidence and QA lock approval belong to Stage 6 after a passing Checklist.

## Criterion review

| Criterion | Source | Plan and tasks | Behavior to verify | Result |
| --- | --- | --- | --- | --- |
| AC-01 | Business § Actors and permissions | WP1/5 · T01/05 | Exercise direct API and web navigation with each isolated grant, scan alone, no grant, administrator without QR grants, and anonymous access. | Covered |
| AC-02 | Business § QR management and personal display | WP1/2 · T01/02 | Issue to an unlinked, unassigned catechist and repeat a mixed batch. A previously rendered code stays current. | Covered |
| AC-03 | Business § QR management and personal display | WP2/5 · T02/05 | Decode a real PNG and PDF codes, match the printed names, and compare persisted state before and after export. | Covered |
| AC-04 | Business § QR management and personal display | WP2/4/6 · T02/04/06 | Reject the old copy after replacement, accept the new copy, preserve the current code on known rollback and render it after restart. | Covered |
| AC-05 | Business § QR management and personal display | WP2/5 · T02/05 | Two accounts see their own linked code only. Reissue changes the rendered code. Unlink denies self image access and the current code still scans. | Covered |
| AC-06 | Business § Proposals, item 4 | WP2/5 · T02/05 | Linked unissued access shows the issuance state. An unlinked account has no personal QR action and cannot fetch an image. | Covered |
| AC-07 | Business § QR management and personal display | WP1/2/4 · T01/02/04 | Successful single and bulk deletion invalidate the code without writes on later scans. Existing deletion guards still apply. | Covered |
| AC-08 | Business § Schedule registration and lesson selection | WP3/4/5 · T03/04/05 | Save recurrence, reload, edit or cancel when allowed, and observe the resulting persisted lessons in QR Attendance. | Proposed behavior covered. Regression gap C5-03. |
| AC-09 | Business § Schedule registration and lesson selection | WP4/5 · T04/05 | A March 1 Vietnam clock yields current-first order through March 8, omitting March 9, cancelled and finished lessons. | Covered |
| AC-10 | Business § Schedule registration and lesson selection | WP4 · T04 | Check both inclusive minute boundaries, neighboring rejected minutes, zero allowance and extreme stored allowance values. | Covered |
| AC-11 | Business § Proposals, item 1 | WP4 · T04 | Verify midnight, exact scheduled finish and a stale scan released after closure. Observe refusal and unchanged attendance. | Covered |
| AC-12 | Business § Schedule registration and lesson selection | WP4/5 · T04/05 | Zero, one and overlapping windows produce the expected camera or selection state. Scans and summary use the chosen occurrence. | Covered |
| AC-13 | Business § Scanning and attendance | WP4/5 · T04/05 | Scan a real issued frame. Confirm paired persistence, operator audit and backend time, then one visible receipt and sound, summary refresh and readiness. | Covered |
| AC-14 | Business § Scanning and attendance | WP4 · T04 | Existing manual and QR records prevent duplicate scans. Concurrent scans produce one record. Permitted manual writes still work. | Covered |
| AC-15 | Business § Scanning and attendance | WP4 · T04 | Deleting only some attendance leaves a scan blocked. Deleting the last record allows a fresh scan in the open window. | Covered |
| AC-16 | Business § Proposals, items 2 and 4 | WP1/2/4/5 · T01/02/04/05 | Compare safe unusable-code responses, revoke grant or invalidate the selected occurrence, and verify no identity, replacement destination or write is returned. | Covered |
| AC-17 | Business § Proposals, item 2 | WP5 · T05 | Camera denial and hardware errors permit recovery. Closing, navigating away or late camera acquisition release tracks. Late responses leave another session state intact. | Covered |
| AC-18 | Business § Scanning and attendance | WP4/5 · T04/05 | Drop a committed response and exercise offline scanning. Verify no success cue or queued write and that deliberate retry leaves one record. | Covered |
| AC-19 | Business § Acceptance criteria | WP1/4/5 · T01/04/05 | Seed 12 distinct attendees, repeated manual/QR records, a neighboring occurrence and a tie at the tenth row. Assert total 12, the exact ordered ten names/times, stable reread, empty state and denial without scan grant. | Covered |
| AC-20 | Business § Proposals, item 4 | WP1/2/4 · T01/02/04 | Control both scan/reissue commit orders, competing issue and competing reissue. Verify one current code and that earlier committed attendance survives. | Covered |
| AC-21 | Business § Proposals, item 5 | WP1/2/5 · T01/02/05 | Exercise grant-specific actions, issued/unissued filtering, named skips, all-skipped export and cancellation without changing the current code. | Covered |
| AC-22 | Business § Schedule registration and lesson selection | WP3/5 · T03/05 | Exercise live filters, ordering, multiple pages and cancellation details. Simulate failure, then recover via retry using persisted data. | Proposed behavior covered. Regression gap C5-03. |
| AC-23 | Business § Proposals, item 2 | WP1/4/5 · T01/04/05 | Open a competing window while scanning, then revoke grant or close the selected window. Observe pinned selection and camera cleanup. | Covered |
| TC-01 | Technical § Authorization and HTTP | WP1/5/6 · T01/05/06 | Assert route decisions and persisted grant pairs. Check the role editor can assign new grants and bootstrap preserves existing authority. | Covered |
| TC-02 | Technical § Persistence and execution | WP1/2/6 · T01/02/06 | Repeated issue, failure and concurrent replacement preserve one usable code. Delete the parent and confirm the code is unusable. | Covered |
| TC-03 | Technical § Authorization and HTTP | WP2/5/6 · T02/05/06 | Decode ordered PDF and PNG artifacts, verify Vietnamese text and skip outcomes, reject over-capacity export and observe zero writes. | Covered |
| TC-04 | Technical § Application boundaries and persistence | WP2/5 · T02/05 | Exercise both self routes after reassignment, reissue and unlink, using live links and separate signed-in accounts. | Covered |
| TC-05 | Technical § Lesson rules and live schedule registration | WP3/5/6 · T03/05/06 | Verify legacy API requests, deterministic filtered results and exact decimal bigint and time(7) round-trip after a metadata edit. | Proposed behavior covered. Regression gap C5-03. |
| TC-06 | Technical § Lesson rules and live schedule registration | WP4/5 · T04/05 | Compare list, summary and scan across the same fixed and advanced Vietnam clock cases and after storage waits. | Covered |
| TC-07 | Technical § Persistence and execution | WP4/6 · T04/06 | Observe reference and monthly rows, audit values, rollback, grant and clock checks after waits, and manual/delete interactions via real SQL. | Covered |
| TC-08 | Technical § Persistence and execution | WP4/5 · T04/05 | Check exact scoped total and latest times, cutoff tie broken by catechist ID, stable return order, empty state, access denial and absence of IDs or codes in the response. | Covered |
| TC-09 | Technical § Web and operational boundaries | WP5 · T05 | Use a real authenticated browser flow to verify confirmed feedback, continuous-frame handling, deliberate retry, stale-response suppression and media cleanup. | Covered |
| TC-10 | Technical § Web and operational boundaries and QR key isolation | WP1/2/4/5/6 · T01/02/04/05/06 | Observe sanitized responses and logs, no-store behavior, unavailable rendering without code mutation, digest-based scans during key loss, restart, rotation, restore and cross-version imports. | Covered |

## Verified frozen inputs

| Project-relative path | SHA-256 |
| --- | --- | --- |
| `docs/features/catechist-qr-attendance/spec.business.en.md` | `2185D6E00FAD7FAF8F912D6226FFA37A039BCDFCCFF54D7C7AFA58318DFDEECB` |
| `docs/features/catechist-qr-attendance/spec.technical.en.md` | `BC4AF0FABC098CCD23142F70BC4052F078317FD1CEFFB5B24437EB67C1974C1E` |
| `docs/features/catechist-qr-attendance/plan.en.md` | `C5DFAD29F2ED7BF2F9874D8DE9D14FC310620616E43A0BC73D7B55A067C13496` |
| `docs/features/catechist-qr-attendance/approval-business.json` | `718D5D22B96E0D0349A64BBE778D64619FB592F0E565E9C43309EE1564B0C378` |
| `docs/features/catechist-qr-attendance/approval-plan.json` | `24B6F3457D974E54BC3E4F4A9F36DA26652F027352A6AD7290C14EBF9A73F242` |
| `docs/features/catechist-qr-attendance/workflow.json` | `698A89A246180A0FB968837EBD779F2BEAE47251DB51909C1A420DB71B026A67` |
| `docs/features/catechist-qr-attendance/analysis.md` | `2FC9C19A080EC8C98C3BFBC5A7D26D44573E0F6D41963B6DE984BF3FBBBE750D` |
| `docs/features/catechist-qr-attendance/tasks.md` | `01A95B4FB9F8BF7541F16AEDBA3960B3D9AEB9EF8FCF09C76348B89EC645A30B` |
| `docs/features/catechist-qr-attendance/before-state.json` | `2BB1B7F60582524547AADAB9200F34926570D281794A449717B74D5ACAFBB23C` |
| `docs/features/catechist-qr-attendance/checklist-round-1.md` | `1EE63D22E7E8FD672E08A9F94D5D621E4B43E3D3A26370D9C8E1F73B4699AC69` |
| `docs/features/catechist-qr-attendance/handoff-checklist-round-1.md` | `8378E4E859CCEFE3EC63FCACE020463EEBD8A396BACAA39A144D07340B03E6DA` |
| `workflow.project.json` | `CC0926FE260DEC6CEBF52BEDB80754F30B0ECBDB34E0E19D5F9E6F1F25D961A7` |
| `workflow/WORKFLOW.en.md` | `47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E` |
| `workflow/modes/HARD.en.md` | `1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `workflow/SKILLS.md` | `C14F59C3DFD644E64B3762D691AB56F7177498BF3E7AC1F2A1AEF2F89A0F40FF` |
| `.codex/agents/qa-test-engineer.toml` | `BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689` |
| `docs/context/technical/README.md` | `699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7` |
| `docs/context/technical/frontend.en.md` | `690339EE7DCE9D3E7AF1334EC60BFF8E479DF3BB293E9EC4F81001C9EABEAA16` |
| `src/EYMManagement.Web/AGENTS.md` | `F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A` |
| `.agents/skills/frontend-architecture/SKILL.md` | `E824F89008221C7FB3E7A19CEEB1CB18724C9C3B4A11C24DCE2EB2F2C9A0D937` |
| `.agents/skills/frontend-feature/SKILL.md` | `D2B200D7DE22EDCE8120A323D2D0CCE0D699DB30F784E266D045C46E9210BAB0` |
| `.agents/skills/frontend-api/SKILL.md` | `BE644BE1E14F210FC91A1876AFBC88525A444ECB9A591DD17E7EFF4E9E856530` |
| `.artifacts/pstack-codex/plugins/pstack/skills/blast-radius/SKILL.md` | `8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049` |
| `.artifacts/pstack-codex/plugins/pstack/skills/principle-sequence-verifiable-units/SKILL.md` | `25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743` |
| `.artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md` | `7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4` |
