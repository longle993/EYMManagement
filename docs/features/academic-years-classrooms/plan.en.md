# Academic years, classrooms, and divisions implementation plan

> Follow the spec-driven workflow stage ownership. QA writes and locks the executable acceptance baseline before the senior developer implements the feature in ordered steps.

[Business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md) · [Vietnamese reference](plan.vi.md)

**Goal** — Deliver the administrator-only catalog API and persistent CRUD for academic years, classrooms, and divisions.

**Architecture** — Compose four production projects and one HTTP acceptance test project. Use the real JWT bearer handler and SQLite provider both at runtime and in acceptance verification.

**Stack** — .NET 10 SDK 10.0.405 with runtime 10.0.16, ASP.NET Core Minimal APIs, EF Core SQLite, MediatR, FluentValidation, xUnit v2 on VSTest.

## Project map and dependency pins

Direct inspection found no earlier application, migrations, callers, tests, or Graphify index. This plan defines the initial application paths. Use a classic `EYMManagement.sln` for test-host solution discovery. Pin SDK `10.0.405` with `latestPatch` roll-forward and `paths` set to `[".dotnet", "$host$"]` in the `global.json` `sdk` object. Projects target `net10.0`. Microsoft 10.0.16 package and tool pins were verified in the public NuGet v3 feed. Remaining versions are in the local NuGet cache. The 10.0.405 SDK and 10.0.16 ASP.NET Core runtime contain December servicing fixes. [Release metadata](https://builds.dotnet.microsoft.com/dotnet/release-metadata/10.0/releases.json) · [Servicing details](https://devblogs.microsoft.com/dotnet/dotnet-and-dotnet-framework-december-2026-servicing-updates/)

| Project | References and direct packages |
|---|---|
| `src/EYMManagement.Domain/EYMManagement.Domain.csproj` | No packages or project references |
| `src/EYMManagement.Application/EYMManagement.Application.csproj` | Domain. `MediatR` 12.5.0, `FluentValidation.DependencyInjectionExtensions` 12.2.0 |
| `src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj` | Application and Domain. `Microsoft.EntityFrameworkCore.Sqlite` and `Microsoft.EntityFrameworkCore.Design` 10.0.16. Design is private. |
| `src/EYMManagement.Api/EYMManagement.Api.csproj` | Application and Infrastructure. `Microsoft.AspNetCore.Authentication.JwtBearer`, `Microsoft.AspNetCore.OpenApi` and private `Microsoft.EntityFrameworkCore.Design` 10.0.16. `Serilog.AspNetCore` 10.0.0. |
| `tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj` | API. `Microsoft.AspNetCore.Mvc.Testing` 10.0.16, `Microsoft.NET.Test.Sdk` 17.14.1, `xunit` 2.9.3, private `xunit.runner.visualstudio` 3.1.4 |
| `.config/dotnet-tools.json` | Local `dotnet-ef` 10.0.16, independent of any global tool |

## P1 — Stage 7 executable red baseline

- [ ] Create the solution using `dotnet new sln --name EYMManagement --format sln`. Create the four project shells at the paths above with `dotnet new classlib` for Domain/Application/Infrastructure and `dotnet new web` for API, and use `dotnet new xunit` for the test project. Supply `--framework net10.0 --no-restore` and the matching names/output directories. Add all five projects to the solution, match the reference and package pins, and remove generated example classes and tests. Use only a top-level API entry point with `WebApplication.CreateBuilder(args)`, `builder.Build().Run()`, and a public partial `Program` class. The shell serves no catalog behavior. Ignore `/.dotnet/`, `.artifacts/`, `bin/`, `obj/`, and local SQLite database files including sidecars in `.gitignore`.
- [ ] Put test helpers, test data, and all acceptance test files under `tests/EYMManagement.Api.Tests/Acceptance/`. `CatalogApiFactory.cs` uses `WebApplicationFactory<Program>` and Production environment semantics with a unique temp directory and SQLite database by default. `TestIssuer.cs` supplies a fake HTTPS OIDC discovery document/JWKS through the JWT bearer backchannel in test DI, and signs short-lived RFC 9068 test tokens with per-fixture ephemeral RSA keys. Set the app's authority/audience and connection string with in-memory configuration. Exercise the app's actual token validation, claims and policy; test host options customize only OIDC backchannel transport. Dispose hosts and SQLite connections before removing temporary files on Windows. Use `Pooling=false` on fixture connections.
- [ ] Author the xUnit cases in the mapping below. Use wire JSON and public routes for setup/action/assertions. Ensure fresh database state per test and read affected records again after rejected changes. Use two independently scoped HTTP requests with a shared start gate for concurrency, then query the final state. Schema and audit checks may query SQLite directly. Keep the test project, helpers, and command stable across the lock. Record an actual failing assertion for each missing behavior, starting with setup failures such as an expected `201` yielding `404` against the minimal host. Test compilation, discovery, startup, and discovery-adapter errors do not establish behavioral RED. Retain separately identified fixture prerequisites if several cases reach the same missing endpoint.
- [ ] Before QA locks, run the discovery and full commands below and save exit code, counts and representative red assertions in Stage 7 evidence. Configure `workflow.project.json` with the full test command below and `testPaths` entries `global.json`, `tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj`, and `tests/EYMManagement.Api.Tests/Acceptance`. Keep generated outputs in `.artifacts/` or the system temp directory. QA owns approval, including whether the baseline needs changes. Run `CheckTests` immediately before and after implementation.

| Test file in `Acceptance/` | Cases and exact criterion mapping |
|---|---|
| `AuthorizationTests.cs` | AC-01 and AC-26. Send all five operations on each resource with missing token, invalid token, Administrator-only, permission-only and both granted. Compare rows before and after rejected writes. Reject wrong issuer, wrong audience, wrong key, expired, missing/empty or duplicate subject, overlong lifetime, and wrong token type. Verify startup without issuer/audience and preserved challenge. |
| `AcademicYearTests.cs` | AC-02 create and read Location; AC-03 list/detail; AC-04 change name and/or dates; AC-05 normalized duplicates and blank on both writes; AC-06 missing dates and reversed range on both; AC-07 partial overlap both directions, shared endpoint, identical and both containments on both; AC-08 one-day and next-day on both; AC-15 dependents preserved; AC-16 hard delete; AC-17 unknown year GET/PUT/DELETE. |
| `ClassroomTests.cs` | AC-09 create and repeat code across years; AC-10 blank/absent code or blank name and duplicate code; AC-11 missing/nonexistent year; AC-12 detail/all/year list including multiple divisions; AC-13 rename; AC-14 remove and preserve year; AC-17 unknown classroom GET/PUT/DELETE; AC-18 and AC-19 reject identity changes with complete row comparison; AC-20 create and rename to shared name; AC-21 trim/case code collisions; AC-23 division on detail; AC-24 shared division; AC-25 missing, null, nonexistent, multiple/duplicate division inputs on create and update; AC-32 reassignment preserves other fields. |
| `DivisionTests.cs` | AC-22 generate and retrieve ID; AC-27 list/detail; AC-28 rename while preserving classroom association; AC-29 missing/blank and normalized duplicate on both writes; AC-30 dependents preserved; AC-31 delete a division with no classrooms (expect `204`), then assert GET detail returns `404 resource_not_found` for that same ID and GET list returns `200` with the deleted ID absent; AC-33 unknown division GET/PUT/DELETE. |
| `PersistenceTests.cs` | AC-07 competing creates and competing update/create with inclusive overlap yield one winner and one overlap conflict. AC-15 and AC-30 dependent create racing with parent deletion for each FK never leaves an orphan. Assert one serial outcome: create wins and delete gets `409 resource_in_use`, or delete wins and create gets `400 validation_failed`. Verify migration history, FK and unique indexes, Status and matching insert audit, preserved create audit, and updated UTC/subject. |

## P2 — Domain, migrations, and persistence

- [ ] Implement `src/EYMManagement.Domain/Catalog/{AcademicYear,Classroom,Division,CatalogText,IAuditedRecord}.cs`. Give entities private EF materialization constructors and setters, explicit creation/update behavior, and Active status. Use `DateOnly` and the normalization contract. Infrastructure shares entity audit member metadata.
- [ ] Define `src/EYMManagement.Application/Catalog/Contracts/{CatalogDtos,ICatalogRepository,IUnitOfWork,ICurrentActor,CatalogErrors}.cs`. Use one scoped catalog repository with no-tracking projections and tracked lookup, explicit insertion/removal, and materialized query results. Define `Task<IWriteTransaction> BeginWriteAsync(CancellationToken ct)`, `Task<int> SaveChangesAsync(CancellationToken ct)`, and an async disposable transaction with `Task CommitAsync(CancellationToken ct)`. Application supplies its own expressions and never receives an EF context/queryable. Represent validation, missing resource and typed conflicts explicitly.
- [ ] Implement `src/EYMManagement.Infrastructure/Persistence/{CatalogDbContext,CatalogDbContextFactory,CatalogModel,CatalogRepository,SqliteUnitOfWork,AuditSaveChangesInterceptor}.cs` and `src/EYMManagement.Infrastructure/DependencyInjection.cs`. Open the context connection before beginning the immediate provider transaction, enlist it through EF's `UseTransactionAsync`, and dispose both wrappers and close the connection on exit. Use tracked writes and enforce database keys, constraint, and restrictive relationships in model mappings. Check known relational error codes without surfacing provider diagnostics to callers. Use `TimeProvider.System` and the scoped actor at EF's save boundary.
- [ ] From the root run the migration commands below, add the generated migration, designer and snapshot under `src/EYMManagement.Infrastructure/Persistence/Migrations/`, and verify the database they produce. The design-time factory uses the same EF model and a local design-time connection for code generation, without starting the API or requiring secrets.

## P3 — Use cases and normal API entry points

- [ ] Implement `src/EYMManagement.Application/Catalog/{AcademicYearUseCases,ClassroomUseCases,DivisionUseCases,CatalogValidationBehavior}.cs` and `src/EYMManagement.Application/DependencyInjection.cs`. Validate shape with FluentValidation in the MediatR pipeline. On writes, acquire the immediate transaction before checking targets, references, overlap and duplicate keys. Check route target existence before domain state rules on validly bound and validated PUT input. Exclude the current ID on update uniqueness/overlap checks. Save once, explicitly, and then commit. For failed deletes rely on the tracked dependency check and DB FK restriction.
- [ ] Implement `src/EYMManagement.Api/{Program.cs,appsettings.json}` and `src/EYMManagement.Api/Catalog/{AcademicYearRequests,ClassroomRequests,DivisionRequests,AcademicYearEndpoints,ClassroomEndpoints,DivisionEndpoints}.cs`. Each HTTP action declares explicit binding on its request type, resolves a scoped endpoint handler and calls its `Handler(request, ct)`; the handler dispatches to `ISender`. Centralize `ProblemDetails` mapping in `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs`. Register middleware before auth and endpoint execution. Use status-code pages for empty error responses and keep JWT challenge headers. Set Serilog's request logging to method, path, status, duration and trace ID without binding/request bodies, token or provider diagnostic logging. Register Development-only OpenAPI with bearer security and the technical contract's response metadata.
- [ ] Implement `src/EYMManagement.Api/Security/{CatalogAuthOptions,CatalogAuthorization,CurrentActor}.cs`. Validate config before migrations and serving, register the JWT bearer scheme and opt into the catalog policy on the common route group. Keep production auth identical to the implementation exercised by the test fixture. Force foreign keys on in the connection builder and apply committed migrations before accepting traffic. Add the first-run and deployment instructions to `src/EYMManagement.Api/README.md`, including patched SDK/runtime, issuer setup and expiry/revocation timing.

## P4 — Verify and return evidence

- [ ] Run model drift and full acceptance commands below. Confirm no pending schema diff, no unexpected build warnings, and zero failing or skipped tests. Ensure any reported dependency advisory is resolved before shipping. Verify audit and middleware outputs contain intended fields and no token or catalog payload. Run the test lock check again and record output, changed paths, observed counts, and implementation evidence for Converge.

## Verification commands

Run commands at the project root on PowerShell. Use the patched SDK/runtime from a system install or the official Windows SDK ZIP extracted into the ignored `.dotnet` directory after matching its SHA-512 to the release metadata. For the local install prepend its absolute path to the current shell's `PATH`, set `DOTNET_ROOT` to that path, and verify `dotnet --version` and `dotnet --list-runtimes` resolve 10.0.405 and both 10.0.16 shared runtimes (or a newer servicing patch). This keeps the workflow's test command portable. Review `$LASTEXITCODE` after each command.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --list-tests
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action CheckTests -FeatureId academic-years-classrooms
```

Discovery exits 0 and lists a nonempty suite. The full test command is the lock command. Before implementation it exits 1 from executed behavior assertions against the shell. After implementation it exits 0 and reports a nonempty suite with zero failures and skips. Lock checks exit 0 with unmodified QA inputs and fail when locked inputs differ.

```powershell
dotnet restore EYMManagement.sln --artifacts-path .artifacts
dotnet list EYMManagement.sln package --vulnerable --include-transitive
dotnet tool restore
dotnet tool run dotnet-ef -- migrations add InitialCatalog --project src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj --startup-project src/EYMManagement.Api/EYMManagement.Api.csproj --output-dir Persistence/Migrations
dotnet tool run dotnet-ef -- migrations has-pending-model-changes --project src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj --startup-project src/EYMManagement.Api/EYMManagement.Api.csproj
```

Restore and successful migration generation exit 0. The dependency listing must show no known vulnerabilities. Drift check exits 0 with no pending model changes. Migration generation runs once as a development action. Test startup proves the committed migration can run on a fresh database. Before live deployment, start the configured service with a writable database and trusted issuer and verify one authorized read and one permission-denied read using real issuer access tokens. Local acceptance tests require no live issuer or account credentials.
