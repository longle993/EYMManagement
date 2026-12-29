Status: PASS

# Independent Checklist report · catechist QR attendance

- Hard Stage 5, Codex profile, `qa-test-engineer`, GPT-6.2 Sol Medium.
- Reviewer [QR attendance · Hard Checklist 3](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:2224d2e5bddcc0622196e7f9992d3450fde795bf13fedb08d88bbac3748d869b). The runtime identifies this as a separate project chat from the coordinator and Analyze/Tasks author (`56140dce-67ad-4375-90d1-6eef2434a87c`) and from the two archived QA chats.
- Checkout `D:/LongLe/Code/EYMManagement`, HEAD `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`. The tracked tree matches HEAD. The pre-existing Web TypeScript build-info file is outside the candidate scope. All 28 hashes in the [frozen handoff](handoff-checklist.md) matched.
- `CheckMode` returned Hard, Checklist, non-legacy. `CheckApprovals` exited 0 using PowerShell 7.7.1. The records bind the exact English business spec to the user approval, and the English technical spec and plan to the independent Tech Lead approval and the separately requested user decision for the same digest.
- All 11 existing `CheckTestLock` checks exited 0, including `retire-legacy-access-login`. The signed-in account link and live OR grant reader required by Plan are present at this revision.

## Findings from prior rounds

- **C5-01 resolved.** The [Tasks scope](tasks.md#authorized-source-test-and-configuration-paths) and [before-state](before-state.json) enumerate the same 107 unique paths. I checked all 50 existing files' SHA-256 values, confirmed all 57 planned additions are absent, and verified existence against the baseline Git tree. I recomputed lock overlap from the 11 saved file and directory scopes and exclusions, including planned additions. The manifest matches 16 overlapping paths across 10 owners.
- **C5-02 resolved.** The [summary scenario](tasks.md#checklist-corrections) fixes the expected total at 12 and requires the exact ten names and latest times. The repeated attendee and neighboring occurrence expose incorrect grouping or scope. The equal latest times at the cutoff and repeated read check the deterministic ID order. The authorized empty response and grant denial exercise separate outcomes.
- **C5-03 resolved.** The default acceptance command still reaches the affected [component test](../../../src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx#L11) and [Playwright test](../../../src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts#L4). The first currently injects the demo service and the second checks for shared demo mutations in the Dashboard calendar. The [controller](../../../src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts#L21) and [Dashboard](../../../src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx#L128) confirm the shared dependency in the baseline. The [revised Tasks](tasks.md#live-schedule-regression-coverage) preserve cutoff, conflict, cancellation and slot reuse, detail, keyboard and viewport coverage. The component test observes visible results from deterministic API-shaped responses. The default browser test checks a saved schedule after reload, persisted cancellation status, and the independent Dashboard demo projection. The dedicated authenticated browser suite verifies persistence through the actual API and SQL Server.
- **C5-03 lock scope verified.** The two existing tests match their before-state hashes. The new `src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts` is recorded as absent. All three paths fall under the [web-login-and-access lock](../web-login-and-access/test-lock.json) through its Web tests directory scope. The dedicated fixture leaves the shared browser fixture outside the edit list. The affected lock inputs require owning QA review at Test.

## Feasibility and trust boundaries

- The [Access parent group](../../../src/EYMManagement.Api/Access/AccessEndpoints.cs#L21) and the [Catalog metadata validator](../../../src/EYMManagement.Api/Security/AccessAuthorization.cs#L96) support the split between the roster OR policy, signed-in self access and exact Catalog action grants. The [live grant reader](../../../src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs#L19) and [account link mapping](../../../src/EYMManagement.Infrastructure/Access/AccessModel.cs#L94) are present. The planned grant matrix checks raw API access and Web admission, and self-link ownership is tested with separate accounts.
- Scoped Graphify queries located the Dashboard, schedule writer and grant reader. I verified consequential paths directly, including the current attendance store, which the graph query did not surface. The [schedule gate](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L21), [parent lock](../../../src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs#L178) and [month provisioning](../../../src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceMonthStorage.cs#L43) support the planned ordering. Separate SQL connections and barriers are specified to verify both scan/reissue commit orders, grant and clock changes during waits, paired row rollback, and manual attendance interactions.
- [API startup](../../../src/EYMManagement.Api/Program.cs#L37) and [route-template logging](../../../src/EYMManagement.Api/Program.cs#L189) provide the relevant baseline integration points. Planned evidence includes persisted state and safe responses when rendering is unavailable, the same rendered code after protected key recovery, and exact workbook import rows across application versions.
- The [authenticated Web session boundary](../../../src/EYMManagement.Web/src/features/access/accessSession.ts#L2245) supports authenticated requests and stale-session cancellation. The dedicated Chromium plan observes backend-confirmed results, camera lifetime and receipt handling under session changes and uncertain transport outcomes.

No blocking findings. The coordinator can advance this candidate to Stage 6 (Test). Executable QR behavior, expected baseline failures and approval of new or affected test locks belong to that stage. This review reran the workflow verifiers and inspected source and test intent. It did not execute the planned feature suites.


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
| AC-08 | Business § Schedule registration and lesson selection | WP3/4/5 · T03/04/05 | Save recurrence, reload, edit or cancel when allowed, and observe the resulting persisted lessons in QR Attendance. Keep schedule workspace regressions in both default Web suites. | Covered |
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
| AC-22 | Business § Schedule registration and lesson selection | WP3/5 · T03/05 | Exercise live filtering, ordering, paging and details. Observe retry from failure, saved data after reload, persisted cancellation and independent Dashboard demo data. | Covered |
| AC-23 | Business § Proposals, item 2 | WP1/4/5 · T01/04/05 | Open a competing window while scanning, then revoke grant or close the selected window. Observe pinned selection and camera cleanup. | Covered |
| TC-01 | Technical § Authorization and HTTP | WP1/5/6 · T01/05/06 | Assert route decisions and persisted grant pairs. Check the role editor can assign new grants and bootstrap preserves existing authority. | Covered |
| TC-02 | Technical § Persistence and execution | WP1/2/6 · T01/02/06 | Repeated issue, failure and concurrent replacement preserve one usable code. Delete the parent and confirm the code is unusable. | Covered |
| TC-03 | Technical § Authorization and HTTP | WP2/5/6 · T02/05/06 | Decode ordered PDF and PNG artifacts, verify Vietnamese text and skip outcomes, reject over-capacity export and observe zero writes. | Covered |
| TC-04 | Technical § Application boundaries and persistence | WP2/5 · T02/05 | Exercise both self routes after reassignment, reissue and unlink, using live links and separate signed-in accounts. | Covered |
| TC-05 | Technical § Lesson rules and live schedule registration | WP3/5/6 · T03/05/06 | Verify legacy API requests, deterministic filtered results and exact decimal bigint and time(7) round-trip after a metadata edit. Cover saved registration through the API-shaped regression fixture and the authenticated SQL-backed suite. | Covered |
| TC-06 | Technical § Lesson rules and live schedule registration | WP4/5 · T04/05 | Compare list, summary and scan across the same fixed and advanced Vietnam clock cases and after storage waits. | Covered |
| TC-07 | Technical § Persistence and execution | WP4/6 · T04/06 | Observe reference and monthly rows, audit values, rollback, grant and clock checks after waits, and manual/delete interactions via real SQL. | Covered |
| TC-08 | Technical § Persistence and execution | WP4/5 · T04/05 | Check exact scoped total and latest times, cutoff tie broken by catechist ID, stable return order, empty state, access denial and absence of IDs or codes in the response. | Covered |
| TC-09 | Technical § Web and operational boundaries | WP5 · T05 | Use a real authenticated browser flow to verify confirmed feedback, continuous-frame handling, deliberate retry, stale-response suppression and media cleanup. | Covered |
| TC-10 | Technical § Web and operational boundaries and QR key isolation | WP1/2/4/5/6 · T01/02/04/05/06 | Observe sanitized responses and logs, no-store behavior, unavailable rendering without code mutation, digest-based scans during key loss, restart, rotation, restore and cross-version imports. | Covered |

## Verified frozen inputs

| Project-relative path | SHA-256 |
| --- | --- |
| docs/features/catechist-qr-attendance/spec.business.en.md | 2185D6E00FAD7FAF8F912D6226FFA37A039BCDFCCFF54D7C7AFA58318DFDEECB |
| docs/features/catechist-qr-attendance/spec.technical.en.md | BC4AF0FABC098CCD23142F70BC4052F078317FD1CEFFB5B24437EB67C1974C1E |
| docs/features/catechist-qr-attendance/plan.en.md | C5DFAD29F2ED7BF2F9874D8DE9D14FC310620616E43A0BC73D7B55A067C13496 |
| docs/features/catechist-qr-attendance/approval-business.json | 718D5D22B96E0D0349A64BBE778D64619FB592F0E565E9C43309EE1564B0C378 |
| docs/features/catechist-qr-attendance/approval-plan.json | 24B6F3457D974E54BC3E4F4A9F36DA26652F027352A6AD7290C14EBF9A73F242 |
| docs/features/catechist-qr-attendance/workflow.json | 698A89A246180A0FB968837EBD779F2BEAE47251DB51909C1A420DB71B026A67 |
| docs/features/catechist-qr-attendance/analysis.md | 2FC9C19A080EC8C98C3BFBC5A7D26D44573E0F6D41963B6DE984BF3FBBBE750D |
| docs/features/catechist-qr-attendance/tasks.md | 02DD6951293AB7F264187F7920F0375974EC610E4880883F642F967266F6A2D2 |
| docs/features/catechist-qr-attendance/before-state.json | 50EB29240557A3ABBCF5B1C60A3FC2F72064BD99DC66FF1EE731AB51FB1AE1B3 |
| docs/features/catechist-qr-attendance/checklist-round-1.md | 1EE63D22E7E8FD672E08A9F94D5D621E4B43E3D3A26370D9C8E1F73B4699AC69 |
| docs/features/catechist-qr-attendance/handoff-checklist-round-1.md | 8378E4E859CCEFE3EC63FCACE020463EEBD8A396BACAA39A144D07340B03E6DA |
| docs/features/catechist-qr-attendance/checklist-round-2.md | 65B9F14CC0C22B12DD0A8AE97EA6AA4B7C66918B1C01A8648B192F2159A03D8A |
| docs/features/catechist-qr-attendance/handoff-checklist-round-2.md | 6565A7DBC17467FB0C8580B8843196FFF7A55C7823117DAC964929E1237D5F88 |
| workflow.project.json | CC0926FE260DEC6CEBF52BEDB80754F30B0ECBDB34E0E19D5F9E6F1F25D961A7 |
| workflow/WORKFLOW.en.md | 47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E |
| workflow/modes/HARD.en.md | 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319 |
| workflow/templates/handoff-checklist.md | AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6 |
| workflow/SKILLS.md | C14F59C3DFD644E64B3762D691AB56F7177498BF3E7AC1F2A1AEF2F89A0F40FF |
| .codex/agents/qa-test-engineer.toml | BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689 |
| docs/context/technical/README.md | 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7 |
| docs/context/technical/frontend.en.md | 690339EE7DCE9D3E7AF1334EC60BFF8E479DF3BB293E9EC4F81001C9EABEAA16 |
| src/EYMManagement.Web/AGENTS.md | F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A |
| .agents/skills/frontend-architecture/SKILL.md | E824F89008221C7FB3E7A19CEEB1CB18724C9C3B4A11C24DCE2EB2F2C9A0D937 |
| .agents/skills/frontend-feature/SKILL.md | D2B200D7DE22EDCE8120A323D2D0CCE0D699DB30F784E266D045C46E9210BAB0 |
| .agents/skills/frontend-api/SKILL.md | BE644BE1E14F210FC91A1876AFBC88525A444ECB9A591DD17E7EFF4E9E856530 |
| .artifacts/pstack-codex/plugins/pstack/skills/blast-radius/SKILL.md | 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-sequence-verifiable-units/SKILL.md | 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
