---
name: csharp-api-template
description: Use when starting, extending, repairing, or reviewing a C# ASP.NET Core Minimal API project that uses Clean Architecture, EF Core, MediatR, FluentValidation, or JWT and Identity permissions.
---

# Clean Architecture cho C# Minimal API

Dùng skill để khởi tạo dự án, thêm endpoint, sửa lỗi, refactor hoặc review. Giữ hợp đồng của bên gọi hiện tại trong mọi thay đổi cấu trúc. Trước khi làm việc, xác định project đích và phiên bản .NET, package, EF Core provider và cơ chế xác thực từ cấu hình của repo.

Với EYMManagement, đọc [cơ chế hiện hành và các điểm khác với mẫu tái sử dụng](vi/eymmanagement.md). Áp dụng quy ước của dự án về xử lý HTTP, use case, lưu dữ liệu, xác thực, phân quyền, audit và kiểm thử. Chọn quy trình ứng dụng theo [AGENTS.md](../../../../AGENTS.md).

## Đọc theo lớp

| Spec | Phạm vi |
| --- | --- |
| [API](vi/api.md) | Minimal API, request binding, OpenAPI, Serilog, ProblemDetails, JWT và permission attribute |
| [Application](vi/application.md) | Module, Contracts, MediatR, FluentValidation, interface dữ liệu và lần lưu tường minh |
| [Domain](vi/domain.md) | Entity, bất biến, trạng thái và thông tin tạo, sửa |
| [Infrastructure](vi/infrastructure.md) | EF Core, identity store, phiên, schema quyền, audit và migration |

Đọc [quy trình](vi/PLAN.md) để chọn cách làm. Với thay đổi xuyên tầng, đọc tất cả spec liên quan và lần theo luồng ví dụ Orders–Customers. Áp dụng chiều tham chiếu `Application → Domain`, `Infrastructure → Application/Domain` và `API → Application`. API tham chiếu Infrastructure tại nơi cấu hình DI. Domain độc lập với ASP.NET Core, EF Core và MediatR.

## Quy ước của mẫu tái sử dụng

- Khai báo toàn bộ nguồn dữ liệu HTTP trong `*Request.cs`. Minimal API bind bằng `[AsParameters]`, nhận handler qua DI và chỉ gọi `handler.Handler(request, ct)` trong thân endpoint. Handler API chuyển request sang command hoặc query. Middleware tạo `ProblemDetails` cho lỗi.
- Application điều phối use case. Module trao đổi qua interface và DTO công khai của `Contracts`. Domain giữ bất biến và chuyển trạng thái của entity. Infrastructure thực thi predicate, sắp xếp và projection do Application truyền vào. `DbContext` và `IQueryable` ở Infrastructure.
- Command handler gọi `IUnitOfWork.SaveChangesAsync(ct)` tường minh sau khi hoàn tất nghiệp vụ. Mọi entity lưu thành bản ghi riêng do dự án quản lý có `Status`, `CreatedAt`, `UpdatedAt`, `CreatedBy` và `UpdatedBy`.
- JWT Bearer xác thực token và phiên. Identity quản lý tài khoản và role. Dùng `[Permission(function, action, allowAdmin: ...)]` cho endpoint có quyền theo action. Kiểm tra quyền hiện hành từ `SystemAction`, `Function`, `ActionInFuction`, `Roles` và `Permission`. `allowAdmin` mặc định `false`.

Trước khi bàn giao, kiểm chứng bằng điểm vào thực tế. Bao phủ hợp đồng HTTP, binding và validation, kết quả phân quyền, hành vi Domain và dữ liệu đã lưu theo phạm vi thay đổi. Với refactor, so sánh cùng các ca trước và sau thay đổi.
