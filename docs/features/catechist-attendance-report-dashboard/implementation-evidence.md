# Stage 7 integrated verification

The feature implementation passed its acceptance suite. The final locked command failed because five existing workbook regression cases failed again. The feature is pending independent Converge and cannot be marked as passed with this test result.

## QA and implementation provenance

- Independent Dashboard Web [QA round 3](dashboard-web-test-relock-review-round-3.en.md) SHA-256: 739DE91976DB584EAA132EDB3D04DE100EDEE6292D65AAB2B99D3FDDEBDCCA28. All five live browser tests passed with tracing and fixture cleanup verified.
- The coordinator recorded the QA-approved digest in [test-lock.json](test-lock.json). Lock SHA-256: E0C2662EB16888CC784384278BC76871EF976680B90E3F2F8B603ADBB299BE72. CheckApprovals and CheckTestLock passed.
- Prior implementation evidence: [Report Web](report-web-implementation-evidence.en.md), [Dashboard API](dashboard-api-implementation-evidence.en.md), and [Dashboard Web](dashboard-web-implementation-evidence.en.md).

## Initial locked integrated run

Command: node scripts/verify-attendance-reporting.mjs. Exit: 1. Workflow-Snapshot-SHA256: D40F363D4D060E45A9B299EB995CA3BF2A3C1AD29E743E3E840A530AFC70828C.

- Feature API: 31 passed. Feature Playwright: 5 passed. Typecheck, lint and production build passed. OpenAPI checked all 150 generated files.
- Full adjacent API: 856 passed, 9 failed. Five workbook cases match the pre-feature run. Two upload timeout cases and the academic-year revocation timeout passed on focused rerun. The deadlock-victim case still failed in the focused run.
- Adjacent Lesson Scheduling: 19/20 before the correction. Pagination: 18/18. Catalog Bulk Delete: 23/23.
- Adjacent Web: 139/139 unit tests, 114/122 general browser tests, and 0/2 QR browser tests. All eight general browser cases and both QR cases had already failed in the [pre-feature regression](pre-feature-regression.en.md). The general Web regression ran on Node 22.22.2. The initial locked run used Node 24.22.1 and emitted the project engine warning.

Logs under .artifacts/attendance-reporting-converge-20270101-102800. integrated-test.log SHA-256 A3A2EBDE4038FF0289C002349F133EDBDC5628053DE4EAE53723009BE4E40390. adjacent-backend.log SHA-256 C629E174E15A9B8E7C4DF368F2DE61783209BD41D09A74537379DB9C2B2DD669. adjacent-web.log SHA-256 99D5451EF8CD39CFC19A7F72D7686E7AA499582E84ECFB797C3A5E6119897CF8.

## Unrostered lesson creation gate

Unrostered creation had taken the catalog gate before waiting on the schedule gate, so a second unrostered create could not join the same schedule gate queue. The patch restores the dedicated schedule write gate for creation without a roster. Rostered creation and other schedule writes still acquire both gates in catalog-before-schedule order. The patch changed three authorized source files. The test lock remained valid.

Lesson Scheduling passed 20/20 after the patch. Workflow-Snapshot-SHA256: D8E3E8A8C41987619C48A223CE76334F03DA85038807780A3C467B02063F6D67. Log: .artifacts/attendance-reporting-converge-20270101-102800/confirmed-fix/fix-verification.log. SHA-256 E3D36DE1B25ABEF61B18AD01C42F4D45959F0B7AA67D38EC8C88E35965918BB1.

The academic-year deadlock-victim case passed when run against the recorded pre-feature Git archive. This establishes a regression relative to baseline. Evidence: .artifacts/attendance-reporting-converge-20270101-102800/confirmed-fix/pre-feature-deadlock.trx. SHA-256 388F1841798806D4E7516C46737C78D8FC9AC3C89537CF8915957A99B14ECE6B.

The original Report backend context could not resume because its Codex account hit its usage limit. The patch was prepared in a new independent implementation context on the same Codex model and Standard tier, then applied by the coordinator after the protected run completed.

Fixing context: t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ab7a2e908-1bcd-42c0-9f16-cc05cd63ffb0%3Adelegate-task%3Ac64f57ee-436f-40ba-9d30-707173b9699a

## Academic-year update gate

Restored the catalog-only transaction for academic-year updates. The year-range check still runs before saving under the same catalog gate acquired by all operations that can change the linked roster and recurrence predicates. The deadlock case passed on the corrected code and verified storage_busy, rollback and successful retry.

The correcting context ran the single deadlock case before and after, all 73 academic-year tests and all 31 Attendance Reporting API tests. CheckTestLock passed before and after. Commands and TRX are in .artifacts/attendance-reporting-year-gate-fix-20270101-cbfe5f8c/evidence.md. Evidence SHA-256 6DE4D8D449FF47F6988064AFBC9DB29F231C2794ADAE66CFC1E28B6BE1EF430E.

The final protected source capture differs from the preceding 137-path snapshot in UpdateAcademicYear.cs only. Workflow-Snapshot-SHA256: 5D8F559CF67D4A6B73C55E0D81E05F07A57B5A246D7534CF17076425A2ED62BE.

## Final locked integration run

The coordinator ran the locked command on the final 137-path snapshot, using Node 22.22.2 and pnpm 10.32.1.

- Command: node scripts/verify-attendance-reporting.mjs. Exit code: 1.
- Feature API acceptance: 31/31. Feature Playwright: 5/5. Typecheck, lint and production build passed. OpenAPI verified all 150 generated files.
- The adjacent API project reached 860/865. The only five failures match the identifiers and failure modes in the pre-feature record: two Catechist/Classroom template deployment cases, two child preview/confirmation cases, and the child workbook calculation-chain case. The focused academic-year deadlock correction remained green in this full run. The QR wrapper ended at the failing API project. Separately run adjacent and browser results are listed above.
- CheckApprovals and CheckTestLock passed before the run. After the run, CheckTestLock passed and the snapshot digest matched the input.

Run log: .artifacts/attendance-reporting-converge-20270101-102800/final/integrated-test.log. SHA-256 53B262DBE4E01224F9255552546870A18C5F3B6BF970808E80E2C1AECB2912A3.
Workflow-Snapshot-SHA256: 5D8F559CF67D4A6B73C55E0D81E05F07A57B5A246D7534CF17076425A2ED62BE.
