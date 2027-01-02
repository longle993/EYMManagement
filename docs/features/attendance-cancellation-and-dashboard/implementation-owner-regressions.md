# Stage 7 owner command verification

The commands ran sequentially against the 51-path mirror snapshot recorded in implementation-tested-scope.json. Each log gives its command and exit. The harness verified all 51 hashes before and after the main runs. Logs are in the Stage 7 mirror recorded in implementation-report.md.

- Backend Operations exact runner passed. It executed 78 API and three lesson persistence tests.
- Web Access exact command passed. It executed 11 API, 145 component and 123 general browser tests.
- Reporting exact aggregate exited 1. All 46 reporting API tests and all seven reporting browser tests passed. Typecheck, lint, production build and OpenAPI drift passed. The nested full API suite had 864 passes and one legacy assertion failure in AttendanceContractTests.Schedule_and_catechist_protection_follows_the_last_check_in_and_the_normal_cutoff. It expected 409 immediately as the later session started, after its attendance was removed. The endpoint returned the approved 204 for ongoing cancellation. The exact aggregate terminated the remaining nested steps after the API exit.
- Separately verified the skipped suites on the same mirror source. Pagination passed 18/18, catalog bulk delete passed 23/23, lesson scheduling passed 28/28, and the dedicated live QR browser suite passed 2/2. This does not count as a successful aggregate.
- The old assertion is outside the current approved change-path list. The user's scope decision is pending. The implementation remains in the mirror until the protected allowlist is reviewed and the blocking aggregate is resolved.

- .stage6/final-owner-index.log 2BC2C259CB9E55AD85838E053142B5E22F0E4E8640D5DBA2F9A780632D8C6F71
- .stage6/final-owner-backend.log 6A123BDE197DAEB95B48479A27B0FF6C2CC9B88CED983F61B9384C1085BDCEA8
- .stage6/final-owner-web-login.log DC973C22D8ECBA9DC6F93705937B5BFE17DDD351B4067322F3B9D44094CEA2FB
- .stage6/final-owner-reporting.log 3A859683A9D44C5414857A285C0F6CA734BF1A8DEDD07E242D20A08927C00F85
- .stage6/final-fallback-Pagination.log 74770BDC28346729DFD78507FF7DA7CC9E761080A27F4488B41D26291DC72FDF
- .stage6/final-fallback-CatalogBulkDelete.log 656E07AB3F9DCEDE036D8EB31D9940367EC3089AC6F4F8E9EFC211EB0DDB6293
- .stage6/final-fallback-LessonScheduling.log 07240FB4F9B2DDB12A36FF77636571956377954DE653ECD3E42F2A870E4AC919
- .stage6/final-fallback-qr-browser.log D9609C7C18B216F2E62F543CA4F0A129ACDAD3EF12579571C9223BFB4793E524
