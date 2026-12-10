# Domain

Domain sở hữu bất biến, giá trị nghiệp vụ và chuyển trạng thái. Dùng entity hoặc value object để biểu diễn quy tắc đúng cho mọi use case. Điều kiện cần truy vấn dữ liệu hoặc gọi module khác do Application điều phối. Kiểu Domain độc lập với ASP.NET Core, MediatR, FluentValidation, Identity và EF Core.

## Trạng thái và thông tin tạo, sửa

Mọi entity do dự án quản lý và lưu thành bản ghi riêng có đủ năm trường. Quy tắc gồm entity nghiệp vụ, tài khoản và role tùy chỉnh của Identity, entity phân quyền và phiên. Các kiểu Identity tùy chỉnh thực hiện hợp đồng tương đương bên Infrastructure.

| Trường | Quy tắc |
| --- | --- |
| `Status` | Định nghĩa trạng thái khởi tạo, tập giá trị và chuyển trạng thái theo từng entity. |
| `CreatedAt`, `UpdatedAt` | Lưu thời điểm UTC. Khi tạo, hai giá trị bằng nhau. |
| `CreatedBy`, `UpdatedBy` | Lưu ID ổn định của tác nhân thực hiện, theo kiểu ID của dự án. Khi tạo, hai giá trị bằng nhau. |

Khi ghi cập nhật, giữ cặp trường tạo và cập nhật cặp trường sửa trong cùng thao tác. Quy tắc này áp dụng cả khi trạng thái thay đổi. Các dự án có thể dùng chung base class hoặc interface cho bốn trường theo dõi tạo và sửa. Giữ kiểu `Status` theo nghiệp vụ của từng entity. Cơ chế lưu nằm trong [Infrastructure](infrastructure.md).

## Ví dụ Orders

`Order.ChangeShippingAddress` là lối vào duy nhất để đổi địa chỉ đơn hàng. Ví dụ dùng `Version` làm concurrency token. Application [đọc và gọi hành vi](application.md), Infrastructure cấu hình token và chuyển xung đột lúc lưu về lỗi dùng case.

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
            throw new OrderStateConflictException("Đơn đã hủy không thể đổi địa chỉ.");

        ShippingAddress = RequireAddress(address);
        Version++;
    }

    private static string RequireAddress(string value) =>
        !string.IsNullOrWhiteSpace(value)
            ? value.Trim()
            : throw new ArgumentException("Cần có địa chỉ giao hàng.", nameof(value));
}

public sealed class OrderStateConflictException(string message) : Exception(message);
```

Kiểm tra trạng thái được phép, trạng thái từ chối và dữ liệu giữ nguyên khi chuyển trạng thái thất bại. Domain exception chỉ diễn đạt lỗi nghiệp vụ. [API](api.md) quyết định status và body HTTP.
