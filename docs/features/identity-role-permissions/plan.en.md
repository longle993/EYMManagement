# Implementation plan for Identity and role permissions

[Approved business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md)

**Goal** — Issue application sessions for Identity accounts and apply current role permissions to all catalog operations.

**Architecture** — Extend the current SQL Server catalog context for Identity, access sessions and role grants. Protect the access API and all six catalog groups with application authentication and operation-specific authorization.

**Stack** — .NET 10 Minimal APIs, ASP.NET Core Identity, EF Core SQL Server, MediatR, FluentValidation, xUnit, TestServer and SQL Server LocalDB.

## Current paths and impact

| Entry point | Current behavior and impact |
| --- | --- |
| `src/EYMManagement.Api/Program.cs` | Resolves external auth configuration and initializes SQL before serving. Switch authentication and startup composition here. Keep authorization before endpoint binding and safe middleware around it. |
| `src/EYMManagement.Api/Security/CatalogAuthorization.cs`, `CatalogAuthOptions.cs`, `CurrentActor.cs` | JWT issuer setup, the coarse `ManageCatalog` policy, and the audit actor from `sub` are the cutover points. |
| `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs` and the six group maps | Group policy plus 28 existing method/route mappings. Each mapping needs a declaration and each group retains its existing routes and request handlers. |
| `src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs`, `CatalogDbContextFactory.cs`, `CatalogModel.cs`, `SqlServerUnitOfWork.cs`, `AuditSaveChangesInterceptor.cs` | The app uses one SQL Server connection and migration lineage, checks snapshot isolation, serializes catalog writes with a SQL application lock, and stamps `IAuditedRecord`. Reuse these mechanisms for access writes and bootstrap. |
| `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs`, `TestIssuer.cs`, `AuthorizationTests.cs` and the regression suites | Authorized clients currently mint external tokens with synthetic subjects. Use real identity registration/role setup/login and assert GUID actors. Keep retired issuer fixtures solely for the negative cutover tests. |

The scoped Graphify query surfaced the catalog authorization policy, audit path, context and test fixture. Direct source inspection verified the endpoint count and the newer Child, Catechist and Catechist Assignment mappings. The source checkout uses commit `6a63691` for the existing catalog implementation. Plan design uses `pstack:architect`. The author traced the current flows and compared the two architecture shapes directly in this context under the single-author dispatch constraint. An independent Tech Lead reviews and approves the exact English pair.

## Delivery sequence

These are Plan-level units. Analyze and Tasks will verify exact file scope, record the baseline for source and test paths, and decide how to divide the units for review. Checklist and Test establish the QA-approved tests and lock before implementation. Cursor `grok-4.7` Medium performs implementation and fixes. Codex roles use Medium, per the feature override.

### 1. Model Identity and the access schema

- [ ] Add `Microsoft.AspNetCore.Identity.EntityFrameworkCore` `10.0.16` to `src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj`. Extend `src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs` and compose the access mappings with the existing catalog mappings. Keep the current design-time factory and startup database validation.
- [ ] Add `src/EYMManagement.Infrastructure/Access/AccessUser.cs`, `Roles.cs`, `AccessUserRole.cs`, `AccessSession.cs`, and `AccessModel.cs` under that directory. Add `src/EYMManagement.Domain/Access/Function.cs`, `SystemAction.cs`, `ActionInFunction.cs`, and `Permission.cs`. Map audit fields, unique codes and normalized names, role and membership keys, foreign keys, and session index as specified. Declare the 23 immutable supported pairs and the named function/action constants in `src/EYMManagement.Application/Access/CatalogPermissionKeys.cs`.
- [ ] Generate `AddIdentityRolePermissions` and its designer files in `src/EYMManagement.Infrastructure/Persistence/Migrations/`. Review the new migration and snapshot, and preserve both existing migration files. Verify the generated DDL creates only the access schema on upgrade. Use `AccessMigrationTests.cs` to check fresh and upgraded schemas, row preservation, uniqueness constraints and the migration history. Cover TC-01 and TC-06.

### 2. Implement startup provisioning and access operations

- [ ] In `src/EYMManagement.Application/Access/AccessContracts.cs` and `AccessUseCases.cs`, define operation outcomes and credential/role/key validation. Add the Infrastructure Identity and grant adapters in `src/EYMManagement.Infrastructure/Access/AccessAccountStore.cs`, `AccessRoleStore.cs`, `AccessPolicyReader.cs`, `AccessSessionStore.cs`, and `AccessBootstrap.cs`. Register Identity with `AddIdentityCore<AccessUser>()`, role support, EF stores and `SignInManager` in `src/EYMManagement.Infrastructure/DependencyInjection.cs`.
- [ ] Extend `src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs` with the scoped internal actors in `src/EYMManagement.Infrastructure/Access/AccessAuditContext.cs`. Use the transaction and SQL writer gate already exposed by `IUnitOfWork`. Seed and record bootstrap within that gate, after migration. Register the bootstrap invocation in `src/EYMManagement.Api/Program.cs` using deployment configuration and generic startup failure output.
- [ ] Verify expired/stamp-invalid sessions, concurrent first bootstrap on an existing RCSI-enabled database, failed provisioning with rollback, restarts after changed grants, normalized duplicate names, idempotent writes and unchanged SQL state on rejection. Target `AccessMigrationTests.cs` and `IdentityAccessTests.cs` under `tests/EYMManagement.Api.Tests/Acceptance/`. Cover TC-01, TC-02, TC-03, TC-05 and TC-06.

### 3. Cut over API authentication and access administration

- [ ] Add `src/EYMManagement.Api/Security/AccessAuthorization.cs`, `SessionTokenAuthenticationHandler.cs`, and `SessionTokenIssuer.cs` in that directory. Configure the application bearer as the sole authentication scheme, build the principal from the current account, and use live fixed-role membership for the Administrator policy. Replace `CurrentActor.cs` subject lookup with the validated account ID. Remove retired `CatalogAuthOptions.cs` and the external auth wiring and dependencies from the API project and configuration where present.
- [ ] Add `src/EYMManagement.Api/Access/AccessEndpoints.cs` and `AccessRequests.cs` with explicit Minimal API request sources and handlers. Wire these endpoints in `Program.cs`. Use `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` for safe errors and `src/EYMManagement.Api/Catalog/CatalogOpenApi.cs` for the opaque Bearer contract and anonymous login operation. Generate one local correlation ID in the first request middleware and use it consistently in request logs, error logs and problem responses. Administration policies precede route and body binding. Login publishes the session after persistence succeeds.
- [ ] Replace the existing fixture authentication setup with production registration/bootstrap and real login. Exercise case-insensitive login and duplicates, empty new accounts/roles, expired or invalid credentials, and the full admin route matrix. Verify Identity lockout after five consecutive wrong passwords, generic failure for the correct password during lockout, and successful login after expiration using the fixture clock or fixture-controlled lockout expiry. Check safe problem and log output with sensitive sentinel values, including a valid caller-supplied `traceparent`. Assert that each response ID matches the corresponding local log ID and excludes the caller sentinel. Cover TC-02, TC-03 and TC-06.

### 4. Apply exact catalog permissions and verify the cutover

- [ ] Add `src/EYMManagement.Api/Security/PermissionAttribute.cs` and `CatalogPermissionHandler.cs` with the mandatory group policy in `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs`. Use the current endpoint's single exact declaration and live grants. Reject anonymous access metadata on protected routes. Remove the retired `CatalogAuthorization.cs` coarse policy after replacing its callers.
- [ ] Add declarations in `src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs`, `Classrooms/ClassroomEndpoints.cs`, `Divisions/DivisionEndpoints.cs`, `Children/ChildEndpoints.cs`, `Catechists/CatechistEndpoints.cs`, and `CatechistAssignments/CatechistAssignmentEndpoints.cs` under the same catalog root. Keep endpoint handlers, business behavior and audit schema stable.
- [ ] Extend `tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs` for the full route matrix, exact and mismatched keys, repeated same-session revocation/restoration, multiple granting roles, and Administrator access with a revoked grant. Use a mapped test-host probe via the same policy for missing and unknown metadata, and retain a genuine pre-cutover issuer-signed JWT fixture for rejection evidence. Verify denials before binding, lookup and changes. Update `src/EYMManagement.Api/README.md` for the deployment contract. Cover TC-04, TC-05 and TC-06.

## Verification and rollout

`workflow.project.json` selects the xUnit VSTest acceptance project and already covers the new and changed files under `tests/EYMManagement.Api.Tests/Acceptance`. LocalDB `(localdb)\MSSQLLocalDB` and the repo-local .NET SDK `10.0.405` are available in this checkout. Use isolated `EYMCatalogTest_*` databases with the existing fixture guard and RCSI. The approved business behavior is verified through actual HTTP requests; SQL reads prove uniqueness, state integrity, migration preservation and audit attribution. Test startup and same-session revocation across two hosts on the same database. Input validation tests should provide malformed JSON and missing validly shaped targets separately. Red evidence can include failures from the missing endpoint/migration where appropriate; QA should require assertions to execute and detect the intended behavior once each unit exists.

Preserve catalog suite assertions beyond authentication. Update `CatalogApiFactory.cs` and `TestIssuer.cs` for the first-party fixture and retired JWT rejection. Check `SqlServerConfigurationTests.cs`, `PersistenceTests.cs`, `ChildrenAndCatechistsPersistenceTests.cs`, `HttpContractTests.cs`, and `PersonCatalogTests.cs` for old startup settings, exact migration counts, external `sub` assertions or request helpers. Existing tests that intentionally target earlier migrations keep those historical targets. Provision several independent fixture accounts where distinct audit actors are required. Shared-database fixture hosts reuse committed test account IDs rather than recreate user state. During Test, use the normal first-party contract for feature assertions and keep external credentials only where testing their retirement. Record suite setup failures separately from behavioral red evidence.

Run migration checks with the repository tool manifest and use the configured command for the final test evidence:

```powershell
dotnet tool restore
dotnet ef migrations has-pending-model-changes --context CatalogDbContext --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

Before deployment, back up the target SQL database, stop old API writers, and configure the first Administrator credentials via the deployment secret source. If the application creates the database or enables RCSI, start one instance and wait for migrations and bootstrap to succeed before starting the rest. Verify startup, first Administrator login, explicit initial grants, and cutover rejection of a legacy token before switching traffic. Remove the bootstrap credentials after initial provisioning and verify startup against the same state. Validate the additive upgrade on a copy first and inspect the migration and API changes with the workflow's migration/public-API Converge review skill.
