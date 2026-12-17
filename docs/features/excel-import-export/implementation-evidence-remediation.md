# Excel remediation implementation evidence

Stage 7 implementation in the isolated worktree. The approved Plan digest remains `90A400ECE48F3D6902AE405F84F222BDA547A09BDAB21AA0BD6ECF12620E3F8B`. The approved Excel lock digest remains `58B7B7B7017D1790CFFBC7F801FEEFAF6DC0F1985DD126B04496FC6989981569`. No test, fixture, approval, lock, or phase file was intentionally edited. The predecessor evidence files are unchanged.

## What the authorized paths now do

Import reads `EYM/child-import/2` and classifies date formats by the existing allowlist after one backslash that sits immediately before `-` or `/`. Excel 1900 serials 1 through 59 use the 1900 calendar, serial 60 is rejected, and out-of-range values are rejected before a date is constructed. Typed `t="d"` values are a distinct cell kind. Only an exact date or offsetless midnight, including `.000`, becomes a date of birth. Those cells are not headings, keys, or text fields.

Blank and export columns use a positive width and `customWidth`, with no hidden flag. Title and subtitle sit on the leftmost mapped column. Export dates before 1900-03-01 use the inverse 1900 serial, and earlier dates stay ISO text.

One workspace admits two operations, stages import bytes to a private `*.stage` file, and charges quota before each extending write. The API starts the 60-second budget before the first body read, disposes the staged input before the JSON result, and keeps the admission until the response completes. Confirm checks expiry and the staged digest before the workbook reader, then checks expiry again inside the writer transaction. Export reads one ordered SQL projection and writes a forward ZIP. The fixed blank is the only workbook still built in memory.

## Commands

| Command | Exit | Result |
| --- | ---: | --- |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | 1 | Passed 651, failed 5, skipped 0, total 656. Log: `.artifacts/excel-remediation-stage7-full.log` |
| Same filter for the four load failures, run again alone | 0 | Passed 122, failed 0, skipped 0, total 122 |
| `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` | 0 | Passed 18, failed 0, skipped 0, total 18 |
| `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api` | 0 | No changes have been made to the model since the last migration. |
| `dotnet list src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj package --vulnerable --include-transitive` | 0 | No vulnerable packages given the current sources. |
| CheckApprovals for `excel-import-export` before and after | 0 | Passed both times. |
| CheckTestLock for `excel-import-export` before edits | 0 | Passed. |
| CheckTestLock after the suite | 1 | `Locked test scope or content changed.` |
| CheckTestLock after restoring the drifted export test | 0 | Passed. |

SDK 10.0.405. Portable PowerShell 7.6.11 at `%TEMP%\eym-catalog-workflow-pwsh-7.6.11\pwsh.exe`.

The four failures that passed alone were host-startup or connection failures under the full parallel run: catechist `dob-null`, assignment `catechist-missing`, academic-year overlap, and the fixed 5 MiB Kestrel case. They are not reproduced in isolation.

## Locked test that still fails

`Export_deadline_and_copy_fault_release_without_an_appended_problem(pre-start)` returns `503 excel_busy` and `AssertProblemAsync` accepts that problem. The same test then calls `ReadAsStringAsync` and `ReadAsByteArrayAsync` on the response from `HttpCompletionOption.ResponseHeadersRead`. That HTTP stream cannot be read again. The test file is inside the approved lock, so it was not changed. The copy-deadline and copy-fault cases in the same theory passed.

## Test file restored

After the suite, `tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs` no longer matched the lock. Its bytes were restored from `.artifacts/excel-remediation-replacement-candidate/prior/tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs`, SHA-256 `F7F837F90159737B0ED62B3481F490DEFC06011EF676B096D59A45531B37F815`. The 656-case command was not repeated after that restore. The pre-start stack matches this locked file.

## Source fingerprints

| Path | SHA-256 |
| --- | --- |
| `src/EYMManagement.Api/Catalog/Children/Export/ExportEndpoints.cs` | `7B530A4851503CA60FB78AF86E0F47B239E0AA767E308FE3497160602E28BC6E` |
| `src/EYMManagement.Api/Catalog/Children/Import/ImportEndpoints.cs` | `EE93FAB76D9E1F0DE94AA0B36054B895A840ED019131FBBD779EC6BD67E27F74` |
| `src/EYMManagement.Api/Catalog/Children/Import/ImportRequests.cs` | `3582CAC7712EF78C425A230B62BBDDA438E5EDC2359539610E44C5E456DAF920` |
| `src/EYMManagement.Api/README.md` | `1469155DD19A3D0D14340EA7068AC2CCA5FCD746FE5938E3BF3D05C4CAEDA7FA` |
| `src/EYMManagement.Application/Catalog/Children/Export/ChildExportSelection.cs` | `E5DDFDE58B98009818A542F004A35FAFFF19825C25DDCE2B4542E3B2A4F366F5` |
| `src/EYMManagement.Application/Catalog/Children/Export/ChildExportWorkbook.cs` | `87AFE4574DD425DA50B85C43C43526134E8C97F951F8D8951BBF4F170D4263B2` |
| `src/EYMManagement.Application/Catalog/Children/Import/ChildImportConfirm.cs` | `41DC639ABC446FB14FBD6B3E5362FC793341C096A8DA9E3DB58ADBCF8A8285D2` |
| `src/EYMManagement.Application/Catalog/Children/Import/ChildImportPlanner.cs` | `6B2032839B4EF66B9F35EC21292B4ECA22BDE515413811190DB4A8BA75C79AA8` |
| `src/EYMManagement.Application/Catalog/Children/Import/ChildImportPreview.cs` | `CD752F5612B32F8838E80E0F696DD5FD27BD44F797F0BCE77A2346558860B8F5` |
| `src/EYMManagement.Application/Catalog/Children/Import/ChildImportWorkbookContracts.cs` | `1EDDF178EB6914446E8322B7AA969673013A0F1868F2E509F8FB109D117E6F69` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Export/ChildExportReader.cs` | `78C254E37EBA97B95CF534FB00CD862ED772FD7E2CCE9086076A71715270B9E8` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Export/ChildExportWorkbookWriter.cs` | `50AD6CA731BA0C1AAB0B6EDDBAE2AC7645A04EB87DA2688780803590725AF9EE` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportBlankWriter.cs` | `5866F36AB510A0B93CA9FA658576BCA6E416E0F4621F62815F2CAA8775122FE9` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportPackagePreflight.cs` | `B528E800711F3364D111A8C655D1E9790FE702EE4C8BB93DC859797CAEBCF4FA` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportTemplateCatalog.cs` | `9DF5C1E761E8201C1C34A8A83056431E6454F3A0F5670627A118133E79961790` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportWorkbookReader.cs` | `AA41C5B8335FEFC516B7DE632944ACFD248B245C576AC7CEE7F37A35745F749E` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Workbook/WorkbookPackageProfile.cs` | `450AC7522EB1ABE61D34D5B55A7483BBA8D25992F121BD6843DFF086EAAFAA35` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Workbook/WorkbookStyles.cs` | `7D89F7E1FCD86D8BAE8085AFF35A0D408097A5A4B491E3A5EF52257BE30A491B` |
| `src/EYMManagement.Infrastructure/Catalog/Children/Workbook/WorkbookWorkspace.cs` | `C4AF794415258B033381937775FFF095C37D34341F00E20EC0EB8F4A1D6BACB7` |
| `src/EYMManagement.Infrastructure/DependencyInjection.cs` | `62C5F4D81BDEA0C2A63AF39AF44F88D010218BD8DD9B37F7E07B792F423DC804` |

`WorkbookPackageProfile.cs` and `ImportRequests.cs` were not behaviorally rewritten. Their hashes are recorded because they are in the authorized set.
