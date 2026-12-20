---
name: csharp-api-template
description: Use when starting, extending, repairing, or reviewing a C# ASP.NET Core Minimal API project that uses Clean Architecture, EF Core, MediatR, FluentValidation, or JWT and Identity permissions.
---

# Clean Architecture for C# Minimal APIs

Use this skill to start a project, add endpoints, fix defects, refactor, or review code. Preserve callers' contracts during structural changes. Identify the target project, .NET version, packages, EF Core provider, and authentication mechanism from the repository configuration before making changes.

For EYMManagement, start with the [project reference and differences from the reusable template](references/eymmanagement.md). Follow the project conventions for HTTP dispatch, use cases, saves, authentication, permissions, auditing, and tests. Use the application workflow selected by the repository's `AGENTS.md`.

## Layer references

| Reference | Scope |
| --- | --- |
| [API](references/api.md) | Minimal APIs, request binding, OpenAPI, Serilog, ProblemDetails, JWT, and the permission attribute |
| [Application](references/application.md) | Modules, Contracts, MediatR, FluentValidation, data interfaces, and explicit saves |
| [Domain](references/domain.md) | Entities, invariants, status, and creation and modification fields |
| [Infrastructure](references/infrastructure.md) | EF Core, Identity storage, sessions, permission schema, auditing, and migrations |

Read the [workflow](PLAN.md) to choose an approach. For changes spanning layers, read each relevant reference and trace the Orders–Customers example. Follow these dependency directions: `Application → Domain`, `Infrastructure → Application/Domain`, and `API → Application`. API references Infrastructure at the DI composition root. Domain remains independent of ASP.NET Core, EF Core, and MediatR.

## Reusable template conventions

- Declare every HTTP data source in `*Request.cs`. Bind it with `[AsParameters]`, resolve the handler through DI, and call only `handler.Handler(request, ct)` in the endpoint body. The API handler maps the request to a command or query. Middleware produces `ProblemDetails` for errors.
- Application coordinates the use case. Modules communicate through public interfaces and DTOs in `Contracts`. Domain owns entity invariants and transitions. Infrastructure executes predicates, sorting, and projections supplied by Application. Keep `DbContext` and `IQueryable` in Infrastructure.
- The command handler explicitly calls `IUnitOfWork.SaveChangesAsync(ct)` after completing business operations. Every project-managed entity persisted as a separate record has `Status`, `CreatedAt`, `UpdatedAt`, `CreatedBy`, and `UpdatedBy`.
- JWT Bearer validates the token and session. Identity manages accounts and roles. Use `[Permission(function, action, allowAdmin: ...)]` on endpoints that require action-level permissions. Check current permissions through `SystemAction`, `Function`, `ActionInFuction`, `Roles`, and `Permission`. The default for `allowAdmin` is `false`.

Verify changes through their normal entry points before handoff. Cover the HTTP contract, binding and validation, authorization outcomes, Domain behavior, and persisted data as applicable. For refactoring, compare the same cases before and after the change.

[Vietnamese reference for readers](references/vi.md)
