# Implementation evidence for retiring legacy Access login

## Tested revision and scope

The working copy is based on commit `e4b8d417b74778b0c67fbac58f2aec84cd73a613`. The tested content is the 35 authorized paths in [review-after.json](review-after.json). The original fingerprints are in [review-before.json](review-before.json), and protected before and final after copies are in the local feature artifact directory.

CheckApprovals verified the recorded business and technical approvals. Before the final run, `CheckTestLock` passed for the retirement feature and the nine overlapping locks approved against the corrected Kestrel fixtures. The final checks use the QA-approved test fingerprints.

## Criterion verification

| Criterion | Change and verification |
|---|---|
| AC-01, TC-01 | Removed the old route, its OpenAPI transform, its authorization-startup exception and its standalone issuance path. The lifecycle test posts correct fixture credentials with and without renewal configuration, expects HTTP 404 and checks credentials and session rows. |
| AC-02, TC-02 | Removed the former operation from the live and checked-in contracts. Exported from Development and regenerated with Orval. The pre-existing contract drift includes only catechist attendance. A pinned live check verified all 93 generated files. The API smoke step obtained a renewable bearer over HTTPS and used the generated client to read the Children catalog. |
| AC-03, TC-03 | The JWT lookup requires a current epoch and a valid renewable family belonging to the current account. The migration fixture verified the same account can sign in again and reach the protected API. Its historical standalone bearer returns HTTP 401, even with an active stored row and a valid original lifetime. |
| AC-04, TC-04 | Preserved prepared-attempt, fixed-cookie, refresh, permission and targeted logout behavior. Bearer revocation ends only the verified renewable family. The lifecycle tests exercise the targeted bearer and refresh credentials, unrelated sessions, and transactional failure. |
| AC-05, TC-05 | With both renewal settings absent, startup and failure behavior match the current protocol. The test confirms sign-in returns 403 without a bearer or cookie. The API runbook and project C# reference describe the HTTPS origin and epoch prerequisites. |
| AC-06, TC-06 | The authorization change retains the persistence model and migration ledger. The lifecycle migration tests verify the active historical row still exists after rejection and that the prior migration rollback behavior is preserved. |

The CI bash block passed syntax validation. A Windows LocalDB Development instance exercised the CI HTTPS listener, private loopback certificate trust, exact CI sign-in request, live OpenAPI check and generated client smoke using Node 22.22.2 and pnpm 10.32.1. Verification covers the local HTTPS contract on SQL Server LocalDB. Hosted Ubuntu and Docker execution remains unverified.

## Exact final command and regression results

The [locked lifecycle output](test-output.log) records the command, snapshot digest, exit code and test totals. The API suites used isolated SQL Server LocalDB fixtures with `DOTNET_PROCESSOR_COUNT=4`. Frontend commands used Node 22.22.2 and pnpm 10.32.1.

The first regression attempt exposed a fixture mismatch. Independent QA reviewed the [Kestrel correction evidence](test-fixture-replacement-evidence.en.md) before replacing the affected locks. A later parallel test attempt exposed shared MSBuild manifest contention and workbook timeouts under load. The final .NET regression commands were executed serially on the same protected snapshot.

| Checks | Exit | Result |
|---|---|---|
| retire-legacy-access-login | 0 | 30/30 API tests |
| current-academic-year and catechist-attendance | 0 | 803/803 API tests |
| excel-import-export | 0 | 279/279 API tests |
| catechist-classroom-excel | 0 | 44/44 API tests |
| catalog-excel-openapi-followup | 0 | 2/2 API tests |
| jwt-identity | 0 | 176/176 API tests |
| assign-catechist-to-account | 0 | 20/20 API tests |
| lesson-scheduling | 0 | 19/19 API tests |
| web-login-and-access | 0 | 11/11 API tests, 99/99 Vitest tests, 47 Playwright tests |
| pagination | 0 | 18/18 API tests |
| bulk-delete | 0 | 23/23 API tests |
| cutover | 0 | 17/17 API tests |
| session-replacement | 0 | 17/17 API tests |
| typecheck | 0 | Passed |
| web-cutover | 0 | 16/16 Vitest tests |
| web-replacement | 0 | 9/9 Vitest tests |
| live-https-contract | 0 | 93 generated files verified, 1/1 Vitest tests |

Individual commands and output are recorded in the local feature artifact directory under `final-checks`. The two default-command locks share a single invocation of the same full API suite. After the regression commands completed, `CheckTestLock` passed for the ten locks, and `PreviewSnapshot` verified the same source and test fingerprints.

Workflow-Snapshot-SHA256: BE9D9DD2CFA50382CDFE0A6550AAB845F086B25491A4DA8E966B78EBEEE6BE2C
