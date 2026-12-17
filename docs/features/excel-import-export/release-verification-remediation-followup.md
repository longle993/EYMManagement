# Excel release verification follow-up

This file continues [release-verification-remediation.md](release-verification-remediation.md). It does not replace that report, [release-verification.md](release-verification.md), or [release-verification-preparation.md](release-verification-preparation.md). It is not a QA approval. The 656-test lock and application source stay unchanged. The passing 100,001-row benchmark is not repeated.

## Recovered published-host run

Private result: `C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation\runs\20261216T191748Z\results.json`.

The runner recorded source aggregate `9284F2F7E3232303814C3C0144A74A1BCEEDB992BF7EC5C4B15484A079F1061C` before and after the run (`SourceUnchanged` true, `SourceMatchesImplementationRecord` true). SDK `10.0.405`. Publish working directory was outside the checkout. No new `obj` directories were recorded. No embedded template resources were missing. `QaApproval` is false.

Published host used by the later Excel recheck: `C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation\runs\20261216T191748Z\publish-current`.

### Ownership and recovery (real export)

Trigger: `GET /api/catalog/children/export/templates/roster/workbook`.

| Check | Observed |
| --- | --- |
| Administrator import denied | HTTP 403 |
| First export | HTTP 200, ZIP, owner lock held, stage cleaned |
| Overlap on the same root | HTTP 503 `storage_busy` |
| Separate root | HTTP 200, ZIP, owner lock held, stage cleaned |
| Unexpected inventory | HTTP 503 `storage_busy`; unexpected file remained |
| Junction root | HTTP 503 `storage_busy`; junction removed; target remained; target entries before removal 0 |
| Bounded recovery | Before 19 stage names (18 aged, 1 fresh). Export HTTP 200. After 3. Deleted 16. Orphan stages 0. Held file remained. Fresh file remained. |
| Restart after kill | Owner lock released. Later export HTTP 200. Later deleted 1, at most 16. Held and fresh files remained. |
| Capacity 64 | HTTP 503 `storage_busy`, count 64. Later export HTTP 200, count 48, owner lock held |
| Overflow 65 | HTTP 503 `storage_busy`, count 65 |
| Windows ACL Delete deny | `DeleteDeniedFileRemains` false. Export HTTP 200. The deny rule did not keep the file. |

The held open fixture is the recovery retention that this run actually proved. The ACL deny attempt is not evidence that a failed deletion retains the artifact.

### Previous JWT and benchmark (not repeated)

| Check | Observed |
| --- | --- |
| Previous JWT fresh create | HTTP 201 |
| Upgrade migrations | `20261211000000_InitialSqlServerCatalog`, `20261213000000_AddChildrenAndCatechists`, `20261214000000_AddIdentityRolePermissions`, `20261216000000_AddChildExcelImportReceipts` |
| Upgrade child count | 1 |
| Previous binary return total | 1 |
| Migration history unchanged | true |
| Benchmark isolated from Excel | true |
| Warm and measured GET | HTTP 200, then HTTP 200 |
| Response | 4,303,263 bytes, SHA-256 `B86261D3E91836DB94A17801E513002570A014BE743AB4119453A887544A82F1`, 3297 ms |
| Working set | Baseline 169,156,608. Peak 215,429,120. Delta 46,272,512. Below 134,217,728 |
| Cadence | 343 samples, target 10 ms, max gap 11.771 ms, within 25 ms |
| Stage | Peak 1 file and 4,303,263 bytes. Leftover stage files 0 |
| Ordered comparison | SQL 100001. Sheet rows 100004. Data rows 100001. Extra SQL 0. Mismatches 0. Layout rows 1, 2, 5. Contiguous data true. Projection digest `331C0BBE81F84924D7AC36141AE8E023F28F95CFE6AC89D53D30C10745234705` matches expected |

Historical working-set delta 40,157,184 remains comparison only. Historical workbook `40972` stays comparison only.

### Desktop Excel in that run

Both layouts downloaded HTTP 200. Basic blank 2241 bytes, SHA-256 `6F4DDFC2173DCC66867E8EB6A663AA7ABE3BE08DA341A55691768489CF1386A5`. Family blank 2287 bytes, SHA-256 `A15A6E55D3593AF5BFE5DAF72BCC80FF17B9B810FC19EA89E437AAB558DA1C7A`. The COM harness recorded `RuntimeException` HResult `-2146233087` for both layouts, `Reopened` false, and no stored children. That is a harness result. It is not a product open, save, preview, or confirm result.

## Recovered Excel recheck

Private result: `C:\Users\Admin\AppData\Local\EYMManagement\excel-r07-preparation\runs\20261217T012211Z\excel-recheck.json`. Same publish directory as above. `QaApproval` is false. Child count 0. Stored basic and family rows are empty, so preview and confirm did not run.

| Layout | Download | Blank | Excel version | Harness |
| --- | --- | ---: | --- | --- |
| basic | HTTP 200 | 2241 bytes, SHA-256 `E7763F11007FDFC45BAA78B6B55291F656AAF28E0F0691D1D1946189B5D65A9E` | 16.0, file format 51, columns 1–4 visible at width 17.22 | `RuntimeException`: method on a null-valued expression at `$sheet = $book.Worksheets.Item(1)`. `Reopened` false |
| family-details | HTTP 200 | 2287 bytes, SHA-256 `7283A5310E6FC0F5506076F637AB205338A41144173920ACAD148315EB2A14DD` | 16.0, file format null | Same null worksheet line. `Reopened` false |

`basic-saved.xlsx` is present in that run directory. The harness did not record a reopen, preview, or confirm for it. No family saved workbook is recorded in the JSON. The null worksheet is a PowerShell COM harness failure. It is not evidence that desktop Excel or the published API rejected the workbook.

## Still open before this follow-up

Exact desktop Excel open, edit, save, and reopen for both layouts, then separate product preview and confirm of those exact saved bytes, including stored date `2016-04-17` and the mapped family phone. Exclusive `FileStream` opened without `FileShare.Delete`, proving the aged stage file stays and is later recovered through the published API. Current source aggregate and both test locks rechecked against this checkout. These sections are appended below as they are measured.


## Isolated desktop Excel and published API recheck

Run `20261217T014032Z-isolated` completed with exit 0. It reused the published Release host at `runs/20261216T191748Z/publish-current` and started Kestrel from the new private run directory. Both SQL Server LocalDB databases had read-committed snapshot isolation enabled and were dropped after the run. The first isolated attempt (`20261217T013913Z-isolated`) saved and reopened both layouts but stopped before preview on a harness query that used `ChildId` for the SQL `Id` column. The final run corrected the query. [Private results](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/runs/20261217T014032Z-isolated/results.json)

Desktop Excel 16.0 build 10417 opened each HTTP 200 blank through its own Windows Script Host COM instance with alerts enabled and `xlNormalLoad`. Each instance saved format 51, closed the workbook, and reopened the saved copy read-only in normal mode. Mapped headings, visibility and widths were checked both times. The synthetic keys stayed blank and Excel read the DOB cells as dates with serial 42477 and format `yyyy-mm-dd`. Excel read `E6` as the literal string `+84991234567` with text format `@` and no formula. [Basic Excel log](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/runs/20261217T014032Z-isolated/basic-desktop.txt) · [Family Excel log](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/runs/20261217T014032Z-isolated/family-details-desktop.txt)

| Layout | Workbook evidence | Detailed preview (non-overwrite) | Confirm and independent SQL |
| --- | --- | --- | --- |
| `basic` | `Children`, row 3 headings. A–D visible, width 17.22 each. Date in `D4`. Blank 2,241 bytes, SHA-256 `059F4CBAE0BC9B67F10FA58A26FDE6D2E85C455DB1A2E97DFE62A8606B035648`. Saved 8,673 bytes, SHA-256 `0E52DF1A4C1CE4A87A1BD23ECDDD7022D60269779FD498D39E3FEB825B25FA24`. | HTTP 200, valid and complete, 1 create, 0 errors, empty detailed errors array. Child count 0 before and after. Child rows and receipt count identical. | HTTP 200, 1 created. SQL found exactly one matching row with DOB `2016-04-17` and NULL parent phone. Total children 1. |
| `family-details` | `Family Details`, row 5 headings. A–F visible, width 17.36 each. Date in `D6`, phone in mapped `E6`. Blank 2,287 bytes, SHA-256 `E565B01353C11DFFE12DE81F1F932532086C955D9545A44064DA22E250FDF531`. Saved 8,743 bytes, SHA-256 `B491687E47AED2D1099A4138A8C1FFD698E765EA708F0B6590087C413E0BE9A4`. | HTTP 200, valid and complete, 1 create, 0 errors, empty detailed errors array. Child count 1 before and after. Child rows and receipt count identical. | HTTP 200, 1 created. SQL found exactly one matching row with DOB `2016-04-17` and parent phone `+84991234567`. Total children 2. |

Preview and confirm received the same byte array read from each reopened Excel-saved file. Each file still matched its upload SHA-256 after confirm. The blank and saved files are retained in the private run directory.

### Failed deletion and same-host recovery

On a separate published Kestrel instance and private workspace root, a warm roster export returned HTTP 200 with a ZIP. The probe then created a held stage and an unlocked control stage aged 25 hours, plus one fresh unlocked stage. The held stage used an exclusive Windows `FileStream` with `FileShare.None`. A direct deletion control on that fixture returned Windows error 32 (`ERROR_SHARING_VIOLATION`).

| API operation | Result | Stage files after response |
| --- | --- | --- |
| Roster GET while the handle was open | HTTP 200, 2,287-byte ZIP. The aged unlocked control was deleted. The held stage and fresh control remained. | `fresh-control.stage`, `held.stage` |
| Roster GET after releasing the handle, on the same host and root | HTTP 200, 2,287-byte ZIP. The previously held stage was deleted. The fresh control remained. | `fresh-control.stage` |

The held stage SHA-256 was `5BB6C880CE95C663B7EECFC003FDD9E2A671469BD069114F1D515EEA08CF0F3D` before holding it and after releasing the handle, immediately before the retry. Both API calls exercised normal pre-create recovery, and neither left an output stage. The published host recorded all three successful roster requests and emitted zero workspace warning lines. The request logs contained no private fixture path, filename or contents. The Windows error is from the independent deletion control, and API recovery is evidenced by the filesystem transitions. [Sanitized host log](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/runs/20261217T014032Z-isolated/retained.out.log.sanitized.txt)

### Scope and lock integrity

The runner matched all 67 authorized paths in Tasks to the after-state manifest and independently checked each file's SHA-256 before and after. Manifest SHA-256 `B5900789A4AB250357887DF32121500E136C04DF65C4CEBC951EEBEFC815F718`. Recorded tested snapshot `D0468F4D655B3E19F6F11AA6A067A8872CF8B688E4576B36BA2FF123901D737C`. The staged source aggregate both times was `9284F2F7E3232303814C3C0144A74A1BCEEDB992BF7EC5C4B15484A079F1061C`, matching the recovered published-host run. The published API executable SHA-256 remained `F0B8A0FEF38B753D96E2D61362ECDAF6976085D865A9C26738A1F057180B6145`. The four application assembly hashes also matched before and after.

| `CheckTestLock` | Exit before / after | Reviewed digest |
| --- | --- | --- |
| `excel-import-export` | 0 / 0 | `7450DD1DDCCCC65BB0688F32BE893DCE248972AAD5CAC538DCF6C925826F5185` |
| `jwt-identity` | 0 / 0 | `8BD58DED2FD21B9F884263CADDE010939D77B3B20689068B25D1E9B7D67F99E3` |

The existing benchmark evidence above remains the measurement of record. This run supplied the pending desktop, API persistence and failed-deletion recovery evidence for the coordinator's release review. It did not record an approval or advance the workflow.

