# EYMManagement API

EYMManagement uses .NET 10 Minimal APIs, MediatR, FluentValidation, ASP.NET Core Identity, and EF Core with SQL Server. The checked-in environments and HTTP test fixtures use SQL Server LocalDB. Read the [API runbook](../../../../src/EYMManagement.Api/README.md) for configuration, migrations, and test prerequisites.

## Project differences from the reusable template

| Topic | Reusable example or previous guidance | Current EYMManagement convention |
| --- | --- | --- |
| HTTP dispatch | One `handler.Handler(request, ct)` method with all inputs in a request DTO | Catalog CRUD delegates call scoped endpoint methods such as `Handler`, `List`, `Page`, and `Delete`. Excel import reads the raw workbook through `HttpContext` and returns a specialized preview report where required. |
| Use cases and saves | MediatR and an explicit command-level save throughout | Catalog CRUD uses `ISender`, the validation pipeline, and an explicit `IUnitOfWork.SaveChangesAsync(ct)` for normal writes. Access calls `AccessUseCases` directly and its Infrastructure stores own Identity writes and applicable transactions. |
| Authentication | The older project note described an opaque bearer token. The reusable example uses an OAuth 2.0/OpenID Connect issuer and session claims. | Login issues a signed JWT valid for 900 seconds. JwtBearer checks the JWT and then binds it to the current database session using the token digest. This API exposes no refresh or logout endpoint. |
| Authorization | `[Permission(function, action, allowAdmin: ...)]` and an illustrative `ActionInFuction` schema | Each Catalog route declares one `[Permission(function, action)]` under the Catalog policy. The database uses `ActionInFunction`. The separate Administrator policy protects Access management. Administrator membership grants no Catalog bypass. |
| Errors and audit | Generic `ApiProblems`, `UseSerilogRequestLogging()`, and example `DateTimeOffset` audit fields | `CatalogProblemHandler` and status-code pages produce the project problem contract. The host logs static route templates with a local trace ID. Audited records use UTC `DateTime` with SQL Server `datetime2` and a scoped save interceptor. |
| Persistence and tests | Provider-neutral examples and a single list operation | Startup migrates SQL Server and requires `READ_COMMITTED_SNAPSHOT`. Catalog keeps existing array routes and adds separate `/paged` reads. Dedicated HTTP acceptance and pagination projects use isolated LocalDB databases. |

Use the conventions in this reference for EYMManagement. The Orders–Customers examples illustrate patterns for other projects.

## Trace an endpoint

- Use [ChildEndpoints](../../../../src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs) for JSON Catalog routes. Bind route, query, and body inputs through request types and `[AsParameters]` where needed. Endpoint methods map inputs to an `ISender` command or query and return typed HTTP results. For raw workbook transport, follow [ImportEndpoints](../../../../src/EYMManagement.Api/Catalog/Children/Import/ImportEndpoints.cs).
- Preserve each route's status, JSON or workbook response, and headers. Use `CatalogProblems(...)` and the existing OpenAPI helpers for metadata. [CatalogProblemHandler](../../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs) writes `application/problem+json` with `code`, `traceId`, and optional field `errors`. [Program.cs](../../../../src/EYMManagement.Api/Program.cs) configures strict JSON binding, status-code pages, authentication, authorization, and Development OpenAPI.
- Follow [Application registration](../../../../src/EYMManagement.Application/DependencyInjection.cs) for FluentValidation and MediatR, and [CreateChild](../../../../src/EYMManagement.Application/Catalog/Children/CreateChild.cs) for an explicit Catalog save. Keep entity invariants in Domain. [AccessEndpoints](../../../../src/EYMManagement.Api/Access/AccessEndpoints.cs) invokes [AccessUseCases](../../../../src/EYMManagement.Application/Access/AccessUseCases.cs) directly. Follow the existing [Infrastructure Access stores](../../../../src/EYMManagement.Infrastructure/Access/) for Identity write boundaries and transactions.

## Query projections and pagination

`TEntity` is the entity being queried. `TProjection` is the result type inferred from the `Expression<Func<TEntity, TProjection>> projection` passed by the caller. In [GetChild](../../../../src/EYMManagement.Application/Catalog/Children/GetChild.cs), the expression maps a `Child` to a `ChildDto`, so `TProjection` is `ChildDto`.

Application defines the filter, sort keys, and DTO projection. [CatalogRepository](../../../../src/EYMManagement.Infrastructure/Persistence/CatalogRepository.cs) applies them to a no-tracking EF Core query and calls `Select(projection)` before materializing results. Keep expressions translatable by SQL Server and keep `IQueryable` in Infrastructure. For a mutation, use the tracked entity lookup where applicable.

Follow [ListChildren](../../../../src/EYMManagement.Application/Catalog/Children/ListChildren.cs) and [PageFiltered](../../../../src/EYMManagement.Application/Catalog/Contracts/PageFiltered.cs) when extending Catalog reads.

- Preserve the existing collection route and its JSON array. Use a separate `GET <collection>/paged` route with the same view grant, DTO fields, filter semantics, and sort keys. Reuse the listing expressions in both handlers.
- Bind optional `page` and `pageSize` from query parameters. Reuse `CatalogPageValidation` for defaults of 1 and 25, a maximum page size of 100, and a guard against offsets above `int.MaxValue`. Invalid inputs return HTTP 400.
- Count the filtered query before slicing. Apply the existing deterministic sort, including the final ID key, before `Skip` and `Take`. Return `PageFiltered<TProjection>` with `items`, `page`, `pageSize`, and `totalCount`. A page past the last row returns HTTP 200 with empty `items` and the filtered count.

## Accounts and permissions

ASP.NET Core Identity manages accounts and roles. [SessionTokenIssuer](../../../../src/EYMManagement.Api/Security/SessionTokenIssuer.cs) issues a compact signed JWT for a renewable session after an anonymous `POST /api/access/session/login` over HTTPS with the configured Origin. Clients send `Authorization: Bearer <accessToken>`. After JWT validation, [AccessJwtSettings](../../../../src/EYMManagement.Api/Security/AccessJwtSettings.cs) resolves the current account through [AccessSessionStore](../../../../src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs). The store checks the token digest, active session and account, current security stamp, and active renewable family with the current epoch.

Use exactly one `[Permission(function, action)]` with the shared function and action codes on each Catalog route. [CatalogPermissionHandler](../../../../src/EYMManagement.Api/Security/CatalogPermissionHandler.cs) checks the current grant, including for Administrator accounts. Both Children list routes require `CHILD:VIEW`. Import and export use `CHILD:IMPORT` and `CHILD:EXPORT` respectively. [AccessAuthorization](../../../../src/EYMManagement.Api/Security/AccessAuthorization.cs) registers the separate Administrator policy for account, role, and grant management.

## Persistence and auditing

[CatalogDbContext](../../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs) applies migrations at startup and checks the database isolation setting. [AccessModel](../../../../src/EYMManagement.Infrastructure/Access/AccessModel.cs) maps the current account, role, membership, session, function, action, and grant records. [AuditSaveChangesInterceptor](../../../../src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs) writes UTC timestamps and actor IDs for tracked `IAuditedRecord` changes and preserves creation fields on update. When changing writes outside tracked saves, inspect their audit behavior separately.

## Verify the contract

Use the [API acceptance suite](../../../../tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj) for HTTP binding, permissions, errors, and persistence. Use the [pagination suite](../../../../tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj) for list compatibility, filter and sort parity, invalid inputs, empty pages, and filtered totals. The [project workflow configuration](../../../../workflow.project.json) selects the acceptance project as its test command. Run the pagination project separately when a change affects those reads.

[Vietnamese reference](vi/eymmanagement.md)
