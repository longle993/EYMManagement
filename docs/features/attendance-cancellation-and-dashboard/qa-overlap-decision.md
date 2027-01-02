Status: PASS

# Stage 6 QA decision for CVG-LOCK-01

Hard / Codex / independent qa-test-engineer. Approver context `/root/qa_test_engineer_overlap`. Coordinator and test amendment context `052ab26b-a942-4a71-b6b8-f2ca3712de47`. Converge round 1 reviewer context `mcp:launch:c9f373ef93d94b3c92bbf6ed41a33e85ff3e4a24c9ad180347ca3512fe89ed53`.

**Approved for replacement at the six exact digests below.** PowerShell 7 `PreviewTests` reproduced each digest in the primary checkout and the tested mirror with `qa-overlap-evidence.md`. This confirms the current approvals, test inputs, scope and evidence for each owner. I independently verified all 53 manifest paths in both checkouts and all prior lock and execution log fingerprints listed in the evidence. The saved test state is:

Workflow-Snapshot-SHA256: D8CCD3685E1FCE62BF3BE13A4C75B70EBC8077056C2B65F643225DC006041364

| Owner | Verdict and exact candidate digest | Protected inputs, prior to current | Actual executed evidence, exit 0 |
| --- | --- | --- | --- |
| account-catechist-and-year-access | APPROVED `C1770B22A486570048A662879ACD36591C68C62D97E6887DAEE7509A2F9DB5BC` | 58 to 62 | Full API, 865 passed |
| jwt-identity | APPROVED `849B919AEF677B7415E5B9F6381BC637D9AF5EE0E285BD2750FD9085C08FC8C9` | 50 to 54 | Owner filter, 176 passed |
| catalog-excel-openapi-followup | APPROVED `9A76EA32BCE219BF5E6E1364587FD0BF3EC61B31BFBB16A722E75F31E12A5531` | 50 to 54 | Two named OpenAPI contract tests, 2 passed |
| excel-import-export | APPROVED `FE1F6084FF4C391FB9644900AC5B65127ECE01168EC70C9F6112F02DBA8F9448` | 50 to 54 | Owner filter, 279 passed |
| catechist-attendance | APPROVED `6D0B3E9FE7FD4C958DAFBEB4775D64384F455C80519578025F30195F2B23F354` | 50 to 54 | Full API, 865 passed |
| catechist-classroom-excel | APPROVED `C4F7E43E9F8285FAA3E6F72A1390D4894F7250CAC5BABB53AF1F7DA781F8E520` | 50 to 54 | Owner filter, 44 passed |

## Scope and test behavior

- The six candidates retain their exact commands and configured scope roots. The account owner protects `Directory.Build.props`, `global.json` and the API test project directory. The other five protect `global.json`, the API test project file and its Acceptance directory. Each candidate retains the original file membership and includes four already present Backend Operations tests inside the protected roots. Their fingerprints also match the Backend Operations owner lock.
- Each candidate replaces 16 existing fingerprints. Fifteen are outside the approved feature snapshot and predate the cutoff amendment. They cover existing migration, persistence, attendance persistence and workbook tests. The full API run covers this pre-existing drift and the four newly enumerated tests. The four saved filtered runs use the exact original selectors.
- The only changed fingerprint shared with the approved feature diff is `tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs`. The captured original matches all six prior lock fingerprints at `8F77931D0698C3DFC25AEE9D60BEF4CE6A6BEC2D227910D230B521CAB6FDF446`. Its final bytes match `62F467F824D3356CCD7967BF7D496ED298ECB296769C081C92D309B4171C6C81`. The test still checks protection while attendance exists and successful cancellation after attendance is cleared. Its final scenario advances to the persisted ending time and checks HTTP 409 `lesson_schedule_ended`.
- Both unfiltered owners specify `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`. The byte-matching reporting and QR runners invoke that command as the first nested QR suite and stop on nonzero status. The aggregate log records 865 passed with zero failed and skipped, nested exit 0 and final exit 0. The four filtered logs each record the exact configured command, the verified snapshot digest and exit 0 with zero failed and skipped.

## Frozen references

- `qa-overlap-evidence.md` SHA-256 `19FA376858D81F0181A75F597D30220DA64E174E65FF2455BFF4DE5F38BA7FF6`.
- `qa-overlap-candidates.json` SHA-256 `E5C653E81AD81B95E59C041FA8BE84A7016C83AD0E6C003F8B0DBACA1C53BE42`.
- `converge-round-1.md` SHA-256 `5652997D9C05B547D5DBD4281FD9261310D8DF0E4270CE87CFFEBEE518EC491A`.
- `aggregate-test-output.log` SHA-256 `BA6763C09447276FD826710C2B90B41825B7B1EA266F0C23D63B67C47197A391`.
- `owner-test-output-jwt-identity.log` SHA-256 `64709DDB3E83D0C18BFE20452BCD81A2287AAF00E48886FCF18E7222E267FA0B`.
- `owner-test-output-catalog-excel-openapi-followup.log` SHA-256 `8007C7646283D7769498E3263E5D97D3C26EE57454FDD813F0C38F77F83462AE`.
- `owner-test-output-excel-import-export.log` SHA-256 `6BB3245731ED4B3F90A4778C4E0D79C0BF0C138D2D63F7A3475C1CE90519EFD1`.
- `owner-test-output-catechist-classroom-excel.log` SHA-256 `9AA0DA5C1D989604CC390043EE16E89B2218C945E96FAF48F95DB1D5AB1FA194`.

No Stage 6 blocker remains for these exact candidates. The coordinator can now record the replacements with their reasons and history, verify `CheckTestLock` for the affected owners, and return CVG-LOCK-01 to independent Converge. This decision uses the preserved test executions and approves the six enumerated baselines.
