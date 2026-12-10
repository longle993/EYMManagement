# Application

Organize code by module and use case. Keep the request type, handler, validator, result DTO, and necessary interfaces together for each command or query. Use MediatR for dispatch and FluentValidation for input validation in `IPipelineBehavior<TRequest, TResponse>`. Pass `CancellationToken` through validators, handlers, contracts, and data operations. Register validators by assembly and call `ValidateAsync`. Run validators sequentially when they share a scoped `DbContext`. Route validation failures through the chosen common error mechanism, for example by throwing `FluentValidation.ValidationException` for middleware to normalize.

```text
Application/
  Modules/
    Orders/
      UpdateOrder/
      ListOrders/
    Customers/
      Contracts/
      ...
    Accounts/
      Contracts/
      ...
  Abstractions/
```

## Communication between modules

The providing module owns the interfaces and DTOs in `Contracts`. In this example, Orders checks customers through `Customers.Contracts.ICustomerQueries`. The Customers implementation reads its own data. Apply this rule when modules share a database and assembly. For lists, consider accepting multiple IDs in one contract to avoid a query per row. Enforce resource-level access in the use case when the endpoint checks action permissions alone.

```csharp
public sealed record OrderEligibility(bool CanPlaceOrders);

public interface ICustomerQueries
{
    Task<OrderEligibility> GetOrderEligibilityAsync(Guid customerId, CancellationToken ct);
}

public interface IReadRepository<TEntity> where TEntity : class
{
    Task<TEntity?> FirstOrDefaultAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct);
    Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct);
    Task<IReadOnlyList<TProjection>> ReadPageAsync<TSort, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TProjection>> selector,
        int offset, int limit, CancellationToken ct);
}

public interface IWriteRepository<TEntity> where TEntity : class
{
    Task<TEntity?> FirstOrDefaultForUpdateAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct);
}

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken ct);
}

public interface ICurrentActor { string Id { get; } }
public interface IUtcClock { DateTimeOffset UtcNow { get; } }
```

Place `ICustomerQueries` and `OrderEligibility` in the `Modules.Customers.Contracts` namespace. Place repository, unit of work, actor, and clock interfaces in Abstractions. Add shared write primitives as use cases require them. Application specifies predicates, ordering, paging, and projections. Use an order with a unique key for stable pagination. Validate `offset ≥ 0` and bound the page size. Interfaces return materialized data. `FirstOrDefaultForUpdateAsync` loads a tracked entity for mutation. Read operations use read-only queries.

## Updating a shipping address

```csharp
public sealed record UpdateOrderCommand(Guid OrderId, int ExpectedVersion, string ShippingAddress)
    : IRequest;

public sealed class UpdateOrderValidator : AbstractValidator<UpdateOrderCommand>
{
    public UpdateOrderValidator()
    {
        RuleFor(x => x.OrderId).NotEmpty();
        RuleFor(x => x.ExpectedVersion).GreaterThan(0);
        RuleFor(x => x.ShippingAddress).NotEmpty().MaximumLength(200);
    }
}

public sealed class UpdateOrderCommandHandler(
    IWriteRepository<Order> orders, ICustomerQueries customers, IUnitOfWork unitOfWork)
    : IRequestHandler<UpdateOrderCommand>
{
    public async Task Handle(UpdateOrderCommand command, CancellationToken ct)
    {
        var order = await orders.FirstOrDefaultForUpdateAsync(x => x.Id == command.OrderId, ct)
            ?? throw new ResourceNotFoundException("Order not found.");

        if (order.Version != command.ExpectedVersion)
            throw new UseCaseConflictException("The order version has changed.");

        var eligibility = await customers.GetOrderEligibilityAsync(order.CustomerId, ct);
        if (!eligibility.CanPlaceOrders)
            throw new UseCaseConflictException("The customer cannot place orders.");

        try
        {
            order.ChangeShippingAddress(command.ShippingAddress);
        }
        catch (OrderStateConflictException ex)
        {
            throw new UseCaseConflictException(ex.Message, ex);
        }

        await unitOfWork.SaveChangesAsync(ct);
    }
}

public sealed class ResourceNotFoundException(string message) : Exception(message);
public sealed class UseCaseConflictException(string message, Exception? inner = null)
    : Exception(message, inner);

public sealed record OrderListItem(Guid Id, string ShippingAddress);

public sealed record ListOrdersQuery(Guid CustomerId, int Offset, int Limit)
    : IRequest<IReadOnlyList<OrderListItem>>;

public sealed class ListOrdersValidator : AbstractValidator<ListOrdersQuery>
{
    public ListOrdersValidator()
    {
        RuleFor(x => x.CustomerId).NotEmpty();
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Limit).InclusiveBetween(1, 100);
    }
}

public sealed class ListOrdersQueryHandler(IReadRepository<Order> orders)
    : IRequestHandler<ListOrdersQuery, IReadOnlyList<OrderListItem>>
{
    public Task<IReadOnlyList<OrderListItem>> Handle(ListOrdersQuery query, CancellationToken ct) =>
        orders.ReadPageAsync(x => x.CustomerId == query.CustomerId, x => x.Id,
            x => new OrderListItem(x.Id, x.ShippingAddress), query.Offset, query.Limit, ct);
}
```

The outer command owns the explicit save. A called module prepares data or fulfills its contract within the agreed transaction boundary. Repositories and query handlers leave commits to the command. For use cases that need several saves in one transaction, define a transaction port and implement it in Infrastructure. For resource authorization in this example, derive the caller's scope from a trusted context and apply it in the predicate or check access before modifying the order.

## Accounts and authorization

The Accounts module coordinates account creation, sign-in, and sign-out through interfaces. Account creation requires account-management permission by default. The server chooses the initial role, or a caller with role assignment authority specifies it. If self-registration is enabled, the server assigns the default role. Identity validates credentials, and the OAuth 2.0/OpenID Connect issuer issues JWTs using the configured protocol flow.

Sign-out revokes the active session and its refresh tokens. Identify the session from a validated JWT or issuer-supported session credentials. Later requests check its status in the shared store. The issuer checks the same status before issuing refreshed tokens.

API uses an Accounts authorization port to make decisions before executing an endpoint. Application expresses the access conditions. Infrastructure queries current users, roles, and grants to supply the facts. See [API](api.md) and [Infrastructure](infrastructure.md).

```csharp
public sealed record PermissionFacts(
    bool AccountActive, bool PairActive, bool IsActiveAdmin, bool HasActiveGrant);

public interface IPermissionFactsReader
{
    Task<PermissionFacts> ReadAsync(string subject, string function, string action, CancellationToken ct);
}

public sealed class PermissionAccess(IPermissionFactsReader facts)
{
    public async Task<bool> CanAccessAsync(string subject, string function, string action,
        bool allowAdmin, CancellationToken ct)
    {
        var current = await facts.ReadAsync(subject, function, action, ct);
        return current.AccountActive && current.PairActive &&
            (current.HasActiveGrant || (allowAdmin && current.IsActiveAdmin));
    }
}
```
