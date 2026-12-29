# Standard verification

Status: PASS

## Approved inputs

- Business approval and original Standard Plan approval are recorded in the feature directory.
- The user and independent Tech Lead approved the English Plan scope amendment at digest `D8D187560CA05CA7C1D6E784A1E986F4CF88F91DE36CC212E668A06356D40064`.
- The user and independent Tech Lead approved the attendance browser fixture scope at digest `A09F1B913864D5B3482C05C317AE413342D3EB449F299FE476316BB94031062E`.
- `CheckApprovals` passed and `CheckMode` reported Standard Build. All current application and test changes are within the amended path list.

## Interim evidence

| Check | Result | Scope |
| --- | --- | --- |
| `pnpm typecheck` | PASS | Web application on Node 22.22.2. |
| `pnpm api:check` | PASS | All 94 generated client files match the OpenAPI document. |
| `pnpm test:unit` | PASS | 99 existing tests on the shared checkout. |
| `pnpm test:unit` | PASS | 126 tests on the isolated web snapshot with the Accounts and year-scope unit candidates. The snapshot precedes the latest Accounts fixes. |
| `pnpm exec vitest run tests/unit/access-service.test.ts tests/component/admin-accounts.test.tsx` | PASS | Gemini Neon Medium reported 35 tests on the revised Accounts snapshot. The candidate patch passed `git apply --check` and its SHA-256 is `85F6DA2B5E6084E7E114B3338155EB68CDC0F5F97B14DF0F7C13F1373A7E5FC5`. |
| `pnpm test:unit` | PASS | 138 tests in 33 files on the isolated web candidate containing the revised Accounts source and tests and the browser year-scope test patch. The year-scope source review fixes are still pending. |
| Independent Accounts re-review | PASS | The reviewer verified source fingerprints, guarded completion after revocation and regain, and reconciliation after ordinary refetch. QA candidate inspection approved the revised regression patch for this slice. Context: `thread:delegated-task:command%3Amcp%3A3cf0ab04-a912-49db-bc7c-ffa16429d626%3Adelegate-task%3Adf623aa2-2478-4332-9c35-674f0870ecff`. |
| Full Playwright suite with revised Accounts candidate | FAIL | 49 passed and one attendance-schedule spec failed because its fixture rejected the new Dashboard classroom request. |
| Full Playwright suite with the attendance fixture and initial year-scope fixes | PASS | 50 tests passed on an external isolated snapshot with the approved attendance fixture change. |
| Frontend scope regression candidate on the pre-fix snapshot | FAIL | Seven of eleven passed. Four reproduced the React maximum-update-depth error, rows after a year lookup returns 503, the stale workbook download, and removal of a valid assignment classroom filter before scope markers agree. Candidate SHA-256 is `B28FAC17977D6774125B2CA077DC95834BBBE8598A2774D38BFAFFA255FAE01F`. |
| Independent QA review of frontend scope regressions | REVISE | The two paths and preserved assertions were verified. QA requested browser-observed completion and terminal-state assertions for the retry budget, year lookup failure, export cancellation, and URL/query ordering before approving the candidate. |
| Targeted frontend scope regressions after the follow-up fixes | PASS | Gemini Neon Medium reported 11/11 Playwright cases passing under Node 22.22.2, including the fixed React selection loop and the three boundary regressions. This run used the test candidate that still requires the QA assertion refinements. |
| `pnpm verify` on the isolated follow-up web snapshot | PASS | `web-verify-followup.log` records 138 Vitest tests, 58 Playwright tests, one production smoke test, and 94 generated files verified. This run precedes the QA-requested assertion refinements. |
| Refined academic-year Playwright assertions | PASS (author run) | Antigravity Sonnet reported 11 targeted cases passing on Node 22.22.2, a repeat run with exit code 0, and clean ESLint and TypeScript checks. Apply `web-year-tests.patch` (`9FE146C6E90406F8AE9AFCC455BAB3A6E2E69343A6F33C4BA3D86E287D9FF6ED`) before `web-year-review-regressions-qa.patch` (`98CF9296294B88DF5D51CDD5A3C4AFD230728C09CDDF2ACDDFBF0AF3CEF82902`). The author verified that the stack applies cleanly and matches the tested files. |
| Independent QA review of refined assertions | REVISE | QA verified clean application on `07a3061` and recorded 22/22 Playwright executions, ESLint and TypeScript passing on the isolated current Web snapshot. The 503 case met its acceptance checks. QA requested the full retry sequence, settlement of the specific held workbook request, and assignment request ordering and query assertions against matching scope markers. |
| Browser request lifecycle refinements | PASS (author run) | Antigravity Sonnet delivered `web-year-review-regressions-qa-lifecycle.patch` (`D0D95E8551225BB1DE3DEA25424360590F70F9756CA8CD49775614002EC6F301`) on top of `web-year-tests.patch`. The author reported 22/22 Playwright executions under Node 22.22.2, passing lint and typecheck, and a production probe confirming the complete retry sequence. The coordinator verified the patch digest and applied both patches cleanly to a temporary index at `07a3061`. |
| `pnpm verify` with the lifecycle test candidate | PASS | `web-verify-lifecycle-combined-clean.log` records exit 0 under Node 22.22.2: typecheck, lint, build, 138 Vitest cases, 58 Playwright cases, one production smoke test, and 94 generated client files verified. The isolated snapshot matched all 251 current Web source and OpenAPI files. It used a dedicated Vite port and an exterior Vite cache. The year-scope spec and browser fixture postimages are `81E6347CCFAE20CD40DA45806D3C3D21B340841C7F97C8A14FBE08BD47D3431C` and `B238E3739EF20D79A5FA3C5C66906259E28F4732771571CA1A29D7CAB59C952A`, respectively. Earlier harness attempts encountered PowerShell stderr handling and lint scanning of the generated local Vite cache. |
| Independent QA review of the lifecycle test candidate | PASS | QA verified patch digest `D0D95E8551225BB1DE3DEA25424360590F70F9756CA8CD49775614002EC6F301`, clean reconstruction at `07a3061`, and all three prior findings resolved. Independent runs passed 22 development executions, two production retry probes, TypeScript, and ESLint for the two affected files. Decision context: `thread:delegated-task:command%3Amcp%3Abc6ab897-1e8c-482d-915b-e3bc16409723%3Adelegate-task%3A5e2bfe4d-12f9-4787-8737-ba1701eebb18`. |
| `pnpm test:production` | PASS | The production browser smoke test passed on the same external snapshot. |
| `pnpm lint` and `pnpm build` | PASS | Isolated web snapshot with interim regression candidates. |
| `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm api:check`, `pnpm test:unit` | PASS | Isolated snapshot containing both frontend review fixes, run on Node 22.22.2. All 94 generated files and 138 unit and component tests passed. |
| `dotnet test` with the `YearReadAccess` filter | PASS | Gemini reported 10 tests on the isolated revised API patch. Independent QA verified the revised patch and its eight test postimages. |
| `dotnet test ... --filter FullyQualifiedName~YearReadAccess --verbosity normal` | PASS | Gemini reported 15 tests with the follow-up API candidate. The five added cases cover access-scope failure, SQL lookup timeout, and blocking workbook output and staging. Candidate SHA-256 is `B170E9B7BCEE073A3A751FCD5686D0776C9AAFDAD80564C668D11767562370E6`. |
| `dotnet test ... --artifacts-path .artifacts --filter FullyQualifiedName~YearReadAccess` | PASS | 15 tests with QA's added assertions against leaking seeded IDs and explicit paged assignment results. The isolated patch SHA-256 is `F71AF00791D179FBDFAC144E8948B7F551C6CAC6F6E76862D4CE2E1FCCEA2DFE`. |
| Independent QA inspection of API and Accounts HTTPS candidates | PASS | QA approved the final unavailable-scope test patch and the incremental Accounts HTTPS test. The decision covers test candidates. Formal lock approvals still require the final combined evidence. |
| `dotnet test ... --no-build --artifacts-path .artifacts --filter 'FullyQualifiedName~YearReadAccess\|FullyQualifiedName~AccountCatechistLinks'` | PASS | 30 tests on the isolated combined API candidate with the approved account-link fixture scope. |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | PASS | 813 tests on each of two isolated API snapshots. The later run used the revised year-scope regression patch and the approved account-link fixture. |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` with unavailable-scope cases | PASS | 818 tests on the isolated API snapshot. The follow-up assignment no-leak assertions were verified separately by the 15-test targeted run. |
| `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` | PASS | 18 tests on the same revised API snapshot. |
| `dotnet test tests/EYMManagement.Api.Cutover.Tests/EYMManagement.Api.Cutover.Tests.csproj --artifacts-path .artifacts` | PASS | 17 tests on the same revised API snapshot. |
| Combined .NET test run on `api-final-candidate` | PASS | 818 API tests, 18 Pagination tests, and 17 Cutover tests passed. The three `*.final-candidate.log` files record zero failures and zero skips. |
| `pnpm test:e2e --workers=2` | FAIL | The first run hit a port collision. An isolated retry started, encountered navigation timeouts, and stopped before completing the suite. |
| `pnpm test:e2e --workers=1 --max-failures=2 tests/e2e/year-read-scope.spec.ts` | FAIL | An external temporary snapshot with a separate Vite cache and port ran all three cases. Independent grants and marker recovery passed. The saved-URL test matched the year column's sort button when checking for the absence of a year filter. The browser snapshot showed a static current-year label in the filter area. |
| Targeted Playwright run with corrected web year-scope patch | PASS | Gemini reported 12 browser tests on the isolated candidate after correcting the filter locator and live fixtures. This run precedes the fixes requested by the independent source review. |
| `node scripts/verify-web-session-catalog-cutover.mjs` | PASS | The isolated combined candidate passed all four lanes. The .NET Cutover suite passed 17 tests and the real API HTTPS browser suite passed 21, including restricted classroom workbook export, live Dashboard classroom counts and live Assignments reads. This run predates the frontend review fixes. |
| `node scripts/verify-web-session-catalog-cutover.mjs` with the Accounts persistence test | PASS | All four lanes passed on the combined candidate with the initial year-scope fixes. The real HTTPS browser suite passed 22 tests, including link and unlink persistence and preservation of both records. |
| `node scripts/verify-web-session-catalog-cutover.mjs` on the lifecycle combined snapshot | PASS | `web-real-cutover.lifecycle-combined.log` recorded exit 0 for all four lanes under Node 22.22.2. It verified 17 API Cutover tests, the live Development OpenAPI snapshot and 94 generated files, 16 cutover Vitest cases, and 22 Playwright cases over real HTTPS. The API source and test inputs matched 315 files from `api-final-candidate`. `CheckApprovals` and `CheckMode` passed for Standard Build on the combined snapshot. |
| Focused real API HTTPS Accounts browser test | PASS | Gemini reported link, reload, unlink, and reload against the real API, with the account and catechist records preserved. This isolated run used the incremental Cutover patch later submitted for independent QA review. |
| `CheckTestLock` | PARTIAL | Seven tested existing locks passed. `retire-legacy-access-login` expects the LF fingerprint for `CutoverCatalogTests.cs`, which matches the committed blob. The unchanged Windows working copy contains CRLF. |
| Six locked API test commands on the revised candidate | PASS | Account link (20), Excel OpenAPI contract (2), classroom and catechist Excel (44), legacy access session (30), JWT and Identity (176), and Excel import and export (279) passed without failures or skips. This records execution of the test commands. Test-lock integrity is recorded separately above. |
| API portion of the `web-login-and-access` lock command | PASS | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter FullyQualifiedName~EYMManagement.Api.Tests.WebAccess.` passed 11 tests with zero failures or skips on the lifecycle combined snapshot. See `web-access-lock-api-lifecycle.log`. Run the full configured command on the final candidate for lock review. |
| Six overlapping API test-lock replacements | APPROVED | Independent QA approved the six isolated replacements at `overlapping-api-lock-candidate`. The coordinator verified `CheckTestLock` for all six. The existing commands, coverage, and previous lock histories are preserved in that candidate. |
| Exact legacy-session lock command on `legacy-lock-candidate` | PASS | The configured .NET SessionLifecycle command passed 30/30 with zero failures or skips. Only the three Plan-authorized test input fingerprints differ from the previous lock. The replacement digest `DEEA43F381B0B8CD33B929848AAB321242CA4813AA08C0382239ADA627C5466C` was submitted for independent QA. |
| Legacy-session lock replacement | APPROVED | Independent QA approved digest `DEEA43F381B0B8CD33B929848AAB321242CA4813AA08C0382239ADA627C5466C`; `CheckTestLock` passed again after handoff. QA confirmed all 38 other locked inputs matched, and independent runs passed 30 SessionLifecycle, 17 API Cutover, and 20 Identity Access cases. The HTTPS Cutover run passed 21 of 22 before a sign-in timeout, and that case passed both isolated reruns. All common inputs match the already approved feature and six API locks. |
| Current-academic-year lock replacement | APPROVED | Independent QA approved digest `21EEB700B44F2C572DE0475A6F12B8DE726548045243998722ABF5FBEE5D7E0F`; the coordinator reproduced `CheckTestLock`. QA matched 301 files to the candidate with 818 passing API and 18 passing Pagination tests. LessonScheduling test inputs matched their preceding lock and its canonical evidence fingerprint matched. The coordinator compared all nine approved locks and verified consistent hashes for shared paths across 91 distinct inputs. |
| Repeat run of the Assignments and Classroom export probes | PASS | Repeated each of the two new Assignments cases and the Classroom search-change export cancellation case five times on Node 22.22.2. All 15 executions passed. This repeat did not reproduce the Classroom export failure seen in the implementation agent's full targeted run. See `web-classrooms-export-and-assignments-repeat.log`. |
| `pnpm verify` with the Assignments source and exploratory regressions | FAIL | Typecheck, lint, build and 138 Vitest cases passed. Playwright passed 59 of 60 cases, including Classroom export and the Assignments 503 case. The designation-switch case intermittently lost `classroomId` and failed at the URL assertion. The workflow stopped before production smoke and client drift checks. See `web-verify-assignments-review.log`. Gemini Neon Medium received the failure for remediation. |
| Revised Assignments source and test patches | PASS (author run) | The author reproduced six designation-switch failures in ten concurrent pre-fix runs. Revised source SHA-256 `D4B89CF65015750222A7BF9634D4FBBF0318A968CA55EB86968EF4978D8DA1A5` and revised `year-read-scope.spec.ts` SHA-256 `721E6E8795136849D22FFE7FB939D61ECAF909656AC9BFEDFA3D6C7EBDFCC85F` passed 20 concurrent targeted executions and a full `pnpm verify` with 138 Vitest, 63 Playwright, one production smoke test and 94 generated files. The author run included two exploratory tests that were excluded from the coordinator's final integration candidate. Independent review of the source and test delta is pending. |
| Independent review of the revised Assignments delta | REVISE | The reviewer confirmed 18/18 selected Playwright executions and reproduced loss of a search typed before the debounce completed in three of three dedicated probes. Invalid URL cleanup ordering and the bounded recovery cases passed. QA requested a deterministic pending-search regression and held initial 503 assertions covering hidden totals, labels, and rows. Gemini Neon Medium and Antigravity Sonnet received the respective source and isolated test tasks. |
| Pending Assignment search preservation | PASS (author run) | Source-only patch `useCatechistAssignmentsController.search-preserve.patch` SHA-256 `7AEEDAACF10C62903003201C1F5B021BA3D21D57AE6863229E6D0AF879C35D9A`, postimage `6CBA74A46B9F7047ACC1F6ACECA0FE36CBB6B37966A1621E27F504505074E2CE`. The author reproduced the search loss before the fix and passed the exact probe three times and the 15-case year-scope suite after the fix. TypeScript and scoped ESLint passed. The coordinator verified the hashes and staged a short-path candidate with the original Playwright configuration. The Web access and Assignments Playwright smoke passed 4/4 with Node 22.22.2 and pnpm 10.32.1. Independent source re-review and the final test-only refinement remain pending. |
| Independent source re-review and real HTTPS Cutover after search preservation | PASS | The independent reviewer reproduced the original probe failure 3/3 on the prior controller and passed it 3/3 on the new controller. The reviewer recorded 24/24 targeted cases and 3/3 committed-search probes passing on Node 22.22.2. The coordinator's short-path Cutover invocation passed all four lanes, including 17 API tests, live OpenAPI comparison and 94 generated files, 16 browser-feature unit cases, and 22 real HTTPS Playwright cases. See `web-real-cutover.search-preserve.log`. The coordinator installed the exact reviewed and Cutover-tested controller postimage `6CBA74A46B9F7047ACC1F6ACECA0FE36CBB6B37966A1621E27F504505074E2CE` in the shared checkout and `git diff --check` passed for that path. |
| Sonnet Playwright refinements recovered from isolated runs | PASS (author red and green runs) | The Sonnet provider stopped at quota before export. The coordinator recovered both test copies at identical SHA-256 `E845D68C6FA37885A6703B1CDF2BB903A1790AA48FCB158BB916B6F6E55564B2` and preserved the exact `year-read-scope.spec.ts` postimage as `year-read-scope.sonnet-refined.spec.ts`. The old controller run passed 14 cases and failed the intended pending-search regression. All 15 passed with the reviewed final source. See `year-read-scope.sonnet-prefix.log` and `year-read-scope.sonnet-fixprobe.log`. The QA candidate review was requested separately. |
| Exact configured WebAccess lock command on the short-path combined candidate | PASS | The final source and recovered test postimage passed the unchanged `web-login-and-access` command under Node 22.22.2 and pnpm 10.32.1: 11 API tests, 138 Vitest cases, and 62 Playwright cases, exit 0. See `web-access-lock-final-short-path.log`. `PreviewTests` yielded `F8E1AC11840E35F37966B9B25D5F524AF08F7CF2A0ED82C010828FC2DDDD38E7` with evidence `web-access-test-lock-evidence.en.md` in the isolated candidate. Formal lock approval still depends on the independent test candidate decision. |
| Supplemental Web checks on the same candidate | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm test:production` and `pnpm api:check` exited 0. The production smoke test and all 94 generated client files passed. See `web-final-supplemental-checks.log`. |
| Exact WebAccess command with pending-search ordering assertions | PASS | The coordinator updated only the isolated Playwright case after QA requested a stronger ordering assertion. The new postimage `F94F47A7075BA0F6F6C1729CA977B013C6A5BF75A8087FEB0695E48310BF8E7D` verifies stale classroom and page 2 remain until the held read is released, then query is committed without running the held debounce. The configured command passed 11 API, 138 Vitest, and 62 Playwright cases on Node 22.22.2 and pnpm 10.32.1. See `web-access-lock-ordering-candidate.log`. The new pending lock digest is `6D26950CAB73BCC0AD68E03A057E48A0D633D8A3D98031CD01F122D93769961E`. |
| Independent QA review of pending-search ordering | PASS | QA verified the exact test hash `F94F47A7075BA0F6F6C1729CA977B013C6A5BF75A8087FEB0695E48310BF8E7D` and independently passed all 15 cases on Node 22.22.2. The pre-fix source failed with an emptied search input, and the early-cleanup probe failed before releasing the response. The held 503, retry, and remaining test cases match the previous candidate. Formal WebAccess lock review was submitted separately. |
| Configured WebAccess lock command on the pre-remediation combined candidate | INCOMPLETE | `CheckApprovals` passed and all nine previously approved locks passed `CheckTestLock` on the same snapshot. The exact configured command passed 11 API and 138 Vitest tests, then encountered widespread Playwright navigation timeouts and aborts. The coordinator stopped the unfinished browser run after the new source review returned REVISE. The earlier package manager setup failed before frontend tests; the restarted command used Node 22.22.2 and the repository-pinned pnpm 10.32.1. No lock approval requested for this candidate. |

## Prior open items and their resolution

- The reconnect remediation passed final independent review for snapshot `FDBC14DEE1BFB245BE184881EFF44E8B38CF2A9A28457C805FFE2B429B733DBF`. The approved WebAccess replacement lock `C6A3552FDFE6F53F7915106F87BECE8D4F7E24A7F8F08E8914F6F7EAC6B4DA4C`, its predecessor archive, and the exact browser test were installed in the shared checkout. `CheckTestLock` passed. The configured WebAccess run passed 11 API, 138 Vitest, and 68 Playwright tests. The configured full API run on the new closure digest is in progress.

- Final independent review of snapshot `AA141B1C72250C3F27C96ABA17AC7C1BD479AF24B1D6BA08B8B5FE7DB75401F3` returned REVISE for stale Academic Years rows and Dashboard and Divisions counts during a held reconnect refresh. Approved scope passed across 93 paths. The exact locked API command passed 818 tests with zero failures or skips. The independent year-scope Playwright rerun passed 15/15. Gemini Neon Medium is addressing AC-05, AC-10 and TC-10. Review context: `thread:delegated-task:command%3Amcp%3Ae522e424-c882-4086-8856-8622a4853449%3Adelegate-task%3A4824355f-f0c9-4053-a513-69089e37ad97`.

- AC-01–04 have real API browser persistence evidence on the lifecycle combined candidate. Applicable QA test-lock approvals remain pending.
- The final Web regression candidate and browser runs passed. AC-05–10 and TC-07–10 still require independent source review of the latest changes and the final acceptance matrix.
- Independent frontend source re-review returned REVISE for two Assignments cases under TC-08 and TC-10. A designation change between the lookup and assignment responses can discard a classroom filter that is valid in the new year. A failed permitted year lookup can retain cached year labels on the unfiltered list. Classroom checks passed. TypeScript, scoped ESLint and Web `git diff --check` passed on the reviewed snapshot. Gemini Neon Medium received the source remediation within the previously approved controller path. Review context: `thread:delegated-task:command%3Amcp%3Abc6ab897-1e8c-482d-915b-e3bc16409723%3Adelegate-task%3A1141ba54-3ba6-4806-91dd-1db1b9c03fdb`.
- Independent QA approved the Playwright candidate and the isolated API test lock at digest `46A76EFAF34C8D84C11C4EB21257470F63EFC48A0EB73AA20FD196806D0B3B15`. The saved lock SHA-256 is `69498EE476D3F24733D8649D7413105CF897751933DFDE2B683268636E01C664`, and the coordinator independently reproduced `CheckTestLock` on the isolation snapshot. Seven of the 53 locked inputs differ or are absent in the shared checkout. Promoting the lock requires the corresponding QA-approved test inputs and resolution of the overlapping earlier locks. Decision context: `thread:delegated-task:command%3Amcp%3A9a71b48d-100d-423e-b693-19af080dda70%3Adelegate-task%3A02d9a3a1-e4e1-4cf7-9c70-91987eebd339`.
- Independent source review of Assignments controller SHA-256 `9102E8C70C8A5C607B58B2B7FA0DBBD2A0DF4577CC380BAA3FD633FE65A34E75` passed cached 503 handling and returned REVISE for designation recovery. The reviewer reproduced lost filters, a lost newer search edit, and a second automatic recovery. The active implementer received these probes. The reviewer confirmed both regressions fit in the already authorized `tests/e2e/year-read-scope.spec.ts` and requested browser-observed A/B markers, a pending-recovery edit, page preservation, retry-budget checks and same-session 503 refetch with no access refresh. Context: `thread:delegated-task:command%3Amcp%3Ae4c5213f-df32-4127-b0d6-bb974ad21c69%3Adelegate-task%3Afbdc2ce4-d460-42bf-88c7-ab93a07740f0`.
- Independent QA rejected `EAD1073A9396E620244D5A140A43740FB552B613D8C2462B3EBC6030A3EAA98B` because the selected test fingerprint omitted API regressions outside `Acceptance` and `Directory.Build.props`. QA confirmed 818 passing API cases and the supplemental Web and HTTPS results. No lock was created. Decision context: `thread:delegated-task:command%3Amcp%3Abc6ab897-1e8c-482d-915b-e3bc16409723%3Adelegate-task%3A7bcd5b59-9cd3-413e-9851-3a217165be06`.
- The user and independent Tech Lead approved the English Plan amendment at digest `5FE8703FC256D7CBA57474A9C9BC913B0075C3A924E50ACFC14AE6882C2E2387`. The feature-specific fingerprint scope now covers the full API test project, `Directory.Build.props`, and `global.json`. The existing test command is unchanged. `RecordPlan` archived the predecessor and `CheckApprovals` passed on the shared checkout.
- The combined API, Pagination, and Cutover run and the six locked API test commands passed for the API candidate. AC-06–11 still require the final web and API acceptance matrix.
- QA must review the final authorized test snapshot and approve any required test lock replacements before closure. Candidate scope approval does not replace a test lock.
- The final combined closure snapshot contains 93 authorized paths at digest `AA141B1C72250C3F27C96ABA17AC7C1BD479AF24B1D6BA08B8B5FE7DB75401F3`. Shared application inputs match the snapshot, and 20 QA-controlled test files await promotion. The exact feature-locked API command with this digest recorded before execution and the independent final diff review are in progress. QA is also reviewing a path-only relocation of the byte-identical API lock evidence to permit updating this verification record for closure.

## Final verification

All 93 authorized paths match the independently approved reconnect snapshot. The configured API run passed 818 tests with zero failures or skips. WebAccess passed 11 API, 138 Vitest, and 68 Playwright tests. Independent review and applicable QA locks passed.

```json workflow-closure
{
    "status":  "pass",
    "blockers":  [

                 ],
    "snapshot":  [
                     {
                         "path":  "workflow.project.json",
                         "sha256":  "CC0926FE260DEC6CEBF52BEDB80754F30B0ECBDB34E0E19D5F9E6F1F25D961A7"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/YearReadScopeMetadata.cs",
                         "sha256":  "0C07211C5AD3FA04E7F73880514F5F93A0DD220BDA670E120579877DC4316510"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs",
                         "sha256":  "F4C38BC8F2D772695569678AA7ECC93404DE19DF0D24ED5229DCF89B24EC02E5"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/Classrooms/ClassroomEndpoints.cs",
                         "sha256":  "667986079BE03F012853EB8F58B63CAD2190BFD601E75486E4705D6CB9FBEB2B"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentEndpoints.cs",
                         "sha256":  "F2DD5EFAE3A065FD8160A07FDDCADE79144FA31F98AC8DA5BD72A6AE193EFAAD"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/CatechistAssignments/CatechistAssignmentRequests.cs",
                         "sha256":  "CA4F67C5AC55DA7201E175E47C5FD434A940101D0BEE2203DF198D5F0E75BFB0"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookExportEndpoints.cs",
                         "sha256":  "6D33134C9D070D1A4D21D7460469B785EC7FEAEAB1B0D56B1AB8C43146837D9A"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Access/AccessContracts.cs",
                         "sha256":  "FC808CB2B199D637E9D98890D7116643E1560D939F04AC552196178E41500F1F"
                     },
                     {
                         "path":  "src/EYMManagement.Application/DependencyInjection.cs",
                         "sha256":  "425FF25BA3B95B1AD91ACDA52B24B9937D0D834264405039124B30662608DDF6"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/AcademicYears/YearReadScope.cs",
                         "sha256":  "1D91CF6C3CCBFB608C09B1A69497C09EA864897A60E2F5E84B37ECEA4F78FC0C"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/AcademicYears/GetAcademicYear.cs",
                         "sha256":  "038FFE2CE408E1E05C60F714B67DB1BEDCA2555DD5761FB4521C2E9ACDD0EE6B"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/AcademicYears/ListAcademicYears.cs",
                         "sha256":  "792DA3E3F3CC879237086472B45A671887D68606CC80984A1982011A90F50CD0"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Classrooms/ListClassrooms.cs",
                         "sha256":  "C6BCE14B91F733BC6A73E916143976BADF6F7FF5A3C361AE41DEC62195670E36"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Classrooms/GetClassroom.cs",
                         "sha256":  "7A58F7C4B77585B89092D913991C1DD7270C237AC84423CA4F508483CDAB26DF"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/CatechistAssignments/ListCatechistAssignments.cs",
                         "sha256":  "F4D35D32A4451F639414966994E949A9461BEBB3F8042362746BC30B80FA2B10"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
                         "sha256":  "1BA6EE8DE34055FB31FA181B1A297E22379DB163E4819A00EE918004E31A84F4"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs",
                         "sha256":  "C84B1016EF9070AA611C21A4F7A2D3504BD1D2A8A30228D5938D3F8DB7001D7E"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkTests.cs",
                         "sha256":  "7DC5BE40C2C0429A088A1E13C873DBB00BE101F14B618123AA3DB3DB4816C53C"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs",
                         "sha256":  "0226E661F8E48C1608AB305FDE4F29C5256D5A230307FC44649F8F27FB9DF720"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs",
                         "sha256":  "A65111C821959BB0F16A45FFA56A3B8036A56EF02CE81CABCDE0B530A8C09513"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-cutover/cutover.spec.ts",
                         "sha256":  "437C96413C6EC188E754691525553DAE76590346E2012D1FFE68E7D226F338F7"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Cutover.Tests/CutoverCatalogTests.cs",
                         "sha256":  "8A1B0A0C3547D78EFEA4EE3CA7C450466554FE3AA83F111E0F27D43BCF0D471B"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Pagination.Tests/CatalogPaginationTests.cs",
                         "sha256":  "4D038CE863737FB9FDBEA22801FBFD5E96543342DB34C5A7032584BAB4425EB3"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/YearReadAccess/YearReadScopeTests.cs",
                         "sha256":  "52C8004695EDD09CDED05D8481FEFFB5CED3DFE9B967678ECC54E8712E97C8D6"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/YearReadAccess/ClassroomExportScopeTests.cs",
                         "sha256":  "D45DE3949CA6F255A6EC5EAD98DFD9DF0966275A22FBACACA3BCD9D009CC723C"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/YearReadAccess/AssignmentScopeTests.cs",
                         "sha256":  "E56608C004DA98751A0A7D7C82CE382727674B4B5AEF49F0F03A39EE8898694E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/openapi/v1.json",
                         "sha256":  "90DCB81515BA2E765BBF4147C9BFD5BB3B19AC9B636237AD8D3E4BC79F1D1DA7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/catechist-assignments/catechist-assignments.ts",
                         "sha256":  "F9138B4021D6D35038F9B1972E2EDFE36025BDDABBD5EC685E56BBB1E6BCE4E0"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogCatechistAssignmentsParams.ts",
                         "sha256":  "FF07042C7D591AF8AC4CF059FBCB2B4B250A0C2C4396C6989AF0FCCCEA8664CA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/index.ts",
                         "sha256":  "3E9AB6F442961D58659BB2C910F81AF2030500928998A86510879391BF5CB486"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/http.ts",
                         "sha256":  "465CD1307C962F7FC00BEF9EBB20DA6CB9C61F275A84CDB0259D89F4926F5639"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/AcademicYearsPage.tsx",
                         "sha256":  "8B19E9E323107C74B0A729967D0CED072057CACABCB1E09490E072BD29F09366"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/CatechistAssignmentsPage.tsx",
                         "sha256":  "9D3FF1D338F7BD457CD1791E8285690A4B5C36079193D1F59FCB27D7E4666E1A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/DivisionsPage.tsx",
                         "sha256":  "712F5C841459E486E1E509DF47A69A9900892C1CFB6E34CD0912E2F2543F53EE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/DashboardPage.tsx",
                         "sha256":  "A56269ED3930DC57D5CBB4F6E6E5FF43681934FADFA4AB5EFEE4A8BFF0BDB6DC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessSchema.ts",
                         "sha256":  "6772A4695408BC321D33E5C262C4F440211AF0285A0AEC7AEE90043630C454F1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessService.ts",
                         "sha256":  "9055BA2A66A626EBE5C184C98161BB6B97C13A19C76415AF8D8CBC4526D5AE36"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessTypes.ts",
                         "sha256":  "5DBD6606550B2065F2B51002C583B083C9444E940F511757945BA344B4E45C7D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccountsWorkspace.tsx",
                         "sha256":  "A151BECFE94882348B6D48639BD0EE5804F42FCF3B5F566DF1CDE6A4517EB0A0"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accountLinkGuard.ts",
                         "sha256":  "FE3DD2768A2D9EAB014EAA10CC66FFD03A1B87DA8F7A1B4204D72CE40CE78389"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccountCatechistDialog.tsx",
                         "sha256":  "DB121CB96DE82CF71620FEB979CEEAB57CA082CC10F0F874167C4304D325C31B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/dialogs/ConfirmationDialog.tsx",
                         "sha256":  "E9AFA2ED1FAEDB22C03FA484FADC4C4DDB90D8413564293636B8E2501BC4EE8A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/permissions.ts",
                         "sha256":  "78AA704DF5C0C9A4FD162CCFCC51113B390FECE8E7FD3282B31F092944F0F902"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/index.ts",
                         "sha256":  "6574268988F71A8EADBBABA40F9ACF36F3F0347C5238CB285CCB12E8FA8546E1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsLiveService.ts",
                         "sha256":  "8409F1B21F1CB405D4D2B9AC9EAE17E0EE77495B8E6955B21D7C67174C87D358"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsTypes.ts",
                         "sha256":  "1F560070876C2629E6A4BB5B850C8ED07D5BEAB21CC1F1FDEC7790318C5D9F1B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/index.ts",
                         "sha256":  "A558867A3439ABE586CAF1D3A945AB69F49EC9ACA6821D5720AB233636B9A5A0"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsLiveService.ts",
                         "sha256":  "984A70B5DAD3EEDB3AB9BC7A3FA437558A34D0D42466607E3DD665F98F8D3BD3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
                         "sha256":  "0808D71354A39AAED535CCD9CEEAA0EF0B9E081AFAC57E713BC463728B8F2B57"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsQueryKeys.ts",
                         "sha256":  "A80C10BC27FFBCCB6416A63927ED6B58D7F78C9F159FE292D3AAD1E2560BB993"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
                         "sha256":  "C746977776AF7604C87113B49844E99C2061E77547E13281E77676B74EBF3411"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
                         "sha256":  "3022E8464DBDD5FCF1666AA2689D127EA54993A4628A76C1B11B487752B36F5C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/index.ts",
                         "sha256":  "7E43BBE3610770370DF2AA79ACBC65DDB1CBE184D33E71F6A79A65AB829C65E4"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsLiveService.ts",
                         "sha256":  "89483CF4C12E7979DEA365394C11D441200CC0DFB2F8C0EB9340ED925F37928E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsTypes.ts",
                         "sha256":  "EB1B355B08BA3FCA827FB37F3E3B96FA05170522FE66824E58889417F691778A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsQueryKeys.ts",
                         "sha256":  "9C3EF2DAF70C37B16C02E715BD5872AA6B541772E9AF37C039717D2866C189AB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/useClassroomsController.ts",
                         "sha256":  "3728B39720BB34E5DD44BDC980876AFF696B3FB88AF20C6CC3C7BC728190503D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
                         "sha256":  "9D128BD3B8F4B99C51E0D6C2EBC52374734C71BC934D53B1BA00E5D23C5C9308"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomEditorDialog.tsx",
                         "sha256":  "BC6EC3BB1EE7EF7CBF5E0CC75ACFBF10FE87B74A971C87D36E364FEB91B22691"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/index.ts",
                         "sha256":  "B37B9C9742A6A63A3BC6CF5EDBBD5EA717D15C6FEA693CA6CD6239F303C91798"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsLiveService.ts",
                         "sha256":  "18C7266CD8FC905B51F471CE8B2D69CDD6E56B0B1B3BA4E5261F61CC9E6E2D80"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentTypes.ts",
                         "sha256":  "9523E1E8F532D7F77A74197E76E6CE6093B580DCC42C721959D675CDC628A9D8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentListQuery.ts",
                         "sha256":  "16BED1574290267FE1ED7AD68547FB9553D9DD841DAA55B365613A218B351B54"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentQueryKeys.ts",
                         "sha256":  "B9384F2C1D635635AC1FD4AE806B67DD36FD307A7011BB2F955222BF063314C3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/useCatechistAssignmentsController.ts",
                         "sha256":  "6CBA74A46B9F7047ACC1F6ACECA0FE36CBB6B37966A1621E27F504505074E2CE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx",
                         "sha256":  "AA9C5ADB4358816C27C9FD04336563ED61D8738391EB604FF1A5E27E50B2867C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentEditorDialog.tsx",
                         "sha256":  "6DA41F1B47F7866556E644ED16902E135EB1A851551400648573A14665F2E522"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/index.ts",
                         "sha256":  "60D6EF487D887F5D34642CEBD79493B9271CF402B736BC4E15F203EC739FC79E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionsLiveService.ts",
                         "sha256":  "C3C8B4876828D1B47D3403854F16AB0186D3692103C59017FFDE7BFC7B32D3DE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionTypes.ts",
                         "sha256":  "9E21F6629A5A63FE7E84CC9ED82842FFA601AEB7454E7B12B3E81D8317D47631"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionQueryKeys.ts",
                         "sha256":  "C25DA0B1B2EA428A159360B976FEDF2A63438F29BD5D20711F8F1F0CC25DF72C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/useDivisionsController.ts",
                         "sha256":  "F6577EF56E484CFD9010BEC54601B777FF0E97F31A4FC5C27B1B9AEFA7C96CB3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx",
                         "sha256":  "56D1910FF7197A83077BDE7A138D4AD34757C72F66FDF7AC3256ADAEFDDFBC69"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/index.ts",
                         "sha256":  "CB22B5DC704814DEA85658F4950B909C8F8CF962313B07DBE524B2A17B81B56E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
                         "sha256":  "B4FE0AEF729C0E468EA8ABF57B03D7DF26069054902A0045E993218FA7D5160D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/browser.ts",
                         "sha256":  "B238E3739EF20D79A5FA3C5C66906259E28F4732771571CA1A29D7CAB59C952A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/render.tsx",
                         "sha256":  "8F8EA0903B0CA268CD48542DCE67CED67D7FFA100B4CF68D40546AB9E00386BB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/access-service.test.ts",
                         "sha256":  "01EAF520F9E57E2BBCC2B77373C8F7B45C8CC9F8A6C2A4171CB7B9287FEA1936"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/year-read-scope.test.ts",
                         "sha256":  "C6CA0D880DF0930339B8DC75C0581542F14A30DD46254FD8397ABDE6C85E8843"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/admin-accounts.test.tsx",
                         "sha256":  "E1BBE9B746CAF54B43E3657EE7D4C0FC590980611F776E24093DB3834C3F7D9B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
                         "sha256":  "0A95B9662EFA0915880483F2E8D6DD3026B4209D32EC930D3D4D320B363D1419"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/classrooms-workspace.test.tsx",
                         "sha256":  "161AA2EFC4E55691519883B339523DEF19653986A0E07558AA046875D2BD1695"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/catechist-assignments-workspace.test.tsx",
                         "sha256":  "4EE4997DE19D35843FA94B7E8D2EF118A4BA0F0EC0024107BE5D248B2BA5D36B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
                         "sha256":  "0E09CE07D401B9BBD9D8160293CDF7D927CB9CA252B8A2E42AA705EDB09931C8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/divisions-workspace.test.tsx",
                         "sha256":  "BFFE2E197F6291189C1FD9C5213717A53A4DEBA38A90AC5A1484A834406A89CE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
                         "sha256":  "5770A30BC42F4FF992B069717F2F86E43C4A2762A8373A765CD69DC34021089D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/academic-years.spec.ts",
                         "sha256":  "FECD83D4C17D369189AC41F3849CEC818C44EB0A8582A6410EE683EA09722AE8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
                         "sha256":  "9CAFCBFD66C8B2B9418CEFA746859176F70A63BF23C027BD9590566F72A2A932"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts",
                         "sha256":  "314233B62DB1B4C125A4E87C0B54B8F316BFBE05EDD420282C2C8F45B202A3D1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/divisions.spec.ts",
                         "sha256":  "7AA5856D7ABFB7840158C6DE2BD5BF8966AE93D6D4F5FB7FA3651AD11EF509E4"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
                         "sha256":  "EC7949EB5F753F602D13616E1FC693BE663267D71082D2FA36C11049026388CC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
                         "sha256":  "27701107DFA303A19A97EEEB7AFC8262F49C2C4C1DCBEC5FD52D6934A069364D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/year-read-scope.spec.ts",
                         "sha256":  "4AE3588263CCBF40AC3C4FEC0537E1B9516A3A5C14B6D8911472705108E335B4"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/account-catechist-and-year-access/spec.business.en.md",
                          "sha256":  "FFB9860FA7E6756E99ADF89CAEA70727A31BBF855CD444399AA7461879CCA9EC"
                      },
                      {
                          "path":  "docs/features/account-catechist-and-year-access/plan.en.md",
                          "sha256":  "B85689D479E32C33F21ED3E9785CB5DA79634D9132004B75F33C8D1F2A28E2FE"
                      }
                  ],
    "review":  {
                   "status":  "pass",
                   "evidence":  {
                                    "path":  "docs/features/account-catechist-and-year-access/independent-review-reconnect.en.md",
                                    "sha256":  "ABF4C2CE615FD78D8875C0B914E60FA0C9795AADA7AD6C329D1F537D33321907"
                                },
                   "author":  "Gemini Neon Medium and GPT-6.2 Sol Medium implementation sessions",
                   "reviewer":  "Independent Codex review, delegated task d8e237f8-547d-4590-bd6c-ffa17046fbb7"
               },
    "test":  {
                 "evidence":  {
                                  "path":  "docs/features/account-catechist-and-year-access/api-reconnect-closure.log",
                                  "sha256":  "89152ACF489013C9917E3E8367B99D99A880942A279922D1D6FCF483F96FB1C3"
                              },
                 "exitCode":  0,
                 "command":  "dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts"
             }
}
```
