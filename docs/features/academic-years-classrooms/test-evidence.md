# Stage 7 acceptance baseline — Academic years, classrooms, and divisions

## Environment and commands

Stage 6 passed in the independent Checklist chat. The baseline API contains the test-host entry point and has no catalog endpoints, schema, or authorization policy.

Use .NET SDK 10.0.405 and ASP.NET Core/.NET runtimes 10.0.16. The recorded run prepended the project-local SDK to PATH and set DOTNET_ROOT to that directory. VSTest ran net10.0 and xUnit v2 tests. Each test creates a separate temporary SQLite file. The fixture provides an ephemeral local test issuer backchannel and signed tokens, without replacing the runtime authentication handler.

| Check | Exact command | Exit and observed result |
| --- | --- | --- |
| Shell build | `./.dotnet/dotnet.exe build src/EYMManagement.Api/EYMManagement.Api.csproj --artifacts-path .artifacts` | 0, four production shells built, zero warnings and errors |
| Discovery | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --list-tests` | 0, nonempty discovery across all six test classes |
| Full baseline and lock command | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | 1, Passed: 1, Failed: 171, Skipped: 0, Total: 172. Build, discovery, and test execution succeeded. The failure exit is from assertions. |
| Dependency audit | `./.dotnet/dotnet.exe list EYMManagement.sln package --vulnerable --include-transitive` | 0, all five projects report no vulnerable packages from the configured NuGet sources |

The initial restore found a transitive advisory for `Microsoft.Bcl.Cryptography` 10.0.2. The API references patched 10.0.16 per [the advisory](https://github.com/advisories/GHSA-jhxf-6qff-p2jg). The clean audit above is after that correction.

## Criterion mapping

All named tests are under `tests/EYMManagement.Api.Tests/Acceptance/`. The command exercises the actual HTTP test host. Some cases that need existing data fail on a missing setup endpoint before their later business assertion can execute on the shell. The final implementation run must reach and pass those later assertions.

| Criteria | Class and execution scope |
| --- | --- |
| AC-01, AC-26, TC-01 | `AuthorizationTests` exercises each resource's five operations with missing/invalid tokens, each missing grant, and both grants, confirming denied writes preserve seeded data. Tests cover JWT validation, fail-closed startup, unavailable signing keys, and authorization before binding or lookup. 43 RED. |
| AC-02–AC-08, AC-15–AC-17 (academic years), TC-02, TC-03, TC-06 | `AcademicYearTests` exercises create and Location, list/detail, update, invalid and normalized names, dates and inclusive overlap on both writes, one-day/next-day acceptance, restrict and hard delete, and unknown/nil IDs. 51 RED. |
| AC-09–AC-14, AC-17 (classrooms), AC-18–AC-21, AC-23–AC-25, AC-32, TC-04, TC-05, TC-06, TC-07 | `ClassroomTests` exercises scoped and normalized codes, all required data, filter across divisions, updates, deletion, rejected identity changes, duplicate classroom names, shared or invalid division and reassignment. 38 RED. |
| AC-22, AC-27–AC-31, AC-33, TC-07 | `DivisionTests` exercises generated IDs, Location and reads, rename with association intact, required and normalized names, referenced deletion refused, and post-delete detail and list checks for the same ID. 22 RED. |
| AC-07, AC-15, AC-30, TC-08 | `PersistenceTests` exercises migration, restrictive foreign keys, uniqueness and date schema, durable audit, competing writes and parent-delete races. 7 RED. |
| Cross-cutting HTTP and metadata | `HttpContractTests` exercises body binding, generic ProblemDetails, no write on a failed save, and the Development OpenAPI document. 10 RED and 1 expected baseline pass. The latter is `Production_does_not_expose_the_openapi_document`, because the shell already exposes no OpenAPI route. |

## Observed RED

- `AcademicYearTests.CreateReturnsLocationThatResolvesToTheSavedYear` expected `201 Created` and received `404 NotFound`.
- `AcademicYearTests.ListStartsEmptyAndReturnsYearsByNormalizedNameWithMatchingDetails` expected `200 OK` and received `404 NotFound`.
- `AuthorizationTests.Tokens_outside_the_trust_contract_are_challenged` expected `401 Unauthorized` and received `404 NotFound`.
- `AuthorizationTests.Host_refuses_to_start_without_explicit_issuer_settings` expected startup failure. The shell started without validating the issuer.
- `PersistenceTests.CompetingCreatesWithASharedEndpointSaveOnlyTheWinner` expected a catalog create response and received `404 NotFound`.

167 failures reported a status assertion against `404`, one reported absent ProblemDetails content type, and three reported missing startup validation. No test was skipped. Local discovery and RED command output are in `.artifacts/workflow-evidence/discovery.txt` and `.artifacts/workflow-evidence/red.txt`.

The lock fixes the test sources, fixture helpers, test project, SDK selection, and configured command. Implementation still verifies busy-timeout and cancellation behavior, allowed log fields and redaction, migration drift, and the passing full acceptance suite before Converge.
