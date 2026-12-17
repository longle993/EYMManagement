# Pre-feature SQL Server test evidence

Profile: `spec-driven-workflow-mixed`. The Cursor test context ran Claude Sonnet 5.5 with T3 selecting Medium effort. [Run the pre-feature SQL Server baseline](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A387916f8-da40-4da4-be50-d61dd7165b1d%3Adelegate-task%3A836ab6a8-073b-467f-96b7-cdca996a5262)

- Windows checkout: `D:/LongLe/Code/EYMManagement`.
- Git revision before and after: `f19b34d2f78e91a850139d29157770e8a71e81cd`. Status was empty under `src` and `tests` both times.
- Environment: .NET SDK `10.0.405`, VSTest on `net10.0`, SQL Server LocalDB fixture.
- Command: `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`.
- Observed result: exit `0`, 197 passed, 0 failed, 0 skipped. Test execution took 42 seconds. Restore, build, and test took about 94 seconds overall.

This run establishes the current catalog regression baseline, including the existing writer-gate and concurrency cases. Feature behavior is verified in the later Test and Implement stages.
