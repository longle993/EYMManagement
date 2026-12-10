# Application

Tổ chức theo module và use case. Với mỗi command hoặc query, đặt type lời gọi, handler, validator, DTO kết quả và interface cần thiết gần nhau. Dùng MediatR điều phối, FluentValidation kiểm tra đầu vào trong `IPipelineBehavior<TRequest, TResponse>` và truyền `CancellationToken` qua validator, handler, contract và thao tác dữ liệu. Đăng ký validator theo assembly và gọi `ValidateAsync`. Với các validator dùng chung scoped `DbContext`, thực thi tuần tự. Khi validation thất bại, trả lỗi qua cơ chế chung đã chọn, ví dụ ném `FluentValidation.ValidationException` để middleware chuẩn hóa.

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

## Giao tiếp giữa module

Module cung cấp sở hữu interface và DTO trong `Contracts`. Ví dụ, Orders kiểm tra khách hàng bằng `Customers.Contracts.ICustomerQueries`. Implementation trong Customers tự đọc dữ liệu của Customers. Áp dụng quy tắc này cả khi các module dùng chung database và assembly. Với danh sách, cân nhắc contract nhận nhiều ID để tránh một truy vấn cho mỗi dòng. Dùng quyền theo tài nguyên trong use case khi endpoint chỉ kiểm tra quyền theo action.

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

Đặt `ICustomerQueries` và `OrderEligibility` dưới namespace `Modules.Customers.Contracts`. Đặt repository, unit of work, actor và clock trong phần Abstractions. Bổ sung các primitive ghi dùng chung khi use case cần. Application chỉ định predicate, thứ tự, phân trang và projection. Dùng thứ tự có khóa phân biệt để phân trang ổn định. Kiểm tra `offset ≥ 0` và giới hạn kích thước trang bằng validator. Interface trả dữ liệu đã materialize. `FirstOrDefaultForUpdateAsync` lấy entity được theo dõi để cập nhật. Các thao tác đọc dùng chế độ chỉ đọc.

## Ví dụ cập nhật địa chỉ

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
            ?? throw new ResourceNotFoundException("Không tìm thấy đơn hàng.");

        if (order.Version != command.ExpectedVersion)
            throw new UseCaseConflictException("Phiên bản đơn hàng đã thay đổi.");

        var eligibility = await customers.GetOrderEligibilityAsync(order.CustomerId, ct);
        if (!eligibility.CanPlaceOrders)
            throw new UseCaseConflictException("Khách hàng không đủ điều kiện.");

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

Command ngoài cùng sở hữu lần lưu tường minh. Module được gọi chuẩn bị dữ liệu hoặc thực hiện contract theo phạm vi giao dịch đã chốt. Repository và query handler tránh commit. Với use case cần nhiều lần lưu nhưng cùng kết quả giao dịch, dùng port transaction và để Infrastructure triển khai. Khi thêm quyền theo tài nguyên cho ví dụ, lấy phạm vi của caller từ ngữ cảnh đáng tin cậy và đưa vào predicate hoặc kiểm tra nghiệp vụ trước khi sửa.

## Tài khoản và phân quyền

Module Accounts điều phối tạo tài khoản, đăng nhập và đăng xuất qua interface. Mặc định, tạo tài khoản cần quyền quản lý tài khoản. Role ban đầu do server chọn hoặc do caller có thẩm quyền gán role chỉ định. Khi bật tự đăng ký, server gán role mặc định. Dùng Identity xác thực thông tin đăng nhập, và thành phần OAuth 2.0/OpenID Connect phát hành JWT theo luồng giao thức đã cấu hình.

Logout thu hồi phiên hiện tại và refresh token thuộc phiên đó. Xác định phiên từ JWT đã xác thực, hoặc từ chứng thực phiên mà issuer hỗ trợ. Các request sau logout kiểm tra trạng thái phiên từ kho dùng chung. Vì thu hồi cần áp dụng cho cả refresh, issuer phải kiểm tra cùng trạng thái phiên trước khi cấp token mới.

API dùng một port quyền của Accounts cho quyết định trước khi endpoint chạy. Application diễn đạt điều kiện truy cập. Infrastructure truy vấn user, role và grant hiện hành để cung cấp dữ liệu cho điều kiện đó. Xem [API](api.md) và [Infrastructure](infrastructure.md).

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
