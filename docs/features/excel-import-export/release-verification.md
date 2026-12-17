# E09 release verification

Read-only Stage 7 operator checks for the staged Excel import and export candidate. Probe files stay under `C:\Users\Admin\AppData\Local\Temp\eym-e09-release-ace2d3ab2abe`. The published processes use that directory as their working directory, outside the checkout. Secrets stay in process environment variables and are not written here. Earlier probes published outside the checkout. One stopped while a host log was still open (`C:\Users\Admin\AppData\Local\Temp\eym-e09-release-af2eda91c24d`). The next one crashed when a PowerShell event handler read host output (`C:\Users\Admin\AppData\Local\Temp\eym-e09-release-ee19f91235c6`). This run copies host output with a native reader. A prior run reached Excel save and then stopped because a positional null shifted the preview media type into the byte-array parameter. The preview call now uses named parameters. Desktop Excel did open, edit, and save the basic blank in the crashed run: version 16.0, header `Child ID`, saved workbook 8657 bytes.
## Locks and after-state manifest before probes

PowerShell 7.6.11 at `C:\Users\Admin\AppData\Local\Temp\eym-catalog-workflow-pwsh-7.6.11\pwsh.exe` ran the workflow checks from `C:\Users\Admin\AppData\Local\Temp\eym-e09-release-ace2d3ab2abe`.

| Check | Exit | Output |
| --- | ---: | --- |
| CheckApprovals | 0 | CheckApprovals passed for excel-import-export. |
| CheckTestLock | 0 | CheckTestLock passed for excel-import-export. |

After-state manifest `after-state-round-1.manifest.json`: 67 matching, 0 different, 0 absent.

~~~

~~~
## Release publish from an unrelated directory

SDK 10.0.405. Both publishes were started with working directory `C:\Users\Admin\AppData\Local\Temp\eym-e09-release-ace2d3ab2abe`.

| Publish | Exit | Output under checkout |
| --- | ---: | --- |
| Current candidate | 0 | False |
| Previous JWT tree | 0 | False |

Current output: `C:\Users\Admin\AppData\Local\Temp\eym-e09-release-ace2d3ab2abe\publish-current`. Previous output: `C:\Users\Admin\AppData\Local\Temp\eym-e09-release-ace2d3ab2abe\publish-previous`.
Embedded resource strings in `EYMManagement.Infrastructure.dll`: EYMManagement.ChildExport.names.xml, EYMManagement.ChildExport.roster.xml, EYMManagement.ChildExport.schema.xsd, EYMManagement.ChildImport.basic.xml, EYMManagement.ChildImport.family-details.xml, EYMManagement.ChildImport.schema.xsd.
Missing expected names: none.
New `obj` directories under `src` after publish: none.
Source file count before probes: 156. Aggregate SHA-256: BADE77EF9818DFBADA6082670A2376F5DB3187ABF0ABCCB8C5A300DC40D25621.
## Previous binary on a fresh database, then current upgrade

Previous fresh ready: True. Login HTTP 200. Create HTTP 201. Paged HTTP 200, total 1. Working directory under checkout: False. Exit .
Previous log tail:

~~~

~~~

Current upgrade ready: True. Login HTTP 200. Preserved given name: E09GIV. Surname: E09SUR. Admin import-template HTTP 403. Working directory under checkout: False.
Migrations: 20261211000000_InitialSqlServerCatalog, 20261213000000_AddChildrenAndCatechists, 20261214000000_AddIdentityRolePermissions, 20261216000000_AddChildExcelImportReceipts.
Upgrade log tail:

~~~

~~~
## Desktop Excel open, edit, save, and preview

Excel COM opened each downloaded blank, edited one data row, and saved workbook format 51. The published host then previewed those saved bytes.

- basic: download HTTP 200, 2226 bytes; Excel exit 0, version 16.0, header `Child ID`, saved 8658 bytes, error ; preview HTTP 422, valid False, mode non-overwrite, summary {"creates":0,"updates":0,"skips":0,"errors":1,"countsComplete":true}, errors 
- family-details: download HTTP 200, 2270 bytes; Excel exit 1, version 16.0, header ``, saved 0 bytes, error Call was rejected by callee. (Exception from HRESULT: 0x80010001 (RPC_E_CALL_REJECTED)); preview HTTP , valid , mode , summary , errors 
## 100,000-row roster export

Template `roster` (header row 5). One `GET /api/catalog/children/export/templates/roster/workbook` on the published host. Synthetic rows are `CreatedBy = e09-probe`. Data rows are worksheet `<row r>` values greater than 5.

| Measure | Value |
| --- | --- |
| HTTP status | 200 |
| Elapsed ms | 1899 |
| File bytes | 4531526 |
| SQL Children count | 100001 |
| Synthetic probe rows | 100000 |
| Worksheet row elements | 100004 |
| Data rows (r greater than 5) | 100001 |
| Maximum row number | 100006 |
| Baseline working set | 176799744 |
| Peak working set | 325361664 |
| Incremental working set | 148561920 (141.68 MiB) |
| Below 128 MiB | False |
| Samples | 14 |
| Peak temp files | 0 |
| Peak temp bytes | 0 |
| Temp files after | none |
| Host still running | True |
| Seed error |  |
| Download error |  |
| Sheet error |  |

The first sheet scan looked for unprefixed `row` tags and counted nothing. The worksheet uses the `x` prefix. A second stream count, keeping each `<x:row` tag intact, found 100004 row elements. Rows 1, 2, and 5 are outside the data region. Data rows 6 through 100006 are contiguous: 100001 rows, equal to the SQL count. That is the 100000 synthetic rows plus the one child created by the previous binary. No row number in that range is missing.
Response error text:

~~~

~~~

Workbook part:

~~~
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Children Roster" sheetId="1" r:id="rId1"/></sheets>
</workbook>
~~~
## Previous JWT binary against the upgraded database

Ready: True. Login HTTP 200. Paged HTTP 200, total 100001. Preserved given name: E09GIV. Under checkout: False. Exit . Note: .
Migrations after the previous start: 20261211000000_InitialSqlServerCatalog, 20261213000000_AddChildrenAndCatechists, 20261214000000_AddIdentityRolePermissions, 20261216000000_AddChildExcelImportReceipts.
History before that start: 20261211000000_InitialSqlServerCatalog, 20261213000000_AddChildrenAndCatechists, 20261214000000_AddIdentityRolePermissions, 20261216000000_AddChildExcelImportReceipts.
Log tail:

~~~

~~~
## Locks, manifest, and source after probes

| Check | Exit | Output |
| --- | ---: | --- |
| CheckApprovals | 0 | CheckApprovals passed for excel-import-export. |
| CheckTestLock | 0 | CheckTestLock passed for excel-import-export. |

After-state manifest: 67 matching, 0 different, 0 absent.

~~~

~~~

Application source aggregate before: BADE77EF9818DFBADA6082670A2376F5DB3187ABF0ABCCB8C5A300DC40D25621 (156 files).
Application source aggregate after: BADE77EF9818DFBADA6082670A2376F5DB3187ABF0ABCCB8C5A300DC40D25621 (156 files).
Aggregates match: True.
Database dropped: True. Drop error: .
Disposable database name prefix: EYMCatalogE09.

## Outcome

| Check | Result |
| --- | --- |
| QA approvals and test lock, before and after | Passed. Exit 0. |
| After-state manifest | 67 of 67 paths match before and after. |
| Application source | 156 files, aggregate `BADE77EF9818DFBADA6082670A2376F5DB3187ABF0ABCCB8C5A300DC40D25621`, unchanged. |
| Release publish from an unrelated directory | Both trees exit 0. Output is outside the checkout. All six embedded template resources are present. No new `obj` directory under `src`. |
| Previous binary, fresh database | Ready. Login 200. Create 201. Paged total 1. |
| Current binary upgrades that database | Ready. Login 200. Child `E09GIV` / `E09SUR` preserved. Migration `20261216000000_AddChildExcelImportReceipts` applied. Administrator without the import grant receives 403. |
| Previous binary on the upgraded database | Ready. Login 200. Paged total 100001. The same child is preserved. Migration history is unchanged. |
| Roster export of 100000 synthetic rows | HTTP 200 in 1899 ms, 4,531,526 bytes. SQL count 100001. Data rows 100001. |
| Incremental working set | 148,561,920 bytes, 141.68 MiB, above the 128 MiB ceiling. The warm baseline was 176,799,744 bytes and the first sample was 176,803,840 bytes. The peak, 325,361,664 bytes, occurred while that export was running. |
| Export temp files | The host temp directory stayed empty during the 14 samples and after the response. |
| Basic blank in desktop Excel | Open, edit, and save succeeded. Excel 16.0 read `Child ID` and wrote 8,658 bytes. The original summary preview was HTTP 422 with one error. A later detailed preview of that same saved file, on the same published build and a new disposable database, returned HTTP 422 `invalid_cell` at row 4 column D. The saved cell is a numeric value `40972`. |
| Family-details blank in desktop Excel | The first attempt returned `RPC_E_CALL_REJECTED` while Excel was still busy. The retry opened the blank, read `Surname and middle name`, and saved 8,719 bytes. Detailed preview of that saved file on the same later host returned HTTP 422 `invalid_cell` at row 6 column D. The saved cell is the same numeric value `40972`. |
| Host logs | The captured logs contain route templates, status codes, durations, and trace ids. They do not contain the synthetic names or credential material. |
| Disposable database | Dropped. |

The 128 MiB incremental working-set ceiling was not met. The Excel-saved date cells were not accepted by preview. Those results need a Plan decision before any production change. No application or test file was edited.
