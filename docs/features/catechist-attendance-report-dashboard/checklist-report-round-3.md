Status: PASS

# Independent QA Checklist for catechist attendance Report and Dashboard

Hard stage 5, Codex profile, QA Test Engineer. Reviewed main at b29b114c851800834640830bceb2ae64b40c2f16 with the pre-existing working-tree edits.

- Review context [Independent Checklist verification — Attendance Report and Dashboard](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:d807776914b0d4c1f4c416e9c4d5ef2605c7ca0f4162aac5c8b2bebd00b47ec3). This is the same independent project chat that began reviewing this frozen handoff. The coordinator authored the inputs in a separate feature chat. The saved Plan approval identifies /root/tech_lead_plan_review.
- CheckApprovals and CheckMode both exited 0. The verifier confirmed the current English approvals and reported Hard, Checklist, non-legacy.
- The handoff and all 20 listed inputs match their SHA-256 fingerprints. Applied the English project-local Pstack principle-test-behavior-not-implementation skill. The recheck covers QA-01 and QA-02 and retains the coverage and QA-03 evidence in the archived reports.

## Findings

| Finding | Result | Evidence |
| --- | --- | --- |
| QA-01 | Closed | The feature selects node scripts/verify-attendance-reporting.mjs and 26 configured test input paths. The OpenAPI drift script copies src/EYMManagement.Web/src/services/http.ts into the generation workspace and the Orval config uses it as the HTTP mutator. The mutator is included in the feature test-lock inputs and excluded from the authorized change scope. Its working copy matches Git. The OpenAPI snapshot and generated client are in the closure scope. |
| QA-02 | Closed | AttendanceSchedulesWorkspace mounts AttendanceScheduleEditorDialog, which owns the validated submission. attendanceScheduleSchema defines its form validation and attendanceScheduleTypes defines the draft used by create and update. All three exact owners are in the frozen scope. Their working files and retained original copies match the manifest. The 111 unique scope paths equal the manifest paths. All 51 existing original copies match their stored hashes, and the 60 planned additions are absent in both locations. Of the 51 existing paths, 50 working files match their originals. The expected workflow.project.json feature override is the sole difference. Its retained original matches the Git base blob. |
| QA-03 | Retained as verified | The frozen tasks assign clean and populated LocalDB migration proof to Unit 1, full-year Report/export and multi-widget workload proof to Units 4 and 7, and built-bundle route checks to Units 5 and 7. The workload specifies 40 lessons, 200 catechists, at least nine months of check-ins, selective and unfiltered runs, expected counts and workbook totals, and elapsed time and SQL reads. |

No blocking findings remain for the frozen Checklist. The coordinator can advance to stage 6.

## Criterion coverage

AC rows come from spec.business.en.md and TC rows from spec.technical.en.md. Plan and Unit refer to plan.en.md and tasks.md.

| Criterion | Plan / Unit | Observable proof for stage 6 | Result |
| --- | --- | --- | --- |
| AC-01 | Plan 2–3 / Units 4–5 | Open Report at the designated year start through local today. Select a division and assert its classroom choices. Apply name and date filters and compare literal rows in each tab. Submit an out-of-year date and verify rejection. | Mapped |
| AC-02 | Plan 2–3 / Units 4–5 | Assert a past designation uses full bounds, a future designation opens empty, and a missing designation offers explicit eligible years only to an authorized viewer. | Mapped |
| AC-03 | Plan 1 / Units 1–2 | Submit a range ending 1 June with its last occurrence on 30 May. Verify rejection and zero new schedule or roster state. Accept 31 May and verify persisted occurrences. Compare unrostered legacy behavior and retrofitting under valid bounds. | Mapped |
| AC-04 | Plan 1 / Units 1–2 | Give one person two memberships. Change catalog assignments and the roster across the opening boundary. Read one expected person with both original labels on the opened occurrence and the revised cohort on the unopened one. | Mapped |
| AC-05 | Plan 2, 4 / Units 4, 7 | On a real 08:00 occurrence, save 08:05 QR first and backfill 08:00:59 manual. Read one on-time fact, then delete the first timestamp and read one late fact of five minutes in Report and Dashboard. Include the 08:01:00 boundary. | Mapped |
| AC-06 | Plan 2 / Unit 4 | Read a mixed fixture on both sides of actual start and end. Assert omission of future and cancelled lessons, live check-ins without provisional absences, absences on a completed zero-scan roster, and actual-only attendance on a legacy lesson. | Mapped |
| AC-07 | Plan 2–3 / Units 3–5 | Add, change and revoke leave, verify required reason and actor/time/history, compare resulting absence and rate, and then check attendance precedence. Read the same record under reason-enabled and reason-denied accounts. | Mapped |
| AC-08 | Plan 2 / Unit 4 | Assert 3 observed attendees, 2 absences and a rate of 2/3 in the off-roster example. Add the seven-person perfect lesson and assert 9/10. Check the displayed dash for zero denominator. | Mapped |
| AC-09 | Plan 2–3 / Units 2, 4–5 | Read each class and the combined view, asserting exact labels, one combined count per person-lesson and inclusion of the unassigned attendee only under the applicable clear cohort filters. | Mapped |
| AC-10 | Plan 2–3 / Units 4–5 | Parse all three sheets from a filtered result larger than a page and compare expected cells and metadata, including literal label text. Exercise empty export and verify its user-visible outcome and lack of downloadable XLSX. | Mapped |
| AC-11 | Plan 1–4 / Units 1, 3–7 | Use paired accounts and direct HTTP with a historical URL and saved layout. Revoke source grants during the same session, retain the eligible year and layout, and assert unauthorized content clears, including while loading. | Mapped |
| AC-12 | Plan 4 / Unit 6 | Exercise role union and duplicate layout links, persist a choice across visits, and verify fallback on disable or revocation. Include a role change with unchanged effective grants and the original Overview when no layout is eligible. | Mapped |
| AC-13 | Plan 4 / Unit 7 | Configure two instances of one widget kind with different filters. Assert their distinct values, rendered order and sizes, weighted chart values, past/upcoming calendar and timeline entries, no future counts, and the authorized Report URL and rows. | Mapped with revised verification |
| TC-01 | Plan 1 / Unit 1 | Compare untouched legacy occurrences with known-empty and populated rosters through report/schedule reads. Check one row per eligible person and historical membership labels. Test migration on both database starting states. | Mapped with revised verification |
| TC-02 | Plan 1, 3 / Units 1–2, 5 | Open the Admin schedule editor and verify the eligible current year defaults. Select another eligible year, submit through the form, and read the selected year and roster on the saved schedule. Exercise inclusive full-range bounds, year and cohort rights, atomic schedule and roster writes, legacy payloads, conflicts on linked-year edits and deletion, and unchanged recurrence after a valid Admin roster adjustment. | Mapped |
| TC-03 | Plan 1 / Unit 2 | Use an overridden start, frozen lesson with no scans, and a clock advanced while a writer waits. Show original memberships remain readable and commit or rollback keeps catalog and future roster state aligned. Check changed allowances cannot reopen a frozen roster and verify the affected bulk/workbook paths. | Mapped |
| TC-04 | Plan 2–3 / Units 3–5 | Race two versions, assert one successful state change and one 409, then remove and restore roster membership with active and revoked leave. Verify history access and revocation after removal, write grants, and the absence of reason or audit leakage in report responses, exports and relevant client state. | Mapped |
| TC-05 | Plan 2–3 / Units 4–5 | Compare default to explicit current ID for current-only access, reject inaccessible IDs and malformed/reversed dates, and verify trimmed name search and historical choices through authorized filters. | Mapped |
| TC-06 | Plan 2 / Unit 4 | Use duplicate timestamps and distinct schedules on the same date, and span two lesson-date storage months. Correct or delete the earliest record. Pair a legitimately unused month with invalid registration or orphaned references and assert the latter produces an explicit storage failure. | Mapped |
| TC-07 | Plan 2 / Unit 4 | Assert distinct people, lessons and person-lessons separately. Compare ongoing expected-without-check-in behavior before and at actual end. Verify unfiltered empty lessons, qualifying filtered lessons, weighted figures, and both off-roster and legacy actual-only facts. | Mapped |
| TC-08 | Plan 2–3 / Units 4–5 | Race a new registration and a check-in correction against staging on a separate connection. Assert internally consistent counts/rows/sheets or a defined failure. Check stable paging, workbook literal cells, no-store, cancellation and temp-file cleanup. | Mapped with revised verification |
| TC-09 | Plan 2–4 / Units 3–5, 7 | Exercise operation, core data, and optional metadata grants independently. Reject forbidden cohort filters or widget grouping at the endpoint. Compare option/column visibility, required export year-heading access and independently authorized drill-down. | Mapped |
| TC-10 | Plan 4 / Unit 6 | Reject non-Administrator writes and invalid role IDs/widget options. Race edits to the arrangement and assert the stale writer conflicts, with one committed default and stable order across subsequent reads. | Mapped |
| TC-11 | Plan 4 / Units 6–7 | Read selection in a new session. Revoke saved layout eligibility and follow each fallback. Separately revoke widget access while layout stays eligible and assert stale report, widget and sensitive register data retire promptly on discovery. | Mapped |
| TC-12 | Plan 4 / Unit 7 | Assert literal weighted day/week/month rates and cohort bars separately from combined deduplication. Assert chronological order for equal-time lessons, exclusion of cancellations, and parity with Report for filtered widgets while an upcoming lesson is visible only on timeline/calendar. | Mapped with revised verification |

## Test and implementation prerequisites

- Stage 6 must capture the exact runnable command and resolved lock inputs, test discovery and results for both new suites, and the expected feature failures alongside the baseline regression results. Build the Web bundle before the HTTPS browser checks. Assert concrete HTTP and UI outcomes, persisted state and parsed workbook cells.
- Obtain independent QA approval of the candidate lock before implementation. The archived round 2 report records existing lock drift for catechist-attendance, catechist-classroom-excel, current-academic-year, catechist-qr-attendance, lesson-scheduling and backend-operations-followup. Refer changes to any shared locked input to the QA owner for replacement approval. Existing lock status was carried forward from that report.
- At implementation, record the planned clean and populated migration runs, classroom-import runtime and lock cost, full-year workload and built-bundle route verification. Compare the final closure against the exact scope and retained originals, including generated outputs. Return to Tasks to capture newly required paths and originals before editing them.
- This gate verified the planned coverage and baseline. Test execution and candidate lock approval belong to stage 6.

## Verified SHA-256 fingerprints

| Path | SHA-256 |
| --- | --- |
| docs/features/catechist-attendance-report-dashboard/handoff-checklist.md | F850B50D7A61D973E3D0F39E3D7AFEF07065F7BFC35048BB977E360FBCAC243C |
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
| docs/features/catechist-attendance-report-dashboard/workflow.json | 748396E56F3755035BB23F54B0264C0589346D056C034E2F03C034AB5E92FCB2 |
| src/EYMManagement.Web/src/services/http.ts | C0D673B09588C70E4E2A3B0A031B95A3F1C9CB2F0BBDA456A465A78376A42B7F |
| src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx | 057B1BA8FF857E4955763B302B47E59F78ABA2DA6FC92D17316E3F39304B1C8E |
| src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts | 09D4843C930BCAA3F953F8F4515470CF0FB4CD82A7F22D52BA7819552462DF2F |
| src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts | BB5B3B6F8DB092AA9A42826B738A0B758C5AD57DA6F39C9E902AC484BAC01452 |
