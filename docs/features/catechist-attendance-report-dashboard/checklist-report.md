Status: PASS

# Independent QA Checklist for catechist attendance Report and Dashboard

Hard stage 5, Codex profile, QA Test Engineer. Reviewed the scope extension on main at b29b114c851800834640830bceb2ae64b40c2f16. Applied the English project-local Pstack principle-test-behavior-not-implementation skill.

- Fresh review context [Independent Checklist recheck — Attendance Reporting regression scope](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:eeaa7a40f40f09493ac503e83ab95590f78f0643c022853e6eb33c0ec20e25f0). The feature coordinator and the archived round 3 reviewer used separate project chats. The approved Plan records /root/tech_lead_plan_review.
- CheckApprovals and CheckMode both exited 0. The verifier confirmed the English approvals and Hard, Checklist, non-legacy mode. The handoff and all 22 listed inputs match their SHA-256 values.
- The archived [round 3 PASS](checklist-report-round-3.md) matched the prior live report byte for byte. The business and technical specs, approved Plan, approval records and analysis match the round 3 fingerprints. QA-01 through QA-03 remain closed under the archived evidence. All 25 criterion mappings are carried forward below.

## Scope extension

The scope block and original manifest agree on 117 unique paths. All 57 retained originals match the manifest and all 60 planned additions have no retained original. The six paths below are the only existing test files in the authorized scope. Each working file matches its retained original and the Git base. The configured command is node scripts/verify-attendance-reporting.mjs. Its 26 configured scopes already capture all six files through the two legacy API test directories. The feature runner invokes the QR regression runner, which runs both test projects without a filter.

| Existing test path | SHA-256 of working file and retained original | Exact permitted assertion change |
| --- | --- | --- |
| tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs | C7EDF5E978ECFCA10343DD4B8E24FE5B4CA033ED7B8F5BED69C458EFCC49A247 | Anchor the exact consecutive nine-migration sequence at its original predecessor instead of the newest history tail. Preserve scheduling schema, restart, old row, exact scheduling vocabulary and legacy grant checks. |
| tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs | DD3A9EA0D6FD80D973EF1ACBA9C7F52B6396EB28DBDC640E272C0AA7A7F7D04E | Change startup function count 11 to 14 and pair count 46 to 53. Full history assertions pick up both IDs from the shared literal list. Preserve the 10 actions, exact 23 default Administrator grants, intermediate history, and existing bootstrap, rollback and restart evidence. |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs | 42D70B431EE0654E1D7F70AD961C7D4142A0FA147982DC07224E7FDC6CD75E3C | Update only the startup function and pair totals to 14 and 53. Full history follows the shared list. Preserve the 10 actions, 23 grants, exact four CATECHIST_ATTENDANCE actions, zero default grants for that function, and existing migration and persistence checks. |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs | 2D51D7D84A7FDA07498F28ADBE3EB8F3142526B8326C9169F59812C0D1B77793 | Change startup pair count 46 to 53. Preserve the 23 grants, four exact workbook pairs and route authorization checks. |
| tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs | B558356C0423EAC614D1009482F5433D6D3DF948ADCA14906F08C50F34292705 | Change startup totals to 14 functions and 53 pairs. Reconciliation deletes eight IMPORT or EXPORT pairs instead of seven and restores 53. Preserve the 10 actions, 23 grants, existing exact workbook pairs, API grant and revoke checks, credentials and inactive-row checks. |
| tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs | 1ECB569BC2B9EF80FE813CC8D47DF16DC0630414F1EE1657925FFAA7E9CC035C | Append 20270101000000_AddAttendanceReporting and 20270101000100_AddDashboardLayouts in that order to the exact shared startup history. Preserve the existing IDs, order and schema checks. |

Startup history consumers in ChildrenAndCatechistsPersistenceTests, SqlServerConfigurationTests and AccountCatechistLinkPersistenceTests already compare the shared list with database history. They require regression execution and no source edits. Explicit migrations to older targets and function-filtered grant assertions remain valid. The six files account for the affected independent assertions and the shared expected history.

The planned tests compare persisted startup history and grant rows against literal expectations after running the application. The feature migration suite must prove the exact applied sequence on fresh and populated LocalDB states and preserve legacy rows. Feature grant evidence must verify the exact assignable additions REPORT:VIEW, REPORT:EXPORT, DASHBOARD:VIEW and CATECHIST_ATTENDANCE_LEAVE with CREATE, UPDATE, DELETE and VIEW. Verify zero implicit grants for all seven and observable allow/deny behavior with explicit grants and caller scope. The totals supplement exact identities and restart behavior.

## Existing lock impact

| Saved lock | Covered scope among the six paths |
| --- | --- |
| backend-operations-followup, catechist-qr-attendance, current-academic-year | All six |
| account-catechist-and-year-access, catalog-excel-openapi-followup, catechist-attendance, catechist-classroom-excel, excel-import-export, jwt-identity | The five EYMManagement.Api.Tests paths |
| lesson-scheduling | LessonSchedulePersistenceTests.cs |
| retire-legacy-access-login | AccessMigrationTests.cs |

CheckTestLock reported existing scope or content drift for all 11 before any edit to the six sources. The six hashes recorded by backend-operations-followup still match, so its current drift is elsewhere in that lock's scope or inputs. For the other ten, the overlapping saved hashes already differ from the retained before-state. Record and disposition the existing drift independently of the new assertion edits.

The assign-catechist-to-account lock passed and fingerprints none of the six. Its filtered command runs AccountCatechistLinkPersistenceTests, which reads the expected migration list from PersistenceTests.cs. Include that command in the dependency evidence and have independent QA decide whether its resolved lock scope should include the shared expectation. A successful hash check alone cannot establish that this dependency was reviewed.

## Stage 6 prerequisites

- Capture the exact affected tests and the shared-history consumers against the retained pre-feature source, with discovery, results and pre-existing failures recorded. Review the candidate diff for the six exact paths and run the affected legacy and feature tests with the proposed expectations. Record known feature failures on pre-implementation code and verify they arise from the approved migration or vocabulary additions. Preserve separate coverage of existing invariants and the final clean and populated migration runs.
- Independently review each directly affected lock, the assign-catechist-to-account command dependency, and the attendance reporting candidate. Record the exact command, resolved inputs, candidate digest, observed results and explicit QA decision for each affected baseline. Review existing drift separately. Any replacement requires a fresh independent QA approval with evidence and reason before recording the lock. Implementation remains gated on verified approvals and the QA-approved feature lock.
- The scope extension can advance to Test. This Checklist verifies scope, fingerprints and intended behavior. Executable evidence and lock approval belong to the Test gate. No blocking Stage 5 findings.

## Criterion coverage

The mappings below are carried forward verbatim from the archived round 3 PASS. The scope extension adds legacy evidence for TC-01, TC-04 and TC-09 and leaves all 25 criteria as approved.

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

## Verified SHA-256 fingerprints

| Path | SHA-256 |
| --- | --- |
| docs/features/catechist-attendance-report-dashboard/handoff-checklist.md | 518E935CF6046EF9C60C5D80F4F448B9BF98D3D7B7FA603C1AF14940AB461A00 |
| docs/features/catechist-attendance-report-dashboard/spec.business.en.md | DB2728D0C4EACA90C91C762AB0471DA14CC721CDF3D3EBD0379B12287F5A839B |
| docs/features/catechist-attendance-report-dashboard/spec.technical.en.md | 20C6926B8A413322DFF2DDF4E5A9767B529D9EB829332062AC3D6AABE9601C46 |
| docs/features/catechist-attendance-report-dashboard/plan.en.md | 71560894D3929EF79EB407C015009C220A4B4CBDF4B50381B3B708EED1C16BDE |
| docs/features/catechist-attendance-report-dashboard/approval-business.json | AA460635EF62ADD36B11A9E514453D3A144E4CD499D25D68641502368103CF09 |
| docs/features/catechist-attendance-report-dashboard/approval-plan.json | 1CAA19FEC324E4269330EE00310FD4CA64B475C8C5BC8F755DAA845457E72E67 |
| docs/features/catechist-attendance-report-dashboard/analysis.md | 75DC152CC2446E2ECC7BF5A3FC0BD3158B1B072EC5695E783C6E57D36421070D |
| docs/features/catechist-attendance-report-dashboard/tasks.md | 638F1B064B453A504C17EE905B0CE940D7333FBB1DA8700ECC62464434A7A459 |
| AGENTS.md | 0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269 |
| src/EYMManagement.Web/AGENTS.md | F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A |
| docs/context/technical/README.md | 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7 |
| docs/context/technical/frontend.en.md | 690339EE7DCE9D3E7AF1334EC60BFF8E479DF3BB293E9EC4F81001C9EABEAA16 |
| workflow/modes/HARD.en.md | 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319 |
| workflow/templates/handoff-checklist.md | AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6 |
| .artifacts/pstack-codex/plugins/pstack/skills/blast-radius/SKILL.md | 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-sequence-verifiable-units/SKILL.md | 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
| docs/features/catechist-attendance-report-dashboard/original-manifest.json | 5694A4B9CC4D01121B143A863772412026A913BB72F44947893BAC952224E80E |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-1.md | 7B3C376B0DB9A6FD3BF755DFB35630286F0F96C9B3355F6775A2CDB4F1079CF6 |
| workflow.project.json | 08D9D97502253CBF5573C7587C7F70F27142C2C89D1DC9CB73BD8EF1C21CCF6D |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-2.md | 9A759FC28FB7AFC61A885373640B151ED51A581AA5932783D7072FBE95E2ECF9 |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-3.md | 8E04215320E1BBCC6DA548E21294A29848008BF8FD87F8DBC87C7111BD4350F3 |
| docs/features/catechist-attendance-report-dashboard/handoff-checklist-round-3.md | F850B50D7A61D973E3D0F39E3D7AFEF07065F7BFC35048BB977E360FBCAC243C |
