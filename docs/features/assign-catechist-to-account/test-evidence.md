# Test evidence for assigning a catechist to an account

The Hard Test phase started after the fresh Checklist recheck passed. The tests use the installed P-Stack TDD skill, ASP.NET Core TestServer, and fixture-owned SQL Server LocalDB databases. Both feature files use the namespace `EYMManagement.Api.Tests.AccountCatechistLinks`.

## Red run

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.'
```

Exit code 1. The test project built and discovered 20 cases. All 20 failed in 24 seconds. Seventeen cases reached the missing mutation endpoint and received HTTP 404, one reached live OpenAPI and found the operation path absent, and both startup cases reached migration history and found the new entry absent. [Captured test output](test-red-output.log) uses repository-relative paths.

An earlier run caught a fixture error when the gate test requested a SQL session ID after opening its local transaction. The session ID is now read before the transaction. The red result above comes from the complete rerun after that fix.

## Coverage

| Scenario | Criteria |
| --- | --- |
| Known IDs with the Catalog read grant revoked, current sessions and effective permissions before and after writes, exact account-item fields, explicit null, bounded search, role order and paging | AC-01, AC-04, AC-06, AC-07, AC-14 and TC-01, TC-04 |
| Assignment audit, replay by another Administrator, inactive account, temporary lockout, conflict in either slot, inactive pair replay, expected and delayed unlink, and reassignment | AC-01, AC-02, AC-05, AC-06, AC-08, AC-11, AC-12 and TC-02, TC-03 |
| Anonymous and ordinary callers, authorization before binding, validation field names, sanitized failures, and absent records | AC-03, AC-15 and TC-01, TC-02, TC-03, TC-04 |
| Live Development OpenAPI on both mutation methods, status declarations, and nullable UUID list projection | TC-01, TC-02, TC-03, TC-04 |
| Administrator membership revoked during the shared writer wait for assignment and unlink, plus a SQL gate timeout | AC-03 and TC-01, TC-02, TC-03 |
| Deterministic blocked second request for account contention, catechist contention, exact replay, and Catalog deletion competing with assignment | AC-02, AC-08, AC-09, AC-10 and TC-02, TC-05 |
| Linked Catalog delete and existing classroom-assignment protection, rollback under a real failing unlink-audit insert, durable audit and retry through deletion and reassignment | AC-06, AC-10, AC-12, AC-13 and TC-03, TC-05 |
| Tracked SQL fallback with both unique slots, both missing-parent constraints, a Catalog delete blocked by the catechist FK, and an unrelated SQL CHECK constraint that must remain a sanitized server error | AC-02, AC-09, AC-10, AC-15 and TC-02, TC-05, C5-01 |
| Fresh startup and populated upgrade, adjacent historical entries before the new migration, the complete ordered migration history, two initially empty tables, model snapshot consistency, restrictive SQL constraints, and assignment of the original account and catechist IDs | AC-01, AC-02, AC-05, AC-07, AC-10, AC-13, AC-15 and TC-05, TC-06, C5-02 |

## Inputs for independent QA

The command above is the exact feature entry in `workflow.project.json`. The configured lock covers `global.json`, `Directory.Build.props`, the API test project, `Acceptance/CatalogApiFactory.cs`, and the two feature files in `tests/EYMManagement.Api.Tests/AccountCatechistLinks/`. Fixture helpers used outside the feature directory are defined in the covered factory file.

| File | SHA-256 |
| --- | --- |
| `AccountCatechistLinkTests.cs` | `7e98a2412067055bdcb712527f6b64ff21171b56f0a32f8a6d08df37397dd54e` |
| `AccountCatechistLinkPersistenceTests.cs` | `f92499372e3bdc4098744b4e743d5c043cc26447743118b61f4d937b179b2bba` |
| `test-red-output.log` | `04e0d89491c135c5cec66c4f68e0b3c980a84b3a8fec43d4f6aa562dcac80b20` |

The protected compatibility proposals remain pending through the existing QA owners.

| Existing assertion | Candidate change | Owning feature locks |
| --- | --- | --- |
| `tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs` account item allowlist | Replace the three-field sorted allowlist with `catechistId`, `id`, `roles`, `username` | `web-login-and-access` |
| `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` Catalog migration IDs | Append `20261227000000_AddAccountCatechistLinks` after `20261221000000_AddLessonSchedules` | `catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export`, `jwt-identity` |
| `tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs` migration history | Replace the last-two check with adjacency in order anywhere in the history for `20261220000000_AddCatalogExcelImportReceipts` and `20261221000000_AddLessonSchedules` | `lesson-scheduling` |

## Source state of the red run

Before and after execution the Git base was a6de67cedb2175291df9cd06d2c9d40e0928b12f. Production sources matched that base and the new migration and link stores were absent. The active changes were the configured feature filter and the two test files identified by their SHA-256 above. The test author froze those files for the red run. The pre-run six historical integrity checks verified the fixture and runner file bytes that the focused command used.

The captured log preserves the runner output and result with raw diagnostic response bodies and trace IDs redacted. The redaction changes evidence text only.

| Runner or fixture input | SHA-256 |
| --- | --- |
| workflow.project.json | C3E3D3906CE5C96265D1E060F204A20FBF599ACAC4B31A150C82789510ED10DC |
| global.json | 03F3CF557E31930EDED970CB9DB2562C493970255CA800D8C9AA4630F7027BDD |
| Directory.Build.props | 153C033462CECFE3BA1448E9D1968831CF2C0A4F5D7D4EF9191F1A3CE16F0929 |
| tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj | 6DF2DCC0011B61FF9ECB5A1DD09493991415894F4161E479F23D94ADBFCE885E |
| tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs | AA81EBEAE1D8624A222183ECA4FCB7542834F2479AE01294C00C16EAE4BA5254 |
