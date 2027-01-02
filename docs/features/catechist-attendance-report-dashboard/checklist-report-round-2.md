Status: FAIL

# Independent QA Checklist recheck for catechist attendance Report and Dashboard

Hard stage 5, Codex profile, `qa-test-engineer` role, GPT-6.2 Sol Medium. Reviewed `main` at `b29b114c851800834640830bceb2ae64b40c2f16` with the pre-existing working-tree edits.

- Review context is [Independent Checklist recheck — Catechist Attendance Report and Dashboard](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:c0652701f9bf19acbe2eef7daf048b3fb5a44e06a9a0078063736978a5de8368). T3 reported this as the current top-level project chat. It is separate from the initial QA chat and coordinator, and did not author or fix the inputs.
- The author context is the coordinator `/root` in [Báo cáo điểm danh GLV](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/46223a21-15c4-461f-bb8b-403925e3b512). The saved Plan approval names `/root/tech_lead_plan_review`. The coordinator verifies the original approval messages and records the actual recheck context in workflow state. The present `workflow.json` still points to the first review.
- Ran `pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckApprovals catechist-attendance-report-dashboard` and the same command with `CheckMode`, using local PowerShell 7.5.4. Both exited 0. The verifier confirmed the current English approval digests and reported Hard, Checklist, non-legacy.
- Independently hashed the revised handoff and all 19 listed inputs. Every fingerprint matched. Applied the pinned project-local Pstack `principle-test-behavior-not-implementation` instruction. No current Graphify graph was found, so the recheck traced affected callers and runner inputs directly in source.

## First-round findings and remaining blockers

| Finding | Recheck result | Evidence and action |
| --- | --- | --- |
| QA-01 | Partial. Return to stage 4. | The exact feature key now selects `node scripts/verify-attendance-reporting.mjs`. Its 25 input entries cover both new suites, the reused QR runner, the four regression API projects and linked `CatalogApiFactory.cs`, the QR/browser suites and shared HTTPS fixture, and the listed quality tools. The configuration diff adds only the two feature overrides. The declared generated API drift step still consumes a shared input outside the lock scope. `src/EYMManagement.Web/scripts/openapi.mjs:17,85` copies `src/EYMManagement.Web/src/services/http.ts` into its generation workspace, and `orval.config.mjs` uses it as the configured Orval mutator. Include this read-only shared generator input in the feature's configured lock scope. Keep the changing OpenAPI snapshot and generated client in the production closure comparison. |
| QA-02 | Partial. Return to stage 4. | The new `json workflow-scope` and manifest contain the same 108 unique paths. All 60 planned additions are absent from both the checkout and retained originals. The 48 existing originals match the manifest, with 47 also matching their working-tree bytes. The exception is the expected `workflow.project.json` override. Its preserved original matches the Git base blob. The current scope still omits the roster form's actual owners. `AttendanceSchedulesWorkspace.tsx:430` mounts `AttendanceScheduleEditorDialog.tsx`, which owns the registration fields and validated submit at lines 85 and 181–189. The Zod schema and live draft are in `attendanceScheduleSchema.ts` and `attendanceScheduleTypes.ts`. TC-02 requires the form to offer and default the roster year and submit the selection, but the frozen paths authorize only the workspace and live transport. Name and baseline the exact editor, schema and model files required by the chosen integration, or document a concrete authorized composition that delivers the same user path. Refresh the manifest and handoff before authoring tests. |
| QA-03 | Original requested assignments verified. | The revised Tasks assigns clean and populated LocalDB migration proof to Unit 1, adds a dedicated migration and workload test file to the frozen scope, assigns full-year Report/export and multi-widget proof to Units 4 and 7, and assigns built-bundle route checks to Units 5 and 7. It specifies a 40-lesson, 200-catechist fixture with at least nine months of check-ins, selective and unfiltered runs, expected counts and workbook totals, and elapsed time and SQL reads. The live HTTPS fixture serves the built bundle and can host direct Report and Overview navigation. |

The remaining stage 4 findings block Test and implementation. Refresh the frozen handoff after correction and repeat Checklist in an eligible fresh chat.

## Criterion coverage and test intent

AC rows come from `spec.business.en.md` and TC rows from `spec.technical.en.md`. Plan and Unit reference the numbered steps in `plan.en.md` and `tasks.md`. Mapped rows describe observable acceptance evidence for the eventual suite. The two task blockers apply to the baseline as a whole.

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
| TC-02 | Plan 1, 3 / Units 1–2, 5 | Validate full inclusive range, caller's year and cohort rights, default year, and legacy payload compatibility. Verify invalid linked-year edits and deletion leave state intact and valid Admin roster edits preserve recurrence. | QA-02 blocks the form path |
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

## Feasibility and lock impact

- The feature runner and suites are correctly recorded as planned additions. At Test, build the Web bundle before launching the dedicated HTTPS browser suite. The fixture rejects a missing `dist/index.html`. Record actual discovery for both feature suites, exact candidate command and inputs, executable results, and expected failures. Keep a successful baseline regression distinguishable from feature tests that intentionally fail. Use concrete HTTP results, persisted state, parsed workbook cells, or rendered values as assertions.
- Unit 1 can prove migration and roster behavior in clean and populated states. Exercise leave writes once Unit 3 has delivered the leave path. Keep the approved Plan's classroom import runtime and lock-cost check with Unit 2 verification. Run the workload on the same SQL Server configuration as the read consistency tests, and preserve literal expected counts for both the full year and filtered cohort. These checks are implementation evidence.
- Preserve the existing locks and the reused fixtures. Fresh read-only `CheckTestLock` runs exited 1 with `Locked test scope or content changed` for `catechist-attendance`, `catechist-classroom-excel`, `current-academic-year`, `catechist-qr-attendance`, `lesson-scheduling`, and `backend-operations-followup`. Any change to a shared locked input must go to its QA owner for replacement approval. The feature's own independently approved lock is required before implementation.
- This review verified the specification, task plan, configuration, and frozen inputs. Test execution and candidate lock approval are stage 6 work.

## Verified SHA-256 fingerprints

| Path | SHA-256 |
| --- | --- |
| docs/features/catechist-attendance-report-dashboard/handoff-checklist.md | 42D7B8041D4B442D8F38CA7F81A6497EAC6C39E55553337A3010E7E44A2AAB95 |
| docs/features/catechist-attendance-report-dashboard/workflow.json | 11492C5E508036CDA78B436D28D78C4EEAED82DB9C0DB87DE546689FB7ED1E4E |
| docs/features/catechist-attendance-report-dashboard/spec.business.en.md | DB2728D0C4EACA90C91C762AB0471DA14CC721CDF3D3EBD0379B12287F5A839B |
| docs/features/catechist-attendance-report-dashboard/spec.technical.en.md | 20C6926B8A413322DFF2DDF4E5A9767B529D9EB829332062AC3D6AABE9601C46 |
| docs/features/catechist-attendance-report-dashboard/plan.en.md | 71560894D3929EF79EB407C015009C220A4B4CBDF4B50381B3B708EED1C16BDE |
| docs/features/catechist-attendance-report-dashboard/approval-business.json | AA460635EF62ADD36B11A9E514453D3A144E4CD499D25D68641502368103CF09 |
| docs/features/catechist-attendance-report-dashboard/approval-plan.json | 1CAA19FEC324E4269330EE00310FD4CA64B475C8C5BC8F755DAA845457E72E67 |
| docs/features/catechist-attendance-report-dashboard/analysis.md | 75DC152CC2446E2ECC7BF5A3FC0BD3158B1B072EC5695E783C6E57D36421070D |
| docs/features/catechist-attendance-report-dashboard/tasks.md | DADE6B4B9B6751CBF253F6109ED70B36613621A5AD2CE6FC031DEFBD5F6312E1 |
| AGENTS.md | 0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269 |
| src/EYMManagement.Web/AGENTS.md | F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A |
| docs/context/technical/README.md | 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7 |
| docs/context/technical/frontend.en.md | 690339EE7DCE9D3E7AF1334EC60BFF8E479DF3BB293E9EC4F81001C9EABEAA16 |
| workflow/modes/HARD.en.md | 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319 |
| workflow/templates/handoff-checklist.md | AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6 |
| .artifacts/pstack-codex/plugins/pstack/skills/blast-radius/SKILL.md | 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-sequence-verifiable-units/SKILL.md | 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
| docs/features/catechist-attendance-report-dashboard/original-manifest.json | A24D9EA7E3B1F9E10BD2DA274865FAB4FAAEF817A5A36439B14F3FE1D9122F4D |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-1.md | 7B3C376B0DB9A6FD3BF755DFB35630286F0F96C9B3355F6775A2CDB4F1079CF6 |
| workflow.project.json | 2DC86291E4C832EF49B50B733779E9E8EF85CE8F88B48B91F508BBF64C3797C5 |
