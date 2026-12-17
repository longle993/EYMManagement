# R07 release verification preparation

Preparation for the published E09 repetition in [Tasks](tasks.md#r07--published-e09-repetition-and-runbook). This file is new. It does not replace [release-verification.md](release-verification.md), [release-verification-remediation.md](release-verification-remediation.md), or [implementation-evidence-remediation.md](implementation-evidence-remediation.md). It is not a QA approval.

The replacement evidence [test-evidence-remediation-replacement.md](test-evidence-remediation-replacement.md) records the exact full command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` as **Exact full candidate: Exit 0, Passed 656, failed 0, skipped 0**. The staged `src` tree still matches the implementation record below, so the isolated probe is allowed to run. The probe uses disposable `EYMCatalogR07*` databases and private roots. It does not run the acceptance suite.

## Ground truth

Captured 2026-12-16T18:34:26Z. Each line is `SHA-256` plus a relative path. The aggregate is the SHA-256 of those sorted lines joined by LF, including the final LF. `bin` and `obj` are excluded. Private lists:

| Tree | Files | Aggregate | List SHA-256 |
| --- | ---: | --- | --- |
| Current staged `src` | 156 | `9284F2F7E3232303814C3C0144A74A1BCEEDB992BF7EC5C4B15484A079F1061C` | same as the aggregate (`current-src.sha256`) |
| Previous E09 candidate | 156 | `BADE77EF9818DFBADA6082670A2376F5DB3187ABF0ABCCB8C5A300DC40D25621` | same (`previous-e09-src.sha256`, copied from `app-source-after.txt`) |
| Previous JWT snapshot `src` | 120 | `2862BF34793C9E76E5DE7254EB4E7566CF8EEC4BEF7538FD6BE35C142B8E161E` | same (`previous-jwt-src.sha256`) |

The previous E09 aggregate matches the historical release report. Eighteen paths differ from that candidate, and they are the remediation edits. All twenty hashes in the implementation record match the current bytes, including `ImportRequests.cs` and `WorkbookPackageProfile.cs`, which are unchanged from the E09 candidate.

| Private artifact | SHA-256 |
| --- | --- |
| `C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation\ground-truth.json` | `2962C1EF645E324F4CB0283F51D46D01FF9A0AEE82922899F12F4B085F6129A4` |
| `changed-vs-e09-candidate.txt` | `3CFC18CEC53F582D0CBC3F432AC9C4D16E9267DB07E8B9764FFD1310D61CEAF2` |
| `Invoke-R07ReleaseVerification.ps1` | `4C4D5D81D10268D095557655C73043D7F9EDD6ADC1EDFA72777CD1FDF07FBA9A` |

The runner refuses to publish unless the current aggregate and those twenty implementation hashes still match. A test-only T01 edit does not change this source gate.

## What the runner does

`C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation\Invoke-R07ReleaseVerification.ps1`

Working directory, publish output, logs, workbooks, and database names stay under `C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation`. Publish uses SDK `10.0.405` with patch roll-forward, from a private `global.json`, with `--artifacts-path` outside the checkout. The published process working directory is that private run folder.

Each `EYM_WORKBOOK_ROOT` is a new absolute directory under `excel-r07-preparation\roots`, outside the checkout, the web root, and the Data Protection key directory. The runner clears inheritance and grants the current user only. It refuses a reparse point. The key ring is a sibling directory, not a child of the workbook root.

Synthetic identities are `e09-bootstrap`, `e09-operator`, and role `e09-excel`. Passwords and the JWT signing key are random, live only in the child process environment, and are stripped from sanitized logs. Seed rows use `CreatedBy = e09-probe`, repeated `E09SYN-*` sort keys, varied dates (including 1899-12-15 on every 4000th row), and populated saint and phone values. The upgrade sentinel remains `E09GIV` / `E09SUR`.

### Ownership and recovery

On the current published host, an authorized blank download binds the root:

- the first root creates `owner.lock` and serves the blank
- a second process on that same root is refused
- a second root serves its own blank
- a root that contains a file other than `owner.lock` or `*.stage` is refused
- a junction root is refused
- seventeen aged `*.stage` files plus one aged file held open with no share: recovery deletes at most 16 files and the held file remains
- killing that process releases `owner.lock`; a new process can bind the root
- a file whose delete permission is denied remains after the maintenance pass

### Previous JWT smoke

Publish the preserved tree `C:\Users\Admin\AppData\Local\Temp\eym-e09-release-ace2d3ab2abe\jwt-snapshot-tree`. Start it on a new LocalDB database, create the sentinel, then stop it. Start the current publish on that database and record the migration list, the preserved sentinel, and HTTP 403 for an administrator without `CHILD:IMPORT`. After the roster measurement, start the previous publish again and record the paged total and that `__EFMigrationsHistory` did not change.

### Excel close, reopen, and confirm

Desktop Excel runs one layout at a time on a separate disposable database, then the process is quit and that PID is gone before the next layout. The historical `40972` workbooks stay comparison-only and are not uploaded.

| Layout | Header row | Mapped columns | Synthetic edit |
| --- | ---: | --- | --- |
| `basic` | 3 | A–D visible, width greater than 0, not hidden | Row 4 surname, given name, and an actual date `2016-04-17` in D |
| `family-details` | 5 | A–F visible, width greater than 0, not hidden | Row 6 names, the same date in D, and phone `+84991234567` with number format `@` |

Each save uses workbook format 51. The runner closes the workbook, quits Excel, opens the saved file in a new Excel process, and records the format. It then posts those exact bytes to detailed `non-overwrite` preview and expects HTTP 200, one create, zero errors, and an unchanged child count. Confirm uses the same bytes and `X-Import-Preview`. Stored DOB must be `2016-04-17`. The family row must keep the phone; the basic row must not gain one. A COM exception is recorded as a harness failure and does not upload an empty file.

### Working set and 100001-row comparison

The same current host serves one small roster first. The 100000 probe rows are inserted after that warm request. The runner does not force a garbage collection. A sampler reads the published PID working set and `*.stage` count/bytes on a 25 ms cadence, spinning so the gap stays within 25 ms, from before the measured `GET /api/catalog/children/export/templates/roster/workbook` through body completion and stage cleanup. A separate client streams the body to disk and does not open it until sampling stops.

The pass condition is HTTP 200, SQL count 100001, worksheet rows 6 through 100006 contiguous, 100004 row elements including rows 1, 2, and 5, no leftover stage file, and peak minus the pre-request baseline strictly below 134217728 bytes. Every mapped cell is compared in SQL order `GivenName`, `SurnameAndMiddleName`, `CONVERT(varchar(36), Id) COLLATE Latin1_General_BIN`. Empty cells match null text. Dates before 1900 must be inline ISO text; later dates must be the same 1900 serial the writer uses. The private result stores row counts, the first mismatch coordinate, and the two projection digests. It does not store cell values.

### Sanitized artifacts

Raw host logs stay in the private run directory. The runner writes `*.log.sanitized.txt` with bearer tokens, the generated password, the signing key, `E09SYN-*` names, the sentinel names, and synthetic `+8499` phones removed. `results.json` is refused if it still contains the password or signing key. Saved workbooks stay private; the staged record keeps hashes and counts.

## Run

Authoritative private evidence: `C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation\runs\20261216T190109Z\results.json`. The staged source aggregate matched the implementation record before publish. SDK `10.0.405`. Both publishes exited 0 from that private directory. No new `obj` directory appeared under `src`. All six embedded template resource names were present. Disposable databases were dropped afterward. This is not a QA approval.

| Check | Observed |
| --- | --- |
| Previous JWT fresh create | HTTP 201 |
| Current upgrade migrations | `20261211000000_InitialSqlServerCatalog`, `20261213000000_AddChildrenAndCatechists`, `20261214000000_AddIdentityRolePermissions`, `20261216000000_AddChildExcelImportReceipts` |
| Administrator without `CHILD:IMPORT` | HTTP 403 |
| Roster warm-up, then measured GET | HTTP 200, then HTTP 200 in 3127 ms, 4,303,260 bytes |
| SQL children | 100001 |
| Worksheet | 100004 row elements; layout rows 1, 2, and 5; data rows 6–100006 |
| Ordered mapped comparison | 100001 rows, 0 mismatches, 0 extra SQL rows. Both projection digests are `1E371A9572049AF562C2E240CF2522E53B2B6F7E63DA882E6F3EF45709056DB4` |
| Working set | Baseline 164,061,184. Peak 204,218,368. Delta 40,157,184, below 134,217,728 |
| Sample cadence | 131 samples. Maximum gap 25.416 ms, so the strict 25 ms ceiling was not met |
| Stage files | Peak 1 file and 4,303,260 bytes. None left afterward |
| Previous binary on the upgraded database | Paged total 100001. Migration id list unchanged |
| Basic Excel | Excel 16.0 opened the blank, columns A–D were visible at width 17.22, save and reopen were format 51. Preview HTTP 200, one create, zero errors, child count unchanged. Confirm HTTP 200, created 1 |
| Basic stored DOB/phone read | The follow-up DataRow read did not return the expected date string, so stored equality is not established |
| Family-details Excel | Download HTTP 200. The second Excel instance returned `RPC_E_CALL_REJECTED` (`0x80010001`) before edit, save, preview, or confirm |

The ownership checks did not show the expected refusals. The first blank was HTTP 200 and `owner.lock` was not visible afterward. A second process on that root, a root containing an unexpected file, and a junction root each returned HTTP 200. Eighteen aged stage files were still present after the recovery request. The held file remained, and the lock file was gone after the process was killed. No `storage_busy` line was recorded.

An earlier capture under `runs\20261216T185626Z` used a worksheet reader that swallowed one row and is not the comparison result.

```powershell
& C:\Users\Admin\AppData\Local\Temp\eym-catalog-workflow-pwsh-7.6.11\pwsh.exe -NoProfile -File C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation\Invoke-R07ReleaseVerification.ps1
```
