# Stage 6 QA decision — Test lock replacement for children and catechists

**APPROVED for replacement with `LockTests`.** This independent QA decision applies to `PreviewTests` digest `A68278A599FF2D0FE3AF346668C37A1355E133A1DB83CF6173E989F0428F107E`, [test replacement evidence](test-replacement-evidence.md) SHA-256 `81C54D277DB2E246644CD1B0446C9B34E9CDBB1D38E63A2D9BF365171F041FF7`, and `ChildrenAndCatechistsPersistenceTests.cs` SHA-256 `F5D53DA8E7C71D75F015726A0B323BDF0456B596895DC84E0633F5465C6497CC`. The QA reviewer was Codex `qa-test-engineer`, GPT-6.2 Sol Medium, context `/root/qa_lock_recheck`, independent of the Cursor test author.

## Criterion evidence and replacement reason

- **TC-08 migration and foreign-key metadata.** The initial locked suite failed only in `Fresh_database_records_both_migrations_in_order_and_creates_the_feature_schema`. The initial run transcript locates the failure at the foreign-key metadata query and reports one failure, 460 passed and zero skips. The [initial-lock implementation evidence](implementation-evidence-initial-lock.md) records SQL Server error 451 and its reproduction on a default-collation LocalDB scratch database with a simple foreign key independent of the feature.
- The correction applies `COLLATE DATABASE_DEFAULT` to the potentially differently collated operands in the two foreign-key metadata projections. It keeps the joins, filters, ordering and exact expected strings, including constraint names, target tables and `NO_ACTION` behavior. Removing the seven added collation clauses in memory reproduced the previous locked file SHA-256 `4AFA3FB0FAF404173E3A6A8363A383DFF18CB083628BF3BD2F58EA8CDB2F6EE6`. The prior [baseline QA decisions](test-baseline-qa-report.md) carry forward.

## Exact scope, command and result

- Independently reproduced the candidate digest with canonical `PreviewTests` and confirmed the replacement evidence and changed file hashes above. Compared the configured command and scopes against the prior lock `7CEAC450024C4CF730A302A5FF8E6434F52AA42A8BF620567B8A2FB8DC892445`. The command and all 14 input paths match. The persistence test is the sole differing lock input. All 38 production paths listed in the initial-lock evidence still match their tested hashes.
- The replacement evidence records the exact command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` on SQL Server LocalDB. It exited 0 with 461 passed, zero failed and zero skipped in 1 m 39 s of test time. The recorded run had one compiler warning at `HttpContractTests.cs:358`, whose hash matches the prior lock. QA verified identical before and after file-hash captures with the revised persistence-test hash and used the recorded run result.

The coordinator can record the approved replacement using this report as a fresh QA reference and the SQL Server metadata collation defect as the reason, then verify the new lock before resuming Stage 7.
