# Catalog pagination verification output

Workflow-Snapshot-SHA256: 1EB2B13A00CDA8CFF5EF11466F48A01FE77D95DF12859E31643C37C4D8065699
Git HEAD: 6a6369124625cf52ec6993b0f51e0885b71cba69

```text
dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
  Determining projects to restore...
  All projects are up-to-date for restore.
  EYMManagement.Domain -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Domain\debug\EYMManagement.Domain.dll
  EYMManagement.Application -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Application\debug\EYMManagement.Application.dll
  EYMManagement.Infrastructure -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Infrastructure\debug\EYMManagement.Infrastructure.dll
  EYMManagement.Api -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Api\debug\EYMManagement.Api.dll
  EYMManagement.Api.Pagination.Tests -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Api.Pagination.Tests\debug\EYMManagement.Api.Pagination.Tests.dll
Test run for D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Api.Pagination.Tests\debug\EYMManagement.Api.Pagination.Tests.dll (.NETCoreApp,Version=v10.0)
A total of 1 test files matched the specified pattern.

Passed!  - Failed:     0, Passed:    18, Skipped:     0, Total:    18, Duration: 26 s - EYMManagement.Api.Pagination.Tests.dll (net10.0)
Exit code: 0
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
  Determining projects to restore...
  All projects are up-to-date for restore.
  EYMManagement.Domain -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Domain\debug\EYMManagement.Domain.dll
  EYMManagement.Application -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Application\debug\EYMManagement.Application.dll
  EYMManagement.Infrastructure -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Infrastructure\debug\EYMManagement.Infrastructure.dll
  EYMManagement.Api -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Api\debug\EYMManagement.Api.dll
  EYMManagement.Api.Tests -> D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Api.Tests\debug\EYMManagement.Api.Tests.dll
Test run for D:\LongLe\Code\EYMManagement\.artifacts\bin\EYMManagement.Api.Tests\debug\EYMManagement.Api.Tests.dll (.NETCoreApp,Version=v10.0)
A total of 1 test files matched the specified pattern.

Passed!  - Failed:     0, Passed:   465, Skipped:     0, Total:   465, Duration: 8 m 4 s - EYMManagement.Api.Tests.dll (net10.0)
Exit code: 0
CheckTestLock passed for identity-role-permissions.
```
