# EYMManagement API

EYMManagement uses .NET 10 Minimal APIs, MediatR, FluentValidation, and EF Core with SQL Server. Local development and acceptance tests use SQL Server LocalDB. Read the [API runbook](../../../../src/EYMManagement.Api/README.md) for configuration, migrations, and test prerequisites.

## Trace an endpoint

- Use [ChildEndpoints](../../../../src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs) as a Catalog example. Bind route, query, and body inputs with request types and `[AsParameters]` where a request is needed. The route delegate calls a DI-resolved endpoint method such as `Handler`, `List`, `Page`, or `Delete`. That method maps inputs to an `ISender` command or query and returns typed HTTP results.
- Preserve the published status, response shape, and headers for each route. Use existing `CatalogProblems(...)` and OpenAPI helpers for metadata. Follow [CatalogProblemHandler](../../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs) and [Program.cs](../../../../src/EYMManagement.Api/Program.cs) for runtime error handling and composition.
- Keep validation and use-case coordination in Application, and entity invariants in Domain. Follow [CreateChild](../../../../src/EYMManagement.Application/Catalog/Children/CreateChild.cs) for an explicit `IUnitOfWork.SaveChangesAsync(ct)` in a Catalog write.

## Query projections and pagination

`TEntity` is the entity being queried. `TProjection` is the result type inferred from the `Expression<Func<TEntity, TProjection>> projection` passed by the caller. In [GetChild](../../../../src/EYMManagement.Application/Catalog/Children/GetChild.cs), the expression maps a `Child` to a `ChildDto`, so `TProjection` is `ChildDto`.

Application defines the filter, sort keys, and DTO projection. [CatalogRepository](../../../../src/EYMManagement.Infrastructure/Persistence/CatalogRepository.cs) applies them to a no-tracking EF Core query and calls `Select(projection)` before materializing results. Keep expressions translatable by SQL Server and keep `IQueryable` in Infrastructure. For a mutation, use the tracked entity lookup where applicable.

Follow [ListChildren](../../../../src/EYMManagement.Application/Catalog/Children/ListChildren.cs) and [PageFiltered](../../../../src/EYMManagement.Application/Catalog/Contracts/PageFiltered.cs) when extending Catalog reads.

- Preserve the existing collection route and its JSON array. Use a separate `GET <collection>/paged` route with the same view grant, DTO fields, filter semantics, and sort keys. Reuse the listing expressions in both handlers.
- Bind optional `page` and `pageSize` from query parameters. Reuse `CatalogPageValidation` for defaults of 1 and 25, a maximum page size of 100, and a guard against offsets above `int.MaxValue`. Invalid inputs return HTTP 400.
- Count the filtered query before slicing. Apply the existing deterministic sort, including the final ID key, before `Skip` and `Take`. Return `PageFiltered<TProjection>` with `items`, `page`, `pageSize`, and `totalCount`. A page past the last row returns HTTP 200 with empty `items` and the filtered count.

## Accounts and permissions

Follow [AccessAuthorization](../../../../src/EYMManagement.Api/Security/AccessAuthorization.cs) and [SessionTokenAuthenticationHandler](../../../../src/EYMManagement.Api/Security/SessionTokenAuthenticationHandler.cs). ASP.NET Core Identity manages accounts and roles. `POST /api/access/login` issues an opaque session-backed bearer token. The API reads it from the Authorization header and authenticates it through the registered session scheme.

Use exactly one `[Permission(function, action)]` on each Catalog route with the shared function and action codes. For example, both children list routes require `CHILD:VIEW`. Catalog authorization reads current grants and requires the exact grant even for an Administrator. Use the separate Administrator policy for protected access-management endpoints that manage accounts, roles, and grants. The login route allows anonymous access.

## Verify the contract

Use the [API acceptance suite](../../../../tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj) for HTTP binding, permissions, errors, and persistence. Use the [pagination suite](../../../../tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj) for list compatibility, filter and sort parity, invalid inputs, empty pages, and filtered totals. Check query and schema behavior against the SQL Server provider used by the project.
