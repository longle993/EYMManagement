# Account and catechist integration test evidence

First-merge production baseline: `d9bc6f9` (into base `22a8ece` from `48229d4`). The first merge's focused academic-year migration test run passed 3/3, covering fresh start, upgrade and rollback. The account-link feature comes from `79ec2b5`.

Second-merge test changes: carry over both committed account-link test files and the committed Web Access account-list shape check. Reconcile only the migration history assertions in the legacy shared persistence tests, the academic-year migration test and the incoming account-link migration test. The resulting checks retain all earlier migrations and require this same-timestamp order: `AddAccessLoginAttempts`, `AddAccountCatechistLinks`, `AddCurrentAcademicYear`.

On the first-merge production code and second-merge test candidate, `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts/account-red --filter 'FullyQualifiedName~AccountCatechistLinkPersistenceTests.Startup_applies'` exited 1. Both fresh and upgrade cases reached the migration ledger and failed for the absent `AddAccountCatechistLinks` migration. The session and academic-year migrations were already present. No account-link production code is included in this baseline. The post-merge green suites remain required.
