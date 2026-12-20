# API EYMManagement

EYMManagement dùng .NET 10 Minimal API, MediatR, FluentValidation, ASP.NET Core Identity và EF Core với SQL Server. Các cấu hình môi trường trong repo và fixture kiểm thử HTTP dùng SQL Server LocalDB. Xem [runbook API](../../../../../src/EYMManagement.Api/README.md) để cấu hình, chạy migration và chuẩn bị môi trường kiểm thử. [Bản EN áp dụng](../eymmanagement.md)

## Các điểm khác với mẫu tái sử dụng

| Chủ đề | Mẫu tái sử dụng hoặc hướng dẫn trước đây | Quy ước hiện hành của EYMManagement |
| --- | --- | --- |
| Xử lý HTTP | Một phương thức `handler.Handler(request, ct)` với toàn bộ đầu vào trong request DTO | CRUD của Catalog gọi các phương thức endpoint có scope, chẳng hạn `Handler`, `List`, `Page` và `Delete`. Nhập Excel đọc workbook thô qua `HttpContext` và trả báo cáo preview riêng khi hợp đồng yêu cầu. |
| Use case và lưu dữ liệu | Dùng MediatR và gọi lưu tường minh ở command | CRUD của Catalog dùng `ISender`, pipeline validation và `IUnitOfWork.SaveChangesAsync(ct)` cho các lần ghi thông thường. Access gọi trực tiếp `AccessUseCases`. Store ở Infrastructure quản lý các lần ghi Identity và giao dịch tương ứng. |
| Xác thực | Tài liệu dự án cũ mô tả opaque bearer token. Mẫu tái sử dụng dùng issuer OAuth 2.0/OpenID Connect và claim phiên. | Login phát JWT có chữ ký, hiệu lực 900 giây. JwtBearer xác minh JWT rồi đối chiếu digest của token với phiên hiện tại trong cơ sở dữ liệu. API hiện chưa có endpoint refresh hoặc logout. |
| Phân quyền | `[Permission(function, action, allowAdmin: ...)]` và tên bảng minh họa `ActionInFuction` | Mỗi route Catalog khai báo đúng một `[Permission(function, action)]` trong policy Catalog. Tên bảng thực tế là `ActionInFunction`. Policy Administrator riêng bảo vệ các route quản trị Access. Thành viên Administrator vẫn cần đúng quyền Catalog. |
| Lỗi và audit | `ApiProblems`, `UseSerilogRequestLogging()` và trường audit minh họa kiểu `DateTimeOffset` | `CatalogProblemHandler` và status-code pages tạo phản hồi lỗi theo hợp đồng dự án. Host ghi mẫu route tĩnh và trace ID cục bộ. Các bản ghi được audit dùng `DateTime` UTC, cột `datetime2` và interceptor theo scope khi lưu. |
| Lưu trữ và kiểm thử | Ví dụ độc lập với provider và một thao tác liệt kê | Khi khởi động, ứng dụng chạy migration SQL Server và yêu cầu `READ_COMMITTED_SNAPSHOT`. Catalog giữ route trả mảng và có route `/paged` riêng. Hai project test nghiệm thu HTTP và phân trang dùng database LocalDB riêng cho kiểm thử. |

Áp dụng các quy ước trên trong EYMManagement. Ví dụ Orders–Customers minh họa các mẫu dùng cho dự án khác.

## Lần theo một endpoint

- Dùng [ChildEndpoints](../../../../../src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs) làm ví dụ cho JSON Catalog. Bind route, query và body qua kiểu request và `[AsParameters]` khi cần. Phương thức endpoint ánh xạ đầu vào sang command hoặc query của `ISender` và trả HTTP result có kiểu. Với workbook thô, xem [ImportEndpoints](../../../../../src/EYMManagement.Api/Catalog/Children/Import/ImportEndpoints.cs).
- Giữ status, JSON hoặc workbook và header của từng route. Dùng `CatalogProblems(...)` và helper OpenAPI hiện có cho metadata. [CatalogProblemHandler](../../../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs) trả `application/problem+json` có `code`, `traceId` và `errors` theo trường khi có. [Program.cs](../../../../../src/EYMManagement.Api/Program.cs) cấu hình JSON nghiêm ngặt, status-code pages, xác thực, phân quyền và OpenAPI trong Development.
- Xem [đăng ký Application](../../../../../src/EYMManagement.Application/DependencyInjection.cs) để dùng FluentValidation và MediatR, và [CreateChild](../../../../../src/EYMManagement.Application/Catalog/Children/CreateChild.cs) để gọi lưu tường minh trong Catalog. Domain giữ bất biến của entity. [AccessEndpoints](../../../../../src/EYMManagement.Api/Access/AccessEndpoints.cs) gọi trực tiếp [AccessUseCases](../../../../../src/EYMManagement.Application/Access/AccessUseCases.cs). Xem [các store Access](../../../../../src/EYMManagement.Infrastructure/Access/) để giữ đúng ranh giới ghi Identity và giao dịch.

## Projection và phân trang

Application định nghĩa bộ lọc, thứ tự và biểu thức projection. Trong [GetChild](../../../../../src/EYMManagement.Application/Catalog/Children/GetChild.cs), biểu thức ánh xạ `Child` thành `ChildDto`, nên EF Core nhận `TEntity` là `Child` và `TProjection` là `ChildDto`. [CatalogRepository](../../../../../src/EYMManagement.Infrastructure/Persistence/CatalogRepository.cs) áp dụng biểu thức trên truy vấn không tracking và gọi `Select(projection)` trước khi lấy dữ liệu. Giữ `IQueryable` trong Infrastructure, dùng biểu thức SQL Server dịch được và truy vấn có tracking khi cần sửa entity.

- Giữ route danh sách trả mảng JSON. Dùng `GET <collection>/paged` riêng, với cùng quyền xem, DTO, bộ lọc và thứ tự. Dùng lại biểu thức truy vấn như trong [ListChildren](../../../../../src/EYMManagement.Application/Catalog/Children/ListChildren.cs).
- `CatalogPageValidation` đặt mặc định `page = 1`, `pageSize = 25`, giới hạn `pageSize` tối đa 100 và chặn offset lớn hơn `int.MaxValue`. Đầu vào sai trả HTTP 400.
- Đếm số bản ghi khớp bộ lọc trước khi lấy trang. Sắp xếp ổn định đến khóa ID cuối cùng trước `Skip` và `Take`. [PageFiltered](../../../../../src/EYMManagement.Application/Catalog/Contracts/PageFiltered.cs) trả `items`, `page`, `pageSize` và `totalCount`. Trang vượt quá dữ liệu trả HTTP 200, `items` rỗng và số lượng đã lọc.

## Tài khoản và quyền

ASP.NET Core Identity quản lý tài khoản và role. [SessionTokenIssuer](../../../../../src/EYMManagement.Api/Security/SessionTokenIssuer.cs) phát JWT có chữ ký sau khi `POST /api/access/login` ẩn danh thành công. Client gửi `Authorization: Bearer <accessToken>`. Sau khi xác minh JWT, [AccessJwtSettings](../../../../../src/EYMManagement.Api/Security/AccessJwtSettings.cs) xác định tài khoản hiện tại qua [AccessSessionStore](../../../../../src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs). Store kiểm tra digest của token, thời hạn, trạng thái hoạt động của phiên và tài khoản, cùng security stamp hiện tại.

Mỗi route Catalog có đúng một `[Permission(function, action)]` với mã chức năng và hành động dùng chung. [CatalogPermissionHandler](../../../../../src/EYMManagement.Api/Security/CatalogPermissionHandler.cs) kiểm tra quyền hiện hành của mọi tài khoản, kể cả Administrator. Hai route danh sách Children dùng `CHILD:VIEW`. Nhập và xuất dùng lần lượt `CHILD:IMPORT` và `CHILD:EXPORT`. [AccessAuthorization](../../../../../src/EYMManagement.Api/Security/AccessAuthorization.cs) đăng ký policy Administrator riêng cho quản trị tài khoản, role và quyền.

## Lưu trữ và audit

[CatalogDbContext](../../../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs) chạy migration lúc khởi động và kiểm tra thiết lập isolation của database. [AccessModel](../../../../../src/EYMManagement.Infrastructure/Access/AccessModel.cs) ánh xạ các bản ghi tài khoản, role, thành viên, phiên, chức năng, hành động và quyền. [AuditSaveChangesInterceptor](../../../../../src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs) ghi thời điểm UTC và actor ID cho thay đổi có tracking của `IAuditedRecord`, đồng thời giữ nguyên thông tin tạo khi cập nhật. Kiểm tra riêng audit nếu thay đổi thao tác ghi ngoài lần lưu có tracking.

## Kiểm chứng hợp đồng

Dùng [bộ test nghiệm thu API](../../../../../tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj) để kiểm tra binding HTTP, quyền, lỗi và lưu trữ. Dùng [bộ test phân trang](../../../../../tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj) để kiểm tra tính tương thích, bộ lọc, thứ tự, đầu vào sai, trang rỗng và tổng số bản ghi đã lọc. [Cấu hình workflow](../../../../../workflow.project.json) chọn project nghiệm thu làm lệnh test. Chạy riêng project phân trang khi thay đổi ảnh hưởng các luồng đọc đó.
