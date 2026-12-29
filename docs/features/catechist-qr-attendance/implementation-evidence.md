# Catechist QR attendance implementation evidence

Stage 7 verification uses the approved [replacement test lock](test-review-barrier.en.md) and the [generated client Checklist follow-up](checklist-generated.en.md). The [backend work-unit report](backend-implementation.en.md) records the earlier candidate results.

Workflow-Snapshot-SHA256: 7E4B04A57EDFE8540A9FA0E98892910E6099A356684B24B442DADC8C2E85C299

The [before](converge-before.json) and [after](converge-after.json) manifests cover 111 authorized paths. Local copies of the exact files are under `.artifacts/qr-final/converge/before` and `.artifacts/qr-final/converge/after`. Five original backend files were recovered from the saved pre-implementation rehearsal, with exact matches against the first Checklist hashes. The three additional generated outputs are covered by the [supplemental baseline](before-state-generated.json). The two proposed generated names that Orval did not emit are recorded as absent.

## Integrated verification

| Check | Result |
| --- | --- |
| `CheckApprovals catechist-qr-attendance` and all 12 `CheckTestLock` checks | Exit 0. The approved QR lock SHA-256 is `3E46EA2EE2C1CC450ED9F694A192441CFFB5D4BFA651741F7CC1E504142EF9FD`. |
| API build | Exit 0 with .NET SDK 10.0.405. |
| EF model parity | `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api --no-build -- --environment Development` exited 0 and reported no pending model changes. |
| Web `pnpm verify` | Exit 0 with Node 22.22.2 and pnpm 10.32.1 after the preliminary review corrections. Passed 139 unit/component, 68 development browser, and 1 production browser test. Verified 111 Orval outputs. Log `.artifacts/qr-final/web-verify-final.log`, SHA-256 `24E1194AF49B72E9CEC33A7E3166AF2FE7BBBC96385B3BBDD4BC7233D07DC0FB`. The production build reports its bundle-size warning. |
| Live OpenAPI drift | The canonical snapshot and all 111 Orval outputs matched a fresh export from the final Development API over disposable HTTPS. |
| QR authenticated Playwright suite | Two tests passed against the corrected HTTPS API and disposable SQL fixture in 53.6 seconds. Verified scanner grants, server-issued QR camera input, PDF code and name, confirmed feedback, offline/uncertain response, camera lifecycle, and persisted schedule create, reload, edit and cancel. Log `.artifacts/qr-final/qr-browser-final.log`, SHA-256 `6D99B29712ACF666BB2DA8B8F060CB52FD3207043AFE5437363E29A5E3AA0316`. |
| QR management and self display in authenticated Chromium | Exit 0. Verified issue-only admission, per-action hiding, the unissued personal state, protected image display, Blob URL revocation on Escape, PNG download, mixed PDF export with a skipped row, cancelled and confirmed reissue, and no workspace overflow at 375, 768, 1024, and 1440 CSS pixels. Log `.artifacts/qr-final/management-expanded.log`, SHA-256 `A7A32A0F7C2A1DEF0D2A08EA2A8C971B062494BE8FCF62656A2C592EC56BA1E9`. |
| Existing non-QR HTTP 413 contract | The first API pass found three existing expectations broken by global QR problem mapping. The mapping now applies to QR JSON writes after authorization. All five targeted transport cases passed after the fix. |
| Diff check | `git -c core.whitespace=cr-at-eol diff --check` exited 0. Existing QA JSON records use CRLF. |

The first exact locked run passed 896 API tests, 139 frontend unit/component tests, 68 frontend browser tests and the live QR scanner scenario. The live registration scenario timed out at 90 seconds. Playwright captured the edited row in its final cancelled state. A focused rerun with fixture diagnostics passed in 11.2 seconds. The ingress HTTPS shutdown settled in 1 ms and SQL cleanup completed in 78 ms on that run. Both live Chromium cases then passed together under pinned Node 22.22.2 with the fixture's existing prebuilt option, while the same API assembly and untouched test lock were used for another run of the exact command. See `.artifacts/qr-final/locked-verification-initial.log`, `.artifacts/qr-final/fixture-debug.log`, and `.artifacts/qr-final/qr-pinned-browser.log`.

## Criterion evidence index

| Contracts | Evidence |
| --- | --- |
| TC-01 | `QrAuthorizationTests` verify all five permission pairs and action isolation. Authenticated Chromium covers issue-only roster admission and scan-only operation without schedule access. |
| TC-02 and TC-04 | `QrLifecycleTests` cover missing-only issuance, replacement, single and bulk deletion, live link changes, and protected personal access. `QrConcurrencyTests` cover competing issues and reissues. |
| TC-03 | `QrLifecycleTests` verify export rows, skips and preservation. The live scanner suite decodes the server-issued PNG and confirms the printable PDF contains the name and its scannable code. The management check covers single PNG and mixed PDF downloads. |
| TC-05 | `LessonScheduleContractTests`, `LessonSchedulePersistenceTests`, and both registration browser suites cover exact values, recurrence, filters, pagination, reload, edit, cancellation and the separate Dashboard projection. |
| TC-06 and TC-07 | `QrScanTests` cover the Vietnam boundary, horizon, window bounds, distinct lessons and duplicate behavior with manual records. `QrConcurrencyTests` verify one current code and live grant checks across SQL waits and both scan/reissue commit orders. |
| TC-08 | The distinct-total acceptance test verifies 12 people, the exact recent top ten with repeated records, tie order, and isolation from a neighboring lesson. |
| TC-09 | Locked Chromium exercises camera retries and track release, a pinned lesson, confirmed feedback, uncertain transport, and lost grants. |
| TC-10 | HTTP problem and cache checks, locked database and deployment coverage, and the direct runtime rollout rehearsal cover private outputs, schema upgrade, key continuity, and rollback. |

## Preliminary review corrections

The author stopped the intermediate repeat before changing three production files. The read-only review identified an indeterminate scan commit path and an unguarded asynchronous lesson selection. QR scan commit errors now report `qr_write_unconfirmed` when the provider cannot confirm the outcome, while a classified `storage_busy` rollback retains its existing response. On the Web side, the session generation scopes the mounted scanner, closing or leaving the workspace aborts selection, and active authorization is checked again before using late results.

An isolated two-case SQL probe compiled into a scratch test assembly exercised the real HTTP route and injected an error before or after SQL commit. The preceding source returned `500 server_error` for the post-commit failure. Both cases passed against the correction. The known rollback left no row and allowed one successful retry. The acknowledgment failure left exactly one row, yielded `503 qr_write_unconfirmed`, and the duplicate retry yielded `409 qr_already_checked_in`.

A Chromium probe held a lesson revalidation response while the operator pressed Escape. The preceding bundle opened the camera after the held response was released. The corrected bundle kept the camera stopped and accepted a new deliberate selection. The approved test paths and lock were unchanged during these corrections. The scratch proof includes `commit-before.log`, `picker-before.log`, and `picker-after.log` under `.artifacts/qr-final`.

## Deployment rehearsal

Ran the predecessor at `e4c62d78fb8c7c8d4d8bba077b80bf104b037796` and the feature API against the same disposable LocalDB database. The predecessor build used workbook templates with identical bytes to the current deployment, after correcting Git archive line-ending conversion and rebuilding the embedded resources. The apps used the same isolated import key ring and a separate certificate-protected QR ring.

The script exited 0. It confirmed workbook preview across upgrade and rollback in both directions and checked the imported rows. After restoring the QR key ring in a separate location, it compared the original PNG and verified a confirmed check-in. It created a new active key under a new certificate, retained the predecessor certificate for reads, and verified both pre-rotation and newly issued images after restart. With the import ring configured as the QR ring, protected QR reads and writes returned 503 and normal workbook import and digest-based QR scan succeeded.

Rehearsal log for the corrected API `.artifacts/qr-final/rollout/rehearsal-final.log`, SHA-256 `68F978B11CA7726FEC108B0FD485D734D05F0B9B22B9203F3BB8164A9CF9FCBB`.

## QR HTTP response checks

Ran `node .artifacts/qr-lock-barrier/qr-http-cases.mjs` against API assembly SHA-256 `837DADDDBB5390F0D9F8685F1EB76863C2ACA88A4799A93324C688D38AC9A306`. Used the existing disposable HTTPS and SQL fixture, a configured temporary certificate-protected QR ring, and an authorized account. The script exited `0` after checking `409 qr_reissue_requires_code`, `413 request_too_large`, and `415 unsupported_media_type`, each with `Cache-Control: no-store`. A preliminary run with the QR ring unavailable returned `503 qr_render_unavailable` on reissue and the same 413/415 responses.

Script SHA-256 `418BF1E863B914A8563466BA712E110CC89A7C2E708FD55AE883D7F0A4B67074`. Configured-run log `.artifacts/qr-lock-barrier/qr-http-cases-configured.log`, SHA-256 `A7F0F291E28D2D3817B06BB4724D2909BA19890627BDDCF40D5F708D11108AF9`.

## Exact QA command

`node scripts/verify-catechist-qr-attendance.mjs` exited 0 against the snapshot above. Passed 896 API tests across four projects, 139 frontend unit and component tests, 68 frontend acceptance browser tests, and both authenticated QR browser scenarios.
The [command result](../../../.artifacts/qr-final/locked-result.en.md) records the snapshot digest and verified output hash.

## Converge round 2 candidate

Workflow-Snapshot-SHA256: 93E05D04DD4BC41486E7300E11A0A5CC1B067DBBF2F8CB6FC6BF09ABE92EF342

CV8-01 validates persisted Data Protection keys before the probe can generate a key. A missing predecessor certificate returns 503 for issuance, reissue and image render. The disposable rollout confirmed unchanged key files, preserved issued and unissued rows, and continued QR scans and workbook imports.
CV8-02 wraps the entire label in the available card area. The HTTP export returned PDFs with distinct full Vietnamese names. Text extraction and raster decoding verified the complete names and the printed QR output. An extreme label that cannot fit at the minimum printable 8-point font returns the existing 422 capacity problem and preserves the PNG.
The focused rollout command was `node .artifacts/qr-final/rollout/rehearse-round-2.mjs` with the candidate API binary and isolated PDF decoder. Its log `.artifacts/qr-final/converge-round-2/rollout.log` has SHA-256 `58361ECACAD7BCC9AEDC0068E87AFBE4719104CB3DCEEB9D3C768535ECF85755`.
The [locked run record](../../../.artifacts/qr-final/converge-round-2/locked-result.en.md) records the exit and exact candidate. Passed 896 API tests across four projects, 139 frontend unit and component tests, 68 frontend acceptance browser tests, and two authenticated QR browser scenarios.
