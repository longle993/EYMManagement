Status: PASS

# Independent Checklist report for catechist QR attendance

Hard Stage 5, Codex profile, `qa-test-engineer`, GPT-6.2 Sol Medium.

- Reviewer [QR attendance · Checklist migration scope](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:eed933419d698adbd46ef37c9f05dfd8cd3691f56d890d034a3ce9504d3e896c). T3 identified this project chat as distinct from the coordinator and Analyze/Tasks author (`56140dce-67ad-4375-90d1-6eef2434a87c`) and the three archived Checklist chats.
- Checkout `D:/LongLe/Code/EYMManagement` at `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`. The sole tracked delta is the previously authorized QR test override in [workflow.project.json](../../../workflow.project.json). It registers `node scripts/verify-catechist-qr-attendance.mjs` and its 16 input scopes. The original configuration bytes from HEAD match the before-state SHA-256. The untracked Web TypeScript build-info file is outside feature scope.
- All 30 frozen input hashes matched. The [handoff](handoff-checklist.md) SHA-256 is `9EE302EB557A53A2C4B44CB54D52CC17B55F256B52ECC701E0023910EC9A75CC`. The approved English specs, plan, approval records and analysis match the archived third-round handoff. Its reviewed report matches the prior PASS referenced by the current workflow record.
- `CheckMode` returned Hard, Checklist, non-legacy. `CheckApprovals` and all 11 existing `CheckTestLock` checks exited 0, including the previously flagged `retire-legacy-access-login` lock. `git diff --check` exited 0.

## Migration-history scope extension

- [Tasks](tasks.md#additive-migration-history-regression) adds one authorized file, [PersistenceTests.cs](../../../tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs#L16), to the previous 107 paths. The HEAD blob is `c35e15ecb9c16964da1b77ec94e0fc6f754db653`. Its working-tree SHA-256 is `84457337C5FCEDEF5944B4FE688B63433532287358836E658A7EBD77C6CC5602`, which matches the [before-state](before-state.json) and all seven covering locks. The proposed change appends `20261229000000_AddCatechistQrCodes` after `20261228000000_AddCatechistAttendance`, retaining the previous 11 migration IDs in order.
- [Startup](../../../src/EYMManagement.Api/Program.cs#L92) invokes [EF migration application](../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs#L11). The existing assertion reads persisted rows from SQL Server's `__EFMigrationsHistory` after startup. The literal sequence catches missing or unexpected migrations independently of EF's model. It is shared by [account-link](../../../tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkPersistenceTests.cs#L68), [startup configuration](../../../tests/EYMManagement.Api.Tests/Acceptance/SqlServerConfigurationTests.cs#L125), [Access](../../../tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs#L32), [attendance](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs#L52) and [catalog persistence](../../../tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs#L180) checks. The approved [rollout](plan.en.md#rollout-and-recovery) and Tasks cover clean startup and upgrade from existing attendance data, including preservation of existing schema and records. Exact history complements the separate schema, grant and data assertions.
- The seven locks covering the added file are [account-catechist-and-year-access](../account-catechist-and-year-access/test-lock.json), [catalog-excel-openapi-followup](../catalog-excel-openapi-followup/test-lock.json), [catechist-attendance](../catechist-attendance/test-lock.json), [catechist-classroom-excel](../catechist-classroom-excel/test-lock.json), [current-academic-year](../current-academic-year/test-lock.json), [excel-import-export](../excel-import-export/test-lock.json) and [jwt-identity](../jwt-identity/test-lock.json). Their recorded scopes and file hashes match the manifest, including locks whose filtered command targets a different test.
- A scoped Graphify query located both persistence test classes. Direct inspection confirmed that [LessonSchedulePersistenceTests.cs](../../../tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs#L70) independently asserts a literal migration suffix after startup. The appended migration affects that suffix as well. This file was already authorized and fingerprinted. Stage 6 must retain the scheduling startup regression, account for the new suffix and include the existing `current-academic-year` and `lesson-scheduling` lock reviews.

## Prior findings and trust boundaries

- **C5-01 remains resolved.** I compared the authorized scope and before-state across 108 unique paths. All 51 originals were verified, with the authorized override checked against Git. All 57 additions were confirmed absent from the baseline and shared checkout. Recomputing overlap from all 11 saved lock scopes and exclusions found 17 scoped paths across 10 owners.
- **C5-02 remains resolved.** AC-19 and TC-08 still require a literal total of 12, the exact ten names and latest times, a duplicate attendee, a neighboring occurrence, a cutoff tie, repeat reads, empty results and denial without the scan grant. [Tasks](tasks.md#checklist-corrections)
- **C5-03 remains resolved.** The two schedule tests and proposed dedicated fixture remain inside the Web lock. Task intent still covers save after reload, persisted cancellation, and the independent Dashboard demo data alongside the authenticated SQL-backed flow. The [registration controller](../../../src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts#L21) and [Dashboard](../../../src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx#L128) confirm the shared demo dependency at baseline. [Tasks](tasks.md#live-schedule-regression-coverage) · [Web lock](../web-login-and-access/test-lock.json)
- The unchanged technical contract keeps the roster OR policy, live account link and grants, exact Catalog action grants, and occurrence-bound attendance. The revised test scope leaves the planned SQL lock ordering, response and log handling, QR key continuity, and browser session coverage applicable. [Technical specification](spec.technical.en.md) · [Prior verified source trace](checklist-round-3.md#feasibility-and-trust-boundaries)

The coordinator can advance to Stage 6 for executable evidence and owning QA review of the exact candidate and affected locks. This Checklist verified workflow checks, baseline state and test intent. Executable feature suites and lock approval remain Stage 6 work.

## Criterion review

The table carries forward applicable coverage from the archived PASS and includes the migration-history verification.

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
| TC-01 | Technical § Authorization and HTTP | WP1/5/6 · T01/05/06 | Assert route decisions and persisted grant pairs. Check role-editor assignment and preserved bootstrap authority. Verify the exact migration history at startup and after upgrade. | Covered |
| TC-02 | Technical § Persistence and execution | WP1/2/6 · T01/02/06 | Repeated issue, failure and concurrent replacement preserve one usable code. Delete the parent and confirm the code is unusable. Rehearse fresh install and upgrade from the attendance migration. | Covered |
| TC-03 | Technical § Authorization and HTTP | WP2/5/6 · T02/05/06 | Decode ordered PDF and PNG artifacts, verify Vietnamese text and skip outcomes, reject over-capacity export and observe zero writes. | Covered |
| TC-04 | Technical § Application boundaries and persistence | WP2/5 · T02/05 | Exercise both self routes after reassignment, reissue and unlink, using live links and separate signed-in accounts. | Covered |
| TC-05 | Technical § Lesson rules and live schedule registration | WP3/5/6 · T03/05/06 | Verify legacy API requests, deterministic filtered results and exact decimal bigint and time(7) round-trip after a metadata edit. Cover saved registration through the API-shaped regression fixture and the authenticated SQL-backed suite. Retain the existing scheduling startup and history coverage. | Covered |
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
| docs/features/catechist-qr-attendance/workflow.json | E3D13EB6382D580E0052747AB319B60C3878FFDC3BA977DD575D567464694EBB |
| docs/features/catechist-qr-attendance/analysis.md | 2FC9C19A080EC8C98C3BFBC5A7D26D44573E0F6D41963B6DE984BF3FBBBE750D |
| docs/features/catechist-qr-attendance/tasks.md | 632CA5D464186A86CA0342C1D3E9281E6491389E6084F161600DFD0A495F58BA |
| docs/features/catechist-qr-attendance/before-state.json | 3830F6F5167BFDC2F699C92064CA301F8EB8C38D65E3D458908BBD8EAE8D079F |
| docs/features/catechist-qr-attendance/checklist-round-1.md | 1EE63D22E7E8FD672E08A9F94D5D621E4B43E3D3A26370D9C8E1F73B4699AC69 |
| docs/features/catechist-qr-attendance/handoff-checklist-round-1.md | 8378E4E859CCEFE3EC63FCACE020463EEBD8A396BACAA39A144D07340B03E6DA |
| docs/features/catechist-qr-attendance/checklist-round-2.md | 65B9F14CC0C22B12DD0A8AE97EA6AA4B7C66918B1C01A8648B192F2159A03D8A |
| docs/features/catechist-qr-attendance/handoff-checklist-round-2.md | 6565A7DBC17467FB0C8580B8843196FFF7A55C7823117DAC964929E1237D5F88 |
| docs/features/catechist-qr-attendance/checklist-round-3.md | FABC82440578FDE87FA1F42BE33A46AB5C75D7F20EBB871C65B4A17292B917C5 |
| docs/features/catechist-qr-attendance/handoff-checklist-round-3.md | 67CB2EA4785FFE02DCDE9913E6C6AD1AD3B16D3A3D615B5532508FE7A91C0530 |
| workflow.project.json | 20EB39715CD79A724AD8F3F37C8F40606F7DFA129C8D341BE4B649A7532FD7C9 |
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
