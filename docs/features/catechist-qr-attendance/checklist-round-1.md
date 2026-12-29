Status: FAIL

# Independent Hard Checklist for catechist QR attendance

- Stage 5, Codex profile, `qa-test-engineer`, GPT-6.2 Sol Medium.
- Review chat [QR attendance · Hard Checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:a084605035a2d44613eea78bc7fac8df49631de7ad9ef2f728554d94e4b095da). Coordinator and Analyze/Tasks author reference from the handoff is `56140dce-67ad-4375-90d1-6eef2434a87c`.
- Checkout `D:\LongLe\Code\EYMManagement` at `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`. The feature workflow artifacts and the unrelated web TypeScript build info were already untracked.
- `Verify-Workflow.ps1 CheckApprovals catechist-qr-attendance` passed with exit 0. Each of the 11 existing `CheckTestLock` invocations passed with exit 0, including `retire-legacy-access-login`. Those results establish the present lock state. See C5-01 for overlap with the proposed changes.

## Blocking findings

### C5-01 · Return to Stage 4 (Tasks)

The candidate lacks the exact authorized path list and original-state evidence required at the end of Tasks. [Hard baseline capture](../../../workflow/modes/HARD.en.md#capture-the-baseline-before-stage-6) requires the scope block and project-relative paths with SHA-256 for existing files and explicit absence for additions before Stage 6. The [approved plan](plan.en.md#existing-checkout-and-test-locks) also assigns this work to Tasks. [Tasks lines 14–25](tasks.md#test-owned-paths-and-sequencing) name directories and file groups and defer exact enumeration to the closure snapshot. The frozen handoff has no scope block or original-state manifest. The Git revision anchors tracked bytes for the baseline but supplies no approved list of paths or recorded absence of additions.

The overlap has immediate consequences at Test. The permission assertion at `tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs:245–248` falls in eight existing locks, including `catalog-excel-openapi-followup` and `retire-legacy-access-login`. The assertions at `AttendancePersistenceTests.cs:333–336`, `CatechistClassroomExcel/PermissionTests.cs:17–18`, and `Children/Import/ChildExcelPermissionTests.cs:17–20,66` also intersect existing API locks. Both Web package manifests intersect `retire-legacy-access-login` and `web-login-and-access`. The schedule test directory intersects `current-academic-year` and `lesson-scheduling`. New tests inside already locked directory scopes can also change their fingerprints through file creation alone. These matches were checked against the saved lock scopes.

Record the exact authorized paths, original hashes and planned absence before Stage 6. Check each planned addition or edit against the existing file and directory scopes and identify which changes require QA review of an owning lock. Refresh the frozen handoff and run the independent Checklist again on that candidate.

### C5-02 · Return to Stage 4 (Tasks)

The verification for the scanner summary can pass even if the returned total is truncated to the number of recent rows. [Technical spec line 68](spec.technical.en.md#persistence-and-execution) requires the full distinct total, the ten most recent attendees and a deterministic ID tie-break. [Plan AC-19](plan.en.md#acceptance-trace) calls for duplicates, multiple lessons, latest times, ordering, an empty summary and access denial. [T04](tasks.md) and [Analysis](analysis.md) leave fixture cardinality and the tie boundary unspecified. Seed more than ten distinct attendees in the selected occurrence, with a repeated attendee, a neighboring occurrence and a tie at the cutoff. Assert the literal full total and exact ordered ten entries, repeat the read, and cover denial without scan permission. This observes the API contract independently of its grouping or paging implementation.

## Criterion review

Covered means the requirement and observable verification intent are adequate for Checklist. It records no executable feature result. C5-01 applies to the overall gate.

| Criterion | Source | Plan and tasks | Behavior to verify | Result |
| --- | --- | --- | --- | --- |
| AC-01 | Business § Actors and permissions | WP1/5 · T01/05 | Exercise direct API and web navigation with each isolated grant, scan alone, no grant, administrator without QR grants, and anonymous access. | Covered |
| AC-02 | Business § QR management and personal display | WP1/2 · T01/02 | Issue to an unlinked, unassigned catechist and repeat a mixed batch. A previously rendered code stays current. | Covered |
| AC-03 | Business § QR management and personal display | WP2/5 · T02/05 | Decode a real PNG and PDF codes, match the printed names, and compare persisted state before and after export. | Covered |
| AC-04 | Business § QR management and personal display | WP2/4/6 · T02/04/06 | Reject the old copy after replacement, accept the new copy, preserve the current code on known rollback and render it after restart. | Covered |
| AC-05 | Business § QR management and personal display | WP2/5 · T02/05 | Two accounts see their own linked code only. Reissue changes the rendered code. Unlink denies self image access and the current code still scans. | Covered |
| AC-06 | Business § Proposals, item 4 | WP2/5 · T02/05 | Linked unissued access shows the issuance state. An unlinked account has no personal QR action and cannot fetch an image. | Covered |
| AC-07 | Business § QR management and personal display | WP1/2/4 · T01/02/04 | Successful single and bulk deletion invalidate the code without writes on later scans. Existing deletion guards still apply. | Covered |
| AC-08 | Business § Schedule registration and lesson selection | WP3/4/5 · T03/04/05 | Save recurrence, reload, edit or cancel when allowed, and observe the resulting persisted lessons in QR Attendance. | Covered |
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
| AC-19 | Business § Proposals, item 3 | WP1/4/5 · T01/04/05 | Verify distinct total, scoped latest times and denial. Force a result where total exceeds returned recent count. | Gap C5-02 |
| AC-20 | Business § Proposals, item 4 | WP1/2/4 · T01/02/04 | Control both scan/reissue commit orders, competing issue and competing reissue. Verify one current code and that earlier committed attendance survives. | Covered |
| AC-21 | Business § Proposals, item 5 | WP1/2/5 · T01/02/05 | Exercise grant-specific actions, issued/unissued filtering, named skips, all-skipped export and cancellation without changing the current code. | Covered |
| AC-22 | Business § Schedule registration and lesson selection | WP3/5 · T03/05 | Exercise live filters, ordering, multiple pages and cancellation details. Simulate failure, then recover via retry using persisted data. | Covered |
| AC-23 | Business § Proposals, item 2 | WP1/4/5 · T01/04/05 | Open a competing window while scanning, then revoke grant or close the selected window. Observe pinned selection and camera cleanup. | Covered |
| TC-01 | Technical § Authorization and HTTP | WP1/5/6 · T01/05/06 | Assert route decisions and persisted grant pairs. Check the role editor can assign new grants and bootstrap preserves existing authority. | Covered |
| TC-02 | Technical § Persistence and execution | WP1/2/6 · T01/02/06 | Repeated issue, failure and concurrent replacement preserve one usable code. Delete the parent and confirm the code is unusable. | Covered |
| TC-03 | Technical § Authorization and HTTP | WP2/5/6 · T02/05/06 | Decode ordered PDF and PNG artifacts, verify Vietnamese text and skip outcomes, reject over-capacity export and observe zero writes. | Covered |
| TC-04 | Technical § Application boundaries and persistence | WP2/5 · T02/05 | Exercise both self routes after reassignment, reissue and unlink, using live links and separate signed-in accounts. | Covered |
| TC-05 | Technical § Lesson rules and live schedule registration | WP3/5/6 · T03/05/06 | Verify legacy API requests, deterministic filtered results and exact decimal bigint and time(7) round-trip after a metadata edit. | Covered |
| TC-06 | Technical § Lesson rules and live schedule registration | WP4/5 · T04/05 | Compare list, summary and scan across the same fixed and advanced Vietnam clock cases and after storage waits. | Covered |
| TC-07 | Technical § Persistence and execution | WP4/6 · T04/06 | Observe reference and monthly rows, audit values, rollback, grant and clock checks after waits, and manual/delete interactions via real SQL. | Covered |
| TC-08 | Technical § Persistence and execution | WP4/5 · T04/05 | Exercise scope, privacy, empty state and ordering with a full count above the ten-row ceiling and deterministic cutoff ties. | Gap C5-02 |
| TC-09 | Technical § Web and operational boundaries | WP5 · T05 | Use a real authenticated browser flow to verify confirmed feedback, continuous-frame handling, deliberate retry, stale-response suppression and media cleanup. | Covered |
| TC-10 | Technical § Web and operational boundaries and QR key isolation | WP1/2/4/5/6 · T01/02/04/05/06 | Observe sanitized responses and logs, no-store behavior, unavailable rendering without code mutation, digest-based scans during key loss, restart, rotation, restore and cross-version imports. | Covered |

## Feasibility and trust-boundary evidence

- The scoped Graphify query located `LessonScheduleWriter` and `AccessPolicyReader`. The graph's coverage of the newer paths was incomplete, so source determined the findings.
- Source confirms live role, membership and grant filtering in `src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs:19–65`, the Access administrator subgroup in `src/EYMManagement.Api/Access/AccessEndpoints.cs:21–28`, and the separate Catalog policy in `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs:30`. Catalog action authority and self-access through the live account link are independently testable. The plan distinguishes the authorized operator and the attendee resolved from the presented code.
- `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs:21–42` and `src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs:21–46,80–107,178–183` confirm the existing schedule gate, shared parent lock and paired attendance write/delete. `AttendanceMonthStorage.cs:19–53,62–78` confirms the separate resolver transaction and per-second uniqueness. The supplied Analysis reports nine passing schedule concurrency tests. The QR transaction behavior remains planned for later executable verification.
- `src/EYMManagement.Api/Program.cs:37–41,106–133,189–215` confirms the existing key provider and response/log plumbing that the QR feature must integrate with. The rollout plan exercises actual restored renderings and saved import rows across versions. The approved scope includes observing response and log confidentiality, session-bound image cleanup and authenticated scanner access.
- `src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts:3,21` confirms the current demo service dependency, while `src/EYMManagement.Web/src/features/access/accessSession.ts:2245–2283` provides a single callback with cancellation and generation checks. Existing HTTPS browser fixtures in `src/EYMManagement.Web/tests-cutover/cutover.spec.ts:282–339` support the planned authenticated entry path.
- The meaningful assertions are user-visible responses, decoded files, permitted and denied actions, and committed state. Route metadata and schema checks support contract verification. Test authoring, executable QR evidence and QA lock approval belong to Stage 6.

## Verified frozen inputs

Handoff SHA-256 `8378E4E859CCEFE3EC63FCACE020463EEBD8A396BACAA39A144D07340B03E6DA`.

| Path | SHA-256 |
| --- | --- |
| `docs/features/catechist-qr-attendance/spec.business.en.md` | `2185D6E00FAD7FAF8F912D6226FFA37A039BCDFCCFF54D7C7AFA58318DFDEECB` |
| `docs/features/catechist-qr-attendance/spec.technical.en.md` | `BC4AF0FABC098CCD23142F70BC4052F078317FD1CEFFB5B24437EB67C1974C1E` |
| `docs/features/catechist-qr-attendance/plan.en.md` | `C5DFAD29F2ED7BF2F9874D8DE9D14FC310620616E43A0BC73D7B55A067C13496` |
| `docs/features/catechist-qr-attendance/approval-business.json` | `718D5D22B96E0D0349A64BBE778D64619FB592F0E565E9C43309EE1564B0C378` |
| `docs/features/catechist-qr-attendance/approval-plan.json` | `24B6F3457D974E54BC3E4F4A9F36DA26652F027352A6AD7290C14EBF9A73F242` |
| `docs/features/catechist-qr-attendance/workflow.json` | `698A89A246180A0FB968837EBD779F2BEAE47251DB51909C1A420DB71B026A67` |
| `docs/features/catechist-qr-attendance/analysis.md` | `2FC9C19A080EC8C98C3BFBC5A7D26D44573E0F6D41963B6DE984BF3FBBBE750D` |
| `docs/features/catechist-qr-attendance/tasks.md` | `47B216694E28005AC41B78781BB6F0392ACBBFC73BEBAACA9A406F7E5DC556F2` |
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
