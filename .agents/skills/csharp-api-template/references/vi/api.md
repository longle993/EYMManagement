# API

API sở hữu HTTP contract, binding, auth middleware, permission attribute, OpenAPI và ánh xạ kết quả. Đăng ký Application và Infrastructure tại composition root. Map route theo nhóm module bằng Minimal API.

## Request và endpoint

Gom toàn bộ dữ liệu HTTP vào một `*Request.cs`. Đặt `[FromRoute]`, `[FromQuery]`, `[FromBody]`, `[FromHeader]` hoặc `[FromForm]` trên thành viên tương ứng. Dùng `[AsParameters]` cho request tổng hợp. Giữ body là một DTO riêng. ASP.NET Core cung cấp handler qua DI và `CancellationToken` theo request hiện tại. Handler API chuyển request thành message của [Application](application.md) và ánh xạ kết quả.

```csharp
public sealed class UpdateOrderRequest
{
    [FromRoute(Name = "orderId")]
    public Guid OrderId { get; init; }

    [FromQuery(Name = "expectedVersion")]
    public int ExpectedVersion { get; init; }

    [FromBody]
    public required UpdateOrderBody Body { get; init; }
}

public sealed record UpdateOrderBody(string ShippingAddress);

// Shape declared in OpenAPI for the ProblemDetails fields and extensions.
public sealed class ApiProblemResponse
{
    public required string Type { get; init; }
    public required string Title { get; init; }
    public required int Status { get; init; }
    public required string Code { get; init; }
    public required string TraceId { get; init; }
    public IReadOnlyDictionary<string, string[]>? Errors { get; init; }
}

public sealed class UpdateOrderEndpoint(ISender sender)
{
    public async Task<NoContent> Handler(UpdateOrderRequest request, CancellationToken ct)
    {
        await sender.Send(new UpdateOrderCommand(
            request.OrderId, request.ExpectedVersion, request.Body.ShippingAddress), ct);
        return TypedResults.NoContent();
    }
}
```

Ví dụ đăng ký route. `FunctionCodes.Orders` và `SystemActionCodes.Update` lần lượt trùng mã `Orders` và `Update` trong seed. Ví dụ bật quyền bỏ qua grant cho Admin. Chọn giá trị cho từng endpoint theo chính sách dự án.

```csharp
app.MapPut("/orders/{orderId:guid}",
    [Permission(FunctionCodes.Orders, SystemActionCodes.Update, allowAdmin: true)]
    ([AsParameters] UpdateOrderRequest request,
        [FromServices] UpdateOrderEndpoint handler,
        CancellationToken ct) => handler.Handler(request, ct))
    .Produces(StatusCodes.Status204NoContent)
    .Produces<ApiProblemResponse>(StatusCodes.Status400BadRequest, "application/problem+json")
    .Produces<ApiProblemResponse>(StatusCodes.Status401Unauthorized, "application/problem+json")
    .Produces<ApiProblemResponse>(StatusCodes.Status403Forbidden, "application/problem+json")
    .Produces<ApiProblemResponse>(StatusCodes.Status404NotFound, "application/problem+json")
    .Produces<ApiProblemResponse>(StatusCodes.Status409Conflict, "application/problem+json")
    .Produces<ApiProblemResponse>(StatusCodes.Status415UnsupportedMediaType, "application/problem+json")
    .Produces<ApiProblemResponse>(StatusCodes.Status500InternalServerError, "application/problem+json");
```

Đăng ký `UpdateOrderEndpoint` theo scope. Dùng DTO và status theo hợp đồng. `204` có body rỗng. Với `201`, tạo `Location` tới đúng endpoint đọc tài nguyên. `ApiProblemResponse` mô tả các trường chung và `errors` tùy chọn, dùng cho cả lỗi binding và validation của `400`. Kiểm tra OpenAPI cho route, query, body, scheme JWT và lỗi. Với route có constraint như `:guid`, giá trị sai định dạng có thể gây không khớp route và trả `404`. Lỗi parse query của route hợp lệ trả `400`. [Parameter binding](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/parameter-binding)

## Middleware và ProblemDetails

Đăng ký `AddProblemDetails()` và `AddExceptionHandler<ApiExceptionHandler>()` hoặc middleware tương đương theo phiên bản. Dùng `UseExceptionHandler()` trước authentication, authorization và endpoint. Cấu hình `RouteHandlerOptions.ThrowOnBadRequest = true` trong các môi trường để lỗi binding đi vào cùng đường ánh xạ. Giữ `BadHttpRequestException.StatusCode`. Dùng `UseStatusCodePages` cho lỗi HTTP chưa có body như route thiếu hoặc auth challenge. Giữ status và header như `WWW-Authenticate`. Với endpoint của issuer, giữ hợp đồng báo lỗi OAuth/OIDC của issuer.

| HTTP | `code` | Nguồn |
| --- | --- | --- |
| 400 | `binding_failed` | JSON hoặc tham số HTTP không bind được |
| 400 | `validation_failed` | FluentValidation. Ghi `errors` theo tên trường |
| 401 | `unauthenticated` | JWT thiếu, không hợp lệ, hết hạn hoặc phiên bị thu hồi |
| 403 | `forbidden` | Đã xác thực và thiếu quyền |
| 404 | `resource_not_found` | Use case báo không thấy tài nguyên |
| 404 | `route_not_found` | Không có endpoint phù hợp |
| 409 | `conflict` | Xung đột trạng thái hoặc đồng thời |
| 415 | `unsupported_media_type` | Sai loại nội dung |
| 500 | `server_error` | Lỗi bất ngờ. Trả thông báo chung |

Để middleware xử lý lỗi phát sinh từ binding, Application và Domain. Giữ ngữ nghĩa hủy request của host. Khi dùng `ProblemDetails`, trả `application/problem+json` và ghi `code`, `traceId` cùng `errors` cho validation. Tên trường trong `errors` theo hợp đồng wire. Ví dụ dùng `JsonNamingPolicy.CamelCase` cho thuộc tính đơn và cần mapping tường minh nếu hợp đồng có tên khác hoặc đường dẫn lồng nhau. Dùng thông báo validation phù hợp để trả cho client.

```csharp
public static class ApiProblems
{
    public static ProblemDetails Create(HttpContext http, int status, string code, string title)
    {
        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Type = $"/problems/{code}"
        };
        problem.Extensions["code"] = code;
        problem.Extensions["traceId"] = Activity.Current?.Id ?? http.TraceIdentifier;
        return problem;
    }

    public static Task WriteAsync(HttpContext http, ProblemDetails problem) =>
        Results.Problem(problem).ExecuteAsync(http);

    public static ProblemDetails ForEmptyResponse(HttpContext http)
    {
        var status = http.Response.StatusCode;
        return status switch
        {
            400 => Create(http, status, "binding_failed", "Yêu cầu không hợp lệ."),
            401 => Create(http, status, "unauthenticated", "Cần xác thực."),
            403 => Create(http, status, "forbidden", "Không có quyền truy cập."),
            404 when http.GetEndpoint() is null =>
                Create(http, status, "route_not_found", "Không tìm thấy đường dẫn."),
            404 => Create(http, status, "resource_not_found", "Không tìm thấy tài nguyên."),
            409 => Create(http, status, "conflict", "Dữ liệu xung đột."),
            415 => Create(http, status, "unsupported_media_type", "Loại nội dung không được hỗ trợ."),
            500 => Create(http, status, "server_error", "Đã xảy ra lỗi máy chủ."),
            _ => Create(http, status, "http_error", "Yêu cầu không thành công.")
        };
    }
}

public sealed class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext http, Exception exception, CancellationToken ct)
    {
        var problem = exception switch
        {
            BadHttpRequestException { StatusCode: 415 } =>
                ApiProblems.Create(http, 415, "unsupported_media_type", "Loại nội dung không được hỗ trợ."),
            BadHttpRequestException bad =>
                ApiProblems.Create(http, bad.StatusCode, "binding_failed", "Yêu cầu không hợp lệ."),
            FluentValidation.ValidationException =>
                ApiProblems.Create(http, 400, "validation_failed", "Dữ liệu không hợp lệ."),
            ResourceNotFoundException =>
                ApiProblems.Create(http, 404, "resource_not_found", "Không tìm thấy tài nguyên."),
            UseCaseConflictException =>
                ApiProblems.Create(http, 409, "conflict", "Dữ liệu xung đột."),
            _ => ApiProblems.Create(http, 500, "server_error", "Đã xảy ra lỗi máy chủ.")
        };

        if (exception is FluentValidation.ValidationException validation)
        {
            problem.Extensions["errors"] = validation.Errors
                .GroupBy(x => JsonNamingPolicy.CamelCase.ConvertName(x.PropertyName))
                .ToDictionary(group => group.Key, group => group.Select(x => x.ErrorMessage).ToArray());
        }

        if (problem.Status == 500)
            logger.LogError(exception, "Lỗi API {TraceId}", problem.Extensions["traceId"]);

        await ApiProblems.WriteAsync(http, problem);
        return true;
    }
}
```

Đăng ký Serilog tại host theo cấu hình dự án. Đặt `UseSerilogRequestLogging()` ngoài exception middleware để log thấy status cuối. Gắn `Activity.Current?.Id ?? http.TraceIdentifier` vào diagnostic context, cùng giá trị dùng cho response. Khi dùng status code pages, gọi `ApiProblems.WriteAsync(http, ApiProblems.ForEmptyResponse(http))` cho response rỗng thuộc API. [Xử lý lỗi ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling-api)

## JWT, tài khoản và authorization

- Dùng Identity với issuer OAuth 2.0/OpenID Connect của dự án. JWT Bearer xác thực chữ ký, issuer, audience và lifetime. Không dùng token bearer riêng của `MapIdentityApi` cho hợp đồng JWT. Khi token đã qua kiểm tra mật mã, kiểm tra `sub` và `sid` hoặc claim đã cấu hình với kho phiên hiện hành. Phiên bị thu hồi hay thuộc tài khoản khác dẫn đến `401`. [JWT Bearer](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/configure-jwt-bearer-authentication)
- Endpoint tạo tài khoản yêu cầu quyền quản lý mặc định. Thiết kế endpoint đăng nhập, tạo tài khoản và đăng xuất theo [chính sách Application](application.md) và [lưu trữ Identity, phiên](infrastructure.md). Sau logout, kiểm tra JWT còn hạn của phiên cũ, refresh token của phiên cũ và phiên khác của cùng tài khoản.
- Lấy ID tác nhân từ claims đáng tin cậy sau xác thực để cấp cho `ICurrentActor`. Với việc hệ thống thực hiện, dùng actor hệ thống được cấu hình. Các trường `CreatedAt`, `UpdatedAt`, `CreatedBy` và `UpdatedBy` được gán phía server.
- Attribute cung cấp metadata, authorization handler thực hiện kiểm tra trước endpoint. Với phiên bản hỗ trợ, kế thừa `AuthorizeAttribute` để chọn policy xác thực mặc định và dùng `IAuthorizationRequirementData` để thêm requirement. Với phiên bản phù hợp khác, mã hóa requirement trong policy name và dùng custom policy provider có fallback cho policy thông thường. Đăng ký handler bằng lifetime tương thích với scope truy cập dữ liệu. [Authorization theo attribute](https://learn.microsoft.com/en-us/aspnet/core/security/authorization/custom-authorization-policies-with-iauthorizationrequirementdata)
- Kiểm tra cặp chức năng–thao tác đang hoạt động, tài khoản hoạt động và role, grant hiện hành từ DB. Nếu `allowAdmin: true`, Admin hiện hành và hoạt động có thể bỏ qua yêu cầu có grant cho cặp hợp lệ. Mặc định `allowAdmin` là `false`, khi đó Admin dùng cùng quy tắc grant. Với quyền theo tài nguyên, use case kiểm tra thêm phạm vi truy cập. Endpoint có chủ đích công khai được đánh dấu riêng theo hợp đồng. [Schema quyền](infrastructure.md#identity-phiên-và-schema-quyền)

```csharp
public sealed record PermissionRequirement(string Function, string Action, bool AllowAdmin)
    : IAuthorizationRequirement;

[AttributeUsage(AttributeTargets.Method)]
public sealed class PermissionAttribute(string function, string action, bool allowAdmin = false)
    : AuthorizeAttribute, IAuthorizationRequirementData
{
    public IEnumerable<IAuthorizationRequirement> GetRequirements()
    {
        yield return new PermissionRequirement(function, action, allowAdmin);
    }
}

public sealed class PermissionHandler(PermissionAccess access)
    : AuthorizationHandler<PermissionRequirement>
{
    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated != true || context.Resource is not HttpContext http)
            return;

        var subject = context.User.FindFirst("sub")?.Value;
        if (subject is not null && await access.CanAccessAsync(subject, requirement.Function,
                requirement.Action, requirement.AllowAdmin, http.RequestAborted))
            context.Succeed(requirement);
    }
}
```

Ví dụ giữ nguyên tên claim `sub` bằng `MapInboundClaims = false`. Đăng ký `PermissionAccess`, implementation của `IPermissionFactsReader` và `IAuthorizationHandler` theo scope. Cấu hình scheme JWT làm mặc định cho nhóm API sử dụng attribute này.

## Kiểm chứng HTTP

Gửi `PUT /orders/{orderId}?expectedVersion=1` với JSON chứa `shippingAddress`. Kiểm tra `204`, phiên bản và địa chỉ đã lưu cùng thông tin audit. Kiểm tra lỗi JSON sai, sai `Content-Type`, lỗi FluentValidation, route thiếu, tài nguyên thiếu, conflict và lỗi bất ngờ. Với endpoint bảo vệ, kiểm tra status, mã lỗi, header auth, Admin bật/tắt và thay đổi quyền sau khi JWT phát. Giữ quyền theo tài nguyên và hợp đồng đã công bố khi chỉnh sửa endpoint đang dùng.

Ví dụ được ghép vào bốn project tạm trên .NET SDK 10.0.401, EF Core SQLite 10.0.14, MediatR 12.5.0, FluentValidation 12.2.0, Serilog.AspNetCore 10.0.0, JWT Bearer 10.0.12 và Identity EF Core 10.0.9. Build thành công và 94 kiểm tra qua TestServer cùng SQLite đã đạt, gồm binding, OpenAPI, authorization, lỗi, một lần lưu, concurrency, phân trang, audit, seed lặp, tạo tài khoản và rollback qua Identity, xác thực mật khẩu và thu hồi access token theo phiên. Host dùng JWT kiểm thử. Kiểm tra phát token và refresh token với issuer OAuth 2.0/OpenID Connect của dự án khi tích hợp.
