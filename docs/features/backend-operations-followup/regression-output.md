# Backend regression test output

Workflow-Snapshot-SHA256: 76DC9593D16DD3120DA84067F108753A388B13FD42E4596834E7DDD1B9EA047C
Runner: dotnet test <project csproj> --artifacts-path .artifacts/backend-ops-regression -bl:<project binlog>
The API Tests project additionally uses the VSTest filter FullyQualifiedName~AuthorizationTests|FullyQualifiedName~IdentityAccessTests|FullyQualifiedName~JwtAuthenticationTests|FullyQualifiedName~CatechistQrAttendance|FullyQualifiedName~AttendanceConcurrencyTests|FullyQualifiedName~CurrentAcademicYear.
Exit code: 0 for each of the six commands.

Suite: EYMManagement.Api.CatalogBulkDelete.Tests
Passed!  - Failed:     0, Passed:    23, Skipped:     0, Total:    23, Duration: 58 s - EYMManagement.Api.CatalogBulkDelete.Tests.dll (net10.0)
Suite: EYMManagement.Api.Pagination.Tests
Passed!  - Failed:     0, Passed:    18, Skipped:     0, Total:    18, Duration: 40 s - EYMManagement.Api.Pagination.Tests.dll (net10.0)
Suite: EYMManagement.Api.SessionLifecycle.Tests
Passed!  - Failed:     0, Passed:    30, Skipped:     0, Total:    30, Duration: 38 s - EYMManagement.Api.SessionLifecycle.Tests.dll (net10.0)
Suite: EYMManagement.Api.SessionReplacement.Tests
Passed!  - Failed:     0, Passed:    17, Skipped:     0, Total:    17, Duration: 30 s - EYMManagement.Api.SessionReplacement.Tests.dll (net10.0)
Suite: EYMManagement.Api.LessonScheduling.Tests
Passed!  - Failed:     0, Passed:    20, Skipped:     0, Total:    20, Duration: 42 s - EYMManagement.Api.LessonScheduling.Tests.dll (net10.0)
Suite: EYMManagement.Api.Tests
Passed!  - Failed:     0, Passed:    90, Skipped:     0, Total:    90, Duration: 1 m 40 s - EYMManagement.Api.Tests.dll (net10.0)
