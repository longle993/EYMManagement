# Infrastructure

Infrastructure implements [Application](application.md) interfaces using EF Core or external integrations. Configure the provider, mappings, migrations, Identity, session storage, and DI. Shared data operations receive predicates, ordering, paging, and projections from Application. Repository names and implementations reflect storage primitives. Express business criteria in Application use cases.

## EF Core and unit of work

- Register `DbContext` with a scoped lifetime. A use case's repositories and `IUnitOfWork` share that context. The unit of work saves business changes when Application calls it.
- Use `AsNoTracking()` for reads and tracked queries when a command needs to update an entity. Execute expressions and materialize results in Infrastructure. Verify translation with the project's provider.
- Apply sorting before `Skip/Take`. Pagination needs stable ordering. Project to the DTO before materializing the query.
- In the Orders example, map `Id`, `CustomerId`, and `Version` explicitly. Configure `Version` with `IsConcurrencyToken()`. At the save boundary, map `DbUpdateConcurrencyException` to Application's `UseCaseConflictException`. Let unexpected write errors reach middleware for logging and a generic response.
- Use a transaction when multiple saves need to commit together. If provider retries are enabled, execute the entire transaction through the appropriate execution strategy.

```csharp
public sealed class EfRepository<TEntity>(DbContext db)
    : IReadRepository<TEntity>, IWriteRepository<TEntity> where TEntity : class
{
    public Task<TEntity?> FirstOrDefaultAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        db.Set<TEntity>().AsNoTracking().FirstOrDefaultAsync(predicate, ct);

    public Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        db.Set<TEntity>().AsNoTracking().AnyAsync(predicate, ct);

    public Task<TEntity?> FirstOrDefaultForUpdateAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        db.Set<TEntity>().AsTracking().FirstOrDefaultAsync(predicate, ct);

    public async Task<IReadOnlyList<TProjection>> ReadPageAsync<TSort, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TProjection>> selector,
        int offset, int limit, CancellationToken ct) =>
        await db.Set<TEntity>().AsNoTracking().Where(predicate).OrderBy(sort)
            .Skip(offset).Take(limit).Select(selector).ToListAsync(ct);
}

public sealed class EfUnitOfWork(DbContext db) : IUnitOfWork
{
    public async Task<int> SaveChangesAsync(CancellationToken ct)
    {
        try
        {
            return await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new UseCaseConflictException("The data has changed.", ex);
        }
    }
}
```

## Status and audit fields

Map `Status`, `CreatedAt`, `UpdatedAt`, `CreatedBy`, and `UpdatedBy` for each project-managed entity persisted as a separate record. The example uses UTC `DateTimeOffset` and a string actor ID. Set both audit pairs to the same values on creation. On update, preserve creation data and set modification data in the same statement or transaction as the change. Initial status and transitions follow the entity's business rules.

Use a shared mechanism at the EF Core save boundary, such as an interceptor or a context override, in every applicable context, including Identity. Use a lifetime compatible with the actor and clock.

```csharp
public sealed class AuditSaveChangesInterceptor(ICurrentActor actor, IUtcClock clock)
    : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData, InterceptionResult<int> result)
    {
        Apply(eventData.Context);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Apply(eventData.Context);
        return ValueTask.FromResult(result);
    }

    private void Apply(DbContext? db)
    {
        if (db is null)
            return;

        var utcNow = clock.UtcNow.ToUniversalTime();
        foreach (var entry in db.ChangeTracker.Entries<IAuditedRecord>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Property(x => x.CreatedAt).CurrentValue = utcNow;
                entry.Property(x => x.CreatedBy).CurrentValue = actor.Id;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Property(x => x.CreatedAt).IsModified = false;
                entry.Property(x => x.CreatedBy).IsModified = false;
            }
            else
            {
                continue;
            }

            entry.Property(x => x.UpdatedAt).CurrentValue = utcNow;
            entry.Property(x => x.UpdatedBy).CurrentValue = actor.Id;
        }
    }
}
```

Assign audit fields explicitly in `ExecuteUpdate`, bulk imports, migration-based seeds, and direct SQL. These operations bypass `SaveChanges`. Capture UTC time and actor ID in the same operation. When migrating existing records, preserve existing audit data. Document how missing values are filled from historical data or from the migration timestamp and system actor, then enforce required constraints. [EF Core interceptors](https://learn.microsoft.com/en-us/ef/core/logging-events-diagnostics/interceptors) · [EF Core ExecuteUpdate](https://learn.microsoft.com/en-us/ef/core/saving/execute-insert-update-delete)

## Identity, sessions, and permission schema

Use `UserManager`, `SignInManager`, and `RoleManager` through adapters. If account creation and role assignment each save automatically, run both in a single transaction on the same Identity context. Roll back the entire transaction if role assignment fails. Apply the same auditing mechanism to Identity saves. Map the custom Identity role entity to `Roles` and use the Identity user–role table to find current memberships. Explicitly define and map project-managed join entities so audit rules apply.

| Table | Keys and purpose |
| --- | --- |
| `Function` | `Id`, unique `Code`. Represents a function, such as `Orders`. |
| `SystemAction` | `Id`, unique `Code`. Represents an action, such as `Update`. |
| `ActionInFuction` | `Id`, FK `FunctionId`, FK `SystemActionId`. Unique function–action pair. |
| `Roles` | Identity role table with key `Id`. |
| `Permission` | FK `RoleId`, FK `ActionInFuctionId`. Unique key pair representing a grant. |

Add the five required fields to these tables. Seed stable codes matching attribute constants and check that rerunning the seed is safe. Read current users, roles, functions, actions, associations, and grants from the database. Include only active roles and records. Look up permissions by function–action pair. Return those facts to Application and API for the decision. When an endpoint allows Admin bypass, the account, Admin role, and function–action pair must all be active. [Identity table mappings](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/customize-identity-model)

Choose an OAuth 2.0/OpenID Connect issuer integrated with Identity. When issuing a token, associate the account ID `sub` with the session ID `sid` or its equivalent. Store session status in a store shared by all instances. On sign-out, update the current session status and revoke refresh tokens in the same session scope. On every JWT-authenticated request, the API checks that the session belongs to the account and is still active. The issuer applies the same check before accepting a refresh. Verify that a token from another session still works and that the next request from the signed-out session is rejected. [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009.html#section-3)

Verify data with the actual provider or the same provider in a test environment. Check expression translation, pagination order, a single save, unchanged data when a write is rejected, UTC and audit actors, repeatable seeding, account transactions, and session and permission revocation cases.
