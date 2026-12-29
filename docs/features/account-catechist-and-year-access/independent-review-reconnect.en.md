# Independent Standard final recheck after reconnect remediation

**Independent review verdict: PASS.** Approved diff scope, source and diff review, and acceptance evidence pass for this snapshot. The reconnect remediation closes the AC-05 and AC-10 finding under TC-10 from the [previous independent review](independent-review.en.md).

Workflow-Snapshot-SHA256: FDBC14DEE1BFB245BE184881EFF44E8B38CF2A9A28457C805FFE2B429B733DBF

## Snapshot and approvals

`PreviewSnapshot` and `CheckApprovals` exited 0 against the isolated candidate. The closure draft and repository manifest contain the same ordered path and fingerprint pairs. All 93 paths match the approved English Plan scope, and each file's SHA-256 matches the manifest. The prior reviewed snapshot `AA141B1C72250C3F27C96ABA17AC7C1BD479AF24B1D6BA08B8B5FE7DB75401F3` shares 89 postimages with this candidate. Its independent review supplies the baseline scope and acceptance evidence for those files. Both reconnect patches match the SHA-256 record. The three production files match the reviewed before and after fingerprints. The final browser spec matches the QA-reviewed artifact (`4AE3588263CCBF40AC3C4FEC0537E1B9516A3A5C14B6D8911472705108E335B4`). Its byte prefixes reproduce the prior snapshot's spec and the intermediate five-case candidate. [Approved Plan](plan.en.md) · [Closure draft](closure-reconnect-draft.en.md) · [Snapshot manifest](D:/LongLe/Code/EYMManagement/.artifacts/account-catechist-and-year-access/reconnect-closure-snapshot.json) · [Remediation fingerprints](D:/LongLe/Code/EYMManagement/.artifacts/account-catechist-and-year-access/reconnect-remediation/sha256.json)

## Four changed postimages

| Postimage | Review |
| --- | --- |
| [Academic Years controller](C:/Users/Admin/AppData/Local/Temp/eym-wa-92073a66/src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts:194) | PASS. Cached rows are suppressed while either authorized read fetches or scope recovery runs. Successful responses require valid markers and, when both reads succeed, the markers must agree. The year-only case has no classroom request. |
| [Dashboard workspace](C:/Users/Admin/AppData/Local/Temp/eym-wa-92073a66/src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx:183) | PASS. The live count gives way to a loading state during refetch or recovery. The metric renders only after a settled success with a valid marker, using the authorized classroom read. |
| [Divisions controller](C:/Users/Admin/AppData/Local/Temp/eym-wa-92073a66/src/EYMManagement.Web/src/features/divisions/useDivisionsController.ts:164) | PASS. Counts and count sorting are unavailable while scoped counts reload. Global division rows remain visible. A settled invalid count marker enters the scope error and recovery path. |
| [Browser spec](C:/Users/Admin/AppData/Local/Temp/eym-wa-92073a66/src/EYMManagement.Web/tests/e2e/year-read-scope.spec.ts:2165) | PASS. Five cases hold the affected response and assert that stale data disappears while pending and fresh data returns after release. Academic Years covers both response orders and year-only permissions. Dashboard and Divisions assert no year-catalog request. The appended completed-response mismatch case asserts both rows are hidden and retry restores year B with count 12. |

The independent production review passed the same three source postimages and recorded 24 of 24 Chromium tests on the candidate with the five reconnect cases. The recorded pre-fix run failed all five reconnect cases, and the repeated fixed run passed 10 of 10. The production reviewer showed that the five cases still passed with marker comparison disabled and that the separate mismatch probe failed under that mutation. Independent QA verified that the appended test preserves the probe and its relevant inputs. The appended case passed 3 of 3 recorded runs. These results address the original freshness finding and the follow-up marker coverage finding. [Review reconnect freshness fix and regression coverage](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A28d84e55-5a13-4ddf-9ec7-a67e417e4b67%3Adelegate-task%3A942ff56e-f3b8-4541-901a-505f64ed05bc) · [Recheck settled marker mismatch regression](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa46a9183-6761-4c69-9d83-9fc81d854f55%3Adelegate-task%3A362fd55a-7032-4c53-94ea-4986e3e65004) · [Pre-fix run](D:/LongLe/Code/EYMManagement/.artifacts/account-catechist-and-year-access/reconnect-remediation/playwright-before.log) · [Fixed rerun](D:/LongLe/Code/EYMManagement/.artifacts/account-catechist-and-year-access/reconnect-remediation/playwright-exact.log) · [Mismatch run](D:/LongLe/Code/EYMManagement/.artifacts/account-catechist-and-year-access/reconnect-remediation/marker-mismatch.log)

## Consolidated acceptance

| Criteria | Evidence |
| --- | --- |
| AC-01–04 · TC-01–04 | PASS from the prior independent review. Accounts component, authorization, concurrent link and live HTTPS persistence evidence covers directory and known-ID modes, exact-pair cancellation and unlink, conflicting operations, and preservation of roles and records. |
| AC-06–08 · TC-05–07 | PASS from the prior independent review. API and .NET test fingerprints match the previously reviewed candidate. HTTP, Pagination and Cutover coverage includes independent grants, historical versus unknown targets, scope headers, totals, workbook rows and year-write grants. |
| AC-09 | PASS from the prior independent API and browser review of scope failures, retry and manager access without a designation. The reconnect gates also suppress unavailable, invalid or inconsistent scoped results. |
| AC-05, AC-10 · TC-08–10 | PASS. Earlier review covered TC-08 and TC-09, verified Assignments ordering and query preservation, and identified the TC-10 reconnect gap. The four postimages and the recorded held-response and marker mismatch cases close that gap. |
| AC-11 | PASS from the prior independent scope and regression review of global API, schedules, attendance, writes and imports. |

This verdict covers the independent review gate. Browser execution results are attributed to the recorded runs. Configured API and WebAccess command reruns and final closure checks are coordinator-owned. Formal test-lock decisions remain with QA.
