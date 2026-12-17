# R07 published Release verification for Converge corrections

## Frozen candidate and publication

The 67-path final manifest has SHA-256 `58368AAD9498146DAD502118D5549E6EA0E48EA1A7B1D07E2B94E8BF95EAEEEE`. Stage 7 recorded the exact locked VSTest run at 682 passed, 0 failed, and 0 skipped. Its before and after inventories both have SHA-256 `E45E2290983783D24356FB67BB716318C65D91BE1FC923C8836A9CD877AA9633`. [Implementation evidence](implementation-evidence-converge-corrections.md) · [Exact runner output](../../../.artifacts/excel-converge-corrections-stage7/full-results.log)

The published verification retry rebuilt Release using SDK 10.0.405, with working directory, build intermediates and output in the owned private run `r07-final-20261217T112218Z`. Publish exited 0. The staged JWT lock had initially awaited its owning QA. During this retry, the staged lock recorded the owning QA's explicit successor approval. Both staged approvals and both lock checks then passed. The JWT lock was the only live difference from the exact runner inventory. All 67 manifest paths and every other exact runner input matched. [Owning JWT QA decision](../jwt-identity/test-qa-review-excel-converge-successor.md) [Private publish log](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/publish.log)


## Desktop Excel and import persistence

The first published probe confirmed both layouts on desktop Excel 16.0 build 10417 with format 51 and normal load. Excel reopened both saved files with the mapped headings, positive column widths and visible columns intact. Basic A–D measured 17.22 and Family Details A–F measured 17.36. DOB was a true Excel date with serial 42477. Family Details retained the mapped E6 phone as literal text with no formula.

| Layout | Download / preview / confirm | Preview | Independent SQL after confirm |
| --- | --- | --- | --- |
| Basic | 200 / 200 / 200 | One create, zero errors, detailed empty error array, complete counts, child and receipt state unchanged | Exactly one new row, DOB 2016-04-17, NULL parent phone |
| Family Details | 200 / 200 / 200 | One create, zero errors, detailed empty error array, complete counts, child and receipt state unchanged | Exactly one new row, DOB 2016-04-17, parent phone +84991234567 |

Each preview and confirm used the same byte array from the corresponding Excel-saved file. The files still matched their upload hashes after confirm. [First probe and workbook hashes](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/first-probe/results.json)

The first probe also observed the expected default-root HTTP 503 with `storage_busy` on overlap, a successful HTTP 200 on an independent root, and retention across restart. Its recovery assertions used fixtures created or backdated after the relevant host bound the root. The final candidate captures stage inventory and recovery deadlines at bind time, so those observations did not establish aged-stage recovery. The verified archive preserves this attempt. The retry places the aged fixtures before the corresponding bind.

## Workspace ownership and recovery

The published host created the same deployment-specific default root across restarts. The root had protected ACL inheritance and one access rule. While the first host owned the root, a second process using the same default returned HTTP 503 `storage_busy`. A process using a different configured root returned HTTP 200 and cleaned its output. A fresh stage retained its SHA-256 across restart. A subsequent restart inventoried the stage with an abandonment timestamp 25 hours old and removed it on the next HTTP 200 export. The default root then had zero stage files.

In the separate configured-root test, a direct delete under `FileShare.None` returned Windows error 32. The first export returned HTTP 200, removed the unlocked aged control, and preserved the held and fresh files. After releasing the handle, the retained stage still matched its original SHA-256. The same host's next HTTP 200 export removed that stage. Only the fresh control remained. [Ownership and recovery observations](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/results.json)

The exact candidate's recorded pagination suite passed 18 of 18 and EF model parity found no pending changes. The private Infrastructure advisory scan exited 0 and NuGet reported zero vulnerable direct or transitive packages from the configured sources. The Release inventory found all six embedded template and schema resources. [Pagination output](../../../.artifacts/excel-converge-corrections-stage7/pagination-results.log) · [EF output](../../../.artifacts/excel-converge-corrections-stage7/ef-results.log) · [Advisory output](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/advisories.log)

## Ordered 100,001-row roster export

The published Release host warmed the roster endpoint on the one child created by the prior JWT binary. The probe then seeded 100,000 deterministic children outside measurement, with repeated sort keys, varied GUIDs and dates, and populated saint and phone fields. The server was allowed to settle with no forced GC. A separate client streamed one measured authorized GET to disk. An independent, namespace-aware forward scan compared every mapped cell to the ordered SQL projection.

| Measure | Observed |
| --- | --- |
| Warm / measured GET | HTTP 200 / 200 |
| Response | 4,303,261 bytes in 3,593 ms |
| Server working set | Baseline 156,090,368 B, peak 194,154,496 B, delta **38,064,128 B** against a strict 134,217,728 B limit |
| Cadence | 375 samples, 10 ms target, 11.547 ms maximum gap |
| Temporary stage | Peak one file, 4,303,261 bytes, zero remaining after response |
| Ordered comparison | 100,001 SQL and workbook data rows, contiguous rows 6–100006, 100,004 total worksheet rows, layout rows 1, 2 and 5, zero mismatches or extra SQL rows |
| SHA-256 | Workbook `5B7EC034A16BE0A9F128780C49D858B615B040DA4C5D4CB9449D58140E47B111`. SQL and workbook projection digests both `99974E5730553EC8BB111DE54DC22A6CAB999B80030060B2FCD9C447EA361207`. |

[Private results and Excel hashes](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/results.json) · [Raw cadence and stage samples](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/samples.json) · [Ordered comparison](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/comparison.json)

## Prior JWT migration and log controls

The prior JWT binary created the synthetic sentinel with HTTP 201 on fresh LocalDB. The current Release host applied `20261216000000_AddChildExcelImportReceipts` after the three existing migrations. The prior binary then opened the upgraded database and returned HTTP 200 with one child and the same four migration history entries. A dedicated identity recheck used direct SQL to verify the same GUID, names, DOB `2012-03-04` and NULL phone at all three points. That recheck replaced the benchmark harness's inherited SQL result wrapper, which had returned an empty sentinel lookup despite the child counts and migration history passing. The full export comparison used a separate streaming SQL reader. [Direct SQL migration recheck](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/jwt-identity-recheck/results.json)

An Administrator without the workbook grants received HTTP 403 on import and export. Both explicitly granted operator requests returned HTTP 200. The raw host-log scans found no matching generated credentials, bearer or preview tokens, synthetic data markers, or private stage path markers. The runners stopped their own API processes, removed their owned workspace roots and dropped their disposable LocalDB databases. The desktop run preserved preexisting Excel processes and left no new Excel process. [Published probe results](C:/Users/Admin/AppData/Local/EYMManagement/excel-r07-preparation/r07-final-20261217T112218Z/results.json)

The before and after verifiers agreed on the frozen manifest, source aggregate `B11CA69989D4EAFC65C6587F0D138E86142C1937A9EADAEAFC34B7130AEE27A9`, and all published application binary hashes. Both staged approvals and both locks passed before and after. The Excel lock remains at reviewed digest `54323F3DAAC6DD3F47BBD03C097C7807D858B809C47FB35C40B1442CB4746D77`. Owning JWT QA approved staged successor digest `01A71A8262093FC48731C45ED5DB04A19669BC73E591C012E7DC1578E358CC0F`. R07 verification passed. The findings are ready for independent Converge.
