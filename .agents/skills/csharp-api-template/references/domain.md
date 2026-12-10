# Domain

Domain owns invariants, business values, and state transitions. Use entities or value objects for rules that apply across use cases. Application coordinates conditions that require a data query or another module. Domain types remain independent of ASP.NET Core, MediatR, FluentValidation, Identity, and EF Core.

## Status and audit fields

Every project-managed entity persisted as a separate record has all five fields. This includes business entities, customized Identity accounts and roles, permission entities, and sessions. Customized Identity types fulfill the equivalent contract in Infrastructure.

| Field | Rule |
| --- | --- |
| `Status` | Define the initial status, allowed values, and transitions for each entity. |
| `CreatedAt`, `UpdatedAt` | Store UTC timestamps. Both values match on creation. |
| `CreatedBy`, `UpdatedBy` | Store the actor's stable ID using the project's ID type. Both values match on creation. |

On update, preserve the creation fields and set the modification fields in the same operation. This applies to status changes as well. A project can share a base class or interface for the four audit fields. Choose the `Status` type according to each entity's business rules. [Infrastructure](infrastructure.md) handles persistence.

## Orders example

`Order.ChangeShippingAddress` is the only entry point for changing an order's address. The example uses `Version` as a concurrency token. Application [loads the order and calls the behavior](application.md). Infrastructure configures the token and maps save conflicts to a use-case error.

```csharp
public interface IAuditedRecord
{
    DateTimeOffset CreatedAt { get; }
    DateTimeOffset UpdatedAt { get; }
    string CreatedBy { get; }
    string UpdatedBy { get; }
}

public enum OrderStatus { Pending, Cancelled }

public sealed class Order : IAuditedRecord
{
    public Order(Guid id, Guid customerId, string shippingAddress, OrderStatus status = OrderStatus.Pending)
    {
        Id = id;
        CustomerId = customerId;
        Status = status;
        ShippingAddress = RequireAddress(shippingAddress);
    }

    public Guid Id { get; }
    public Guid CustomerId { get; }
    public string ShippingAddress { get; private set; }
    public OrderStatus Status { get; private set; }
    public int Version { get; private set; } = 1;
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public string CreatedBy { get; private set; } = null!;
    public string UpdatedBy { get; private set; } = null!;

    public void ChangeShippingAddress(string address)
    {
        if (Status == OrderStatus.Cancelled)
            throw new OrderStateConflictException("A cancelled order cannot change its shipping address.");

        ShippingAddress = RequireAddress(address);
        Version++;
    }

    private static string RequireAddress(string value) =>
        !string.IsNullOrWhiteSpace(value)
            ? value.Trim()
            : throw new ArgumentException("A shipping address is required.", nameof(value));
}

public sealed class OrderStateConflictException(string message) : Exception(message);
```

Verify the allowed and rejected states and confirm a rejected transition preserves the data. Domain exceptions express business failures. [API](api.md) determines the HTTP status and response body.
