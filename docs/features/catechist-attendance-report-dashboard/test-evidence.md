# Attendance Reporting and Dashboard Test candidate

The current candidate is a pre-implementation baseline for Hard stage 6. It covers the approved Report-first delivery and the Dashboard integration on Overview. Business and Plan approvals passed `CheckApprovals`. The approved Checklist and the independent Test review govern this candidate.

## Command and source

Run from the repository root with .NET 10, SQL Server LocalDB, Node 22.22.2, and pnpm 10.32.1.

```powershell
node scripts/verify-attendance-reporting.mjs
```

Git revision: `b29b114c851800834640830bceb2ae64b40c2f16`. The working set includes the approved feature tests and six legacy assertion edits. It also includes local source changes outside this feature. The exact run records 278 source and test path entries in `stage6-inputs-before.txt` and `stage6-inputs-after.txt` under `.artifacts/attendance-reporting-test-evidence/`. Both snapshots have SHA-256 `BA70FEC66A123D34D1CB396C8742CD482125C08519F8690A8BCA556D28388F78`. The run log `stage6-combined.log` has SHA-256 `C73161A88FB7A0BEA9F625C1A5F9D092F6FE8EA0CB62CA1C798BEFD9423F5804`. The shared HTTPS fixture retains SHA-256 `D13387015206D0157F6A0298B026BC51B1FEECFB4465C0C4D2F195507BCCDADC`.

## Results

The combined command exited 1. The results below distinguish the expected failures at this stage from failures reproduced in the working checkout before the feature.

| Step | Result | Evidence |
| --- | --- | --- |
| Reporting API | 2 passes, 29 expected failures, exit 1 | The failures trace to 16 roster payload binding rejections, 7 unavailable grants, 4 absent routes and 2 migration-history assertions. |
| Web typecheck, lint and production build | All exit 0 | The TypeScript tests compile and the current app builds. |
| Reporting Playwright | 5 expected failures, exit 1 | The current schedule editor lacks roster controls, three roster fixtures receive HTTP 400, and the Dashboard grant is unavailable. |
| QR and adjacent regression | Main API suite: 844 passes, 21 failures, exit 1 | Sixteen failures exercise the upcoming migration history or grant declarations. Five reproduced the previously recorded Excel import failures. The QR verifier halted after the main API suite. Standalone runs recorded 61 passes in Lesson Scheduling, Pagination and Bulk Delete, plus the previously documented failures in the broader Web and QR suites. |
| Generated client check | Exit 0 | Verified 118 generated files. |

See [API criterion evidence](api-test-evidence.en.md), [Web criterion evidence](web-test-evidence.en.md), and [existing regression evidence](pre-feature-regression.en.md) for the individual commands, coverage and before-state results. The active Test candidate uses the latest reporting-owned held-response checks. The protected data assertions in those flows remain blocked by earlier feature setup until implementation.

The [legacy lock impact inventory](legacy-test-lock-impact.json) records 11 directly affected historical locks and the indirect account-link dependency. Independent QA verified the saved hashes and reported pre-existing drift in the direct locks. `CheckTestLock` still exits 1 for all 11 direct records and 0 for `assign-catechist-to-account`; all 12 saved lock files match their recorded hashes. The account-link tests independently confirmed that their command consumes the shared startup migration expectation. Their historical lock does not fingerprint that file. Existing lock records require separately recorded QA dispositions. No replacements are recorded for them. The exact checks and saved hashes are in `stage6-legacy-lock-integrity.json` under the local evidence directory.

## QA decision

Pending exact candidate review and test-lock approval.
