# Implementation evidence for identity and role permissions, round 3

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Plan](plan.en.md) · [Tasks](tasks.md) · [Test lock](test-lock.json) · [Round 2 evidence](implementation-evidence-round-2.md) · [Converge round 2](converge-round-2.md)

Profile `spec-driven-workflow-mixed`. Stage 7 correction for CONV-04 in the shared checkout. Cursor Grok 4.7 Medium. Git HEAD `6a6369124625cf52ec6993b0f51e0885b71cba69`. No commit, no push, and no pull request.

**Status.** Green for another Converge pass. The locked command exits 0 with 465 passed, 0 failed, and 0 skipped. Approvals, the test lock, tests, and earlier evidence were not edited.

## Correction

Only CONV-04.

`AccessAuthorization.ValidateEndpoints` still throws `InvalidOperationException` when route registration is rejected. `Program` now catches that exception at the existing call. It writes one fixed line to standard error and returns 1 before `app.Run()`. The catch does not read the exception message or stack. The database initialization catch is unchanged and remains the path for bootstrap and SQL failures.

```text
Route authorization registration failed. Check endpoint authorization metadata before starting the service.
```

The only production diff against the frozen round 2 `Program.cs` is that catch. `git diff --no-index` compared `.artifacts/identity-role-permissions/converge-round-2/src/EYMManagement.Api/Program.cs` with `src/EYMManagement.Api/Program.cs`.

## Checks

PowerShell 7.6.11 at `C:\Users\Admin\AppData\Local\Temp\eym-catalog-workflow-pwsh-7.6.11\pwsh.exe`. .NET SDK **10.0.405**.

| Check | When | Exit |
| --- | --- | --- |
| `Verify-Workflow.ps1 CheckApprovals identity-role-permissions` | Before the production edit | 0. `CheckApprovals passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckTestLock identity-role-permissions` | Before the production edit | 0. `CheckTestLock passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckApprovals identity-role-permissions` | After the production edit, before the locked suite | 0. `CheckApprovals passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckTestLock identity-role-permissions` | After the production edit, before the locked suite | 0. `CheckTestLock passed for identity-role-permissions.` |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | After the production edit | 0. `Passed! - Failed: 0, Passed: 465, Skipped: 0, Total: 465, Duration: 8 m 41 s` |
| `Verify-Workflow.ps1 CheckTestLock identity-role-permissions` | After the green suite | 0. `CheckTestLock passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckApprovals identity-role-permissions` | After the green suite | 0. `CheckApprovals passed for identity-role-permissions.` |

The EF model and migration files were not modified, so `has-pending-model-changes` was not re-run.

Wall time of the locked command, including the up-to-date restore and build, was 8 minutes 57 seconds. The command ran from the project root against the `Program.cs` hash below. The test build of `EYMManagement.Api.dll` contains the fixed diagnostic and does not contain `registration-guard-probe`.

## Focused startup verification

Both failure runs used a temporary anonymous `GET /api/catalog/registration-guard-probe` mapped in `Program` before `ValidateEndpoints`. That route was compiled only into a throwaway Release executable. It is absent from the restored source and from the debug assembly the locked suite ran. Each run used a new `EYMCatalogTest_` LocalDB database, `ASPNETCORE_ENVIRONMENT=Production`, and integrated security. The fixture database was dropped after the run. Credentials are omitted.

The unpatched entry point was the round 2 `Program.cs` plus that temporary route. The process target was `http://127.0.0.1:51991`. Exit **-532462766**. It did not accept a TCP connection. Standard output was empty. Standard error was the host's unhandled exception. The database initialization message was absent, so the throw happened after that catch.

```text
Unhandled exception. System.InvalidOperationException: A protected route cannot allow anonymous access.
   at EYMManagement.Api.Security.AccessAuthorization.ValidateEndpoints(IEnumerable`1 sources) in D:\LongLe\Code\EYMManagement\src\EYMManagement.Api\Security\AccessAuthorization.cs:line 59
   at Program.<Main>$(String[] args) in D:\LongLe\Code\EYMManagement\src\EYMManagement.Api\Program.cs:line 87
   at Program.<Main>(String[] args)
```

The patched entry point used the same temporary route. The Release executable contained both `registration-guard-probe` and the fixed diagnostic. The process target was `http://127.0.0.1:5088`. Exit **1**. Elapsed **00:00:08.9342725**. It did not accept a TCP connection. Standard output was empty. Standard error was exactly the fixed line, with no exception type, exception message, stack frame, source path, or probe route.

```text
Route authorization registration failed. Check endpoint authorization metadata before starting the service.
```

A third Release executable contained the fixed diagnostic and did not contain the probe. With the shipped routes, it accepted a TCP connection on `http://127.0.0.1:5088` after **00:00:12.0380483**. Standard error was empty. The process was then stopped, and the fixture database was dropped.

## Unchanged records

These hashes match the round 2 review records.

```text
A5979EBDB433384887E74F361EFABB48F334BD97FDEE9CDA999B72DA8C27F818  .artifacts/identity-role-permissions/converge-round-2/src/EYMManagement.Api/Program.cs
BC56CDE5582B2A9643F82B784F2BB88DCFFF822A1B7615047830182BCB78D37E  src/EYMManagement.Api/Security/AccessAuthorization.cs
CFE295870876E78A9232F28D85222B434D2C915FE81A649FF40F72FDEE5FA431  docs/features/identity-role-permissions/test-lock.json
04558A14309EE79993745FAD4044F43A3AC9D6245A8039A471F3B49F30AD6D7C  docs/features/identity-role-permissions/approval-business.json
C9A8211A0DADF99C8E0D5CC54BCCA46BFED3860F0C2632205E26E324D6B37BD9  docs/features/identity-role-permissions/approval-plan.json
F554D91516D3F3951FB5751A3FB6B64BB006A96C7EFC95F4E239D3D8899DD972  docs/features/identity-role-permissions/implementation-evidence.md
22780FE257EF03A02DA22EFB13F5792A09E2AC8C53256F96F72984AD46151E41  docs/features/identity-role-permissions/implementation-evidence-round-2.md
1A658643CE1984EC56E25C25F5702D82243A8AACE14B4275D09043D90070C9F7  docs/features/identity-role-permissions/after-state-round-2.manifest.json
```

## Changed production hash

SHA-256 of the file bytes after the green run. No other production file was edited in this round.

```text
1A4D451ECD623D46924EC7C764889D34E062799812EB129EF6C8B25FCF84C906  src/EYMManagement.Api/Program.cs
```
