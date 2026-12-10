# API

API owns the HTTP contract, binding, authentication middleware, permission attributes, OpenAPI, and result mapping. Register Application and Infrastructure at the composition root. Map Minimal API routes in groups by module.

## Requests and endpoints

Put all HTTP input in a single `*Request.cs`. Apply `[FromRoute]`, `[FromQuery]`, `[FromBody]`, `[FromHeader]`, or `[FromForm]` to the corresponding member. Use `[AsParameters]` for the aggregate request and a separate DTO for the body. ASP.NET Core supplies the handler through DI and the `CancellationToken` for the current request. The API handler converts the request to an [Application](application.md) message and maps the result.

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

In this route example, `FunctionCodes.Orders` and `SystemActionCodes.Update` match the seeded `Orders` and `Update` codes. The example lets Admin bypass the grant requirement. Set the value for each endpoint according to project policy.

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

Register `UpdateOrderEndpoint` with a scoped lifetime. Use the DTO and status specified by the contract. A `204` has an empty body. For a `201`, set `Location` to the resource's read endpoint. `ApiProblemResponse` describes common fields and optional `errors` for both binding and validation failures with status `400`. Check OpenAPI for route and query parameters, the body, the JWT scheme, and errors. A route constraint such as `:guid` can cause a malformed value to miss the route and return `404`. A malformed query value on a matching route returns `400`. [Parameter binding](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/parameter-binding)

## Middleware and ProblemDetails

Register `AddProblemDetails()` and `AddExceptionHandler<ApiExceptionHandler>()`, or the equivalent middleware for the target version. Call `UseExceptionHandler()` before authentication, authorization, and endpoints. Set `RouteHandlerOptions.ThrowOnBadRequest = true` across environments to send binding errors through the same mapping. Preserve `BadHttpRequestException.StatusCode`. Use `UseStatusCodePages` for HTTP errors with an empty body, such as an unmatched route or an authentication challenge. Preserve status codes and headers such as `WWW-Authenticate`. For issuer endpoints, preserve the issuer's OAuth/OIDC error contract.

| HTTP | `code` | Source |
| --- | --- | --- |
| 400 | `binding_failed` | JSON or HTTP parameters cannot be bound |
| 400 | `validation_failed` | FluentValidation. Populate `errors` by field name |
| 401 | `unauthenticated` | JWT missing, invalid, or expired, or the session was revoked |
| 403 | `forbidden` | Authenticated caller lacks permission |
| 404 | `resource_not_found` | Use case reports a missing resource |
| 404 | `route_not_found` | No endpoint matches |
| 409 | `conflict` | State or concurrency conflict |
| 415 | `unsupported_media_type` | Unsupported content type |
| 500 | `server_error` | Unexpected error. Return a generic message |

Let middleware handle errors from binding, Application, and Domain. Preserve the host's request cancellation semantics. With `ProblemDetails`, return `application/problem+json` with `code`, `traceId`, and `errors` for validation failures. Field names in `errors` follow the wire contract. The example uses `JsonNamingPolicy.CamelCase` for single properties. Supply explicit mapping for alternate names or nested paths. Use validation messages suitable for the client.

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
            400 => Create(http, status, "binding_failed", "Invalid request."),
            401 => Create(http, status, "unauthenticated", "Authentication is required."),
            403 => Create(http, status, "forbidden", "Access is forbidden."),
            404 when http.GetEndpoint() is null =>
                Create(http, status, "route_not_found", "Route not found."),
            404 => Create(http, status, "resource_not_found", "Resource not found."),
            409 => Create(http, status, "conflict", "A data conflict occurred."),
            415 => Create(http, status, "unsupported_media_type", "Unsupported media type."),
            500 => Create(http, status, "server_error", "A server error occurred."),
            _ => Create(http, status, "http_error", "The request failed.")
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
                ApiProblems.Create(http, 415, "unsupported_media_type", "Unsupported media type."),
            BadHttpRequestException bad =>
                ApiProblems.Create(http, bad.StatusCode, "binding_failed", "Invalid request."),
            FluentValidation.ValidationException =>
                ApiProblems.Create(http, 400, "validation_failed", "Validation failed."),
            ResourceNotFoundException =>
                ApiProblems.Create(http, 404, "resource_not_found", "Resource not found."),
            UseCaseConflictException =>
                ApiProblems.Create(http, 409, "conflict", "A data conflict occurred."),
            _ => ApiProblems.Create(http, 500, "server_error", "A server error occurred.")
        };

        if (exception is FluentValidation.ValidationException validation)
        {
            problem.Extensions["errors"] = validation.Errors
                .GroupBy(x => JsonNamingPolicy.CamelCase.ConvertName(x.PropertyName))
                .ToDictionary(group => group.Key, group => group.Select(x => x.ErrorMessage).ToArray());
        }

        if (problem.Status == 500)
            logger.LogError(exception, "API error {TraceId}", problem.Extensions["traceId"]);

        await ApiProblems.WriteAsync(http, problem);
        return true;
    }
}
```

Register Serilog in the host according to project configuration. Place `UseSerilogRequestLogging()` outside the exception middleware so it sees the final status. Add `Activity.Current?.Id ?? http.TraceIdentifier` to the diagnostic context, using the same value as the response. With status code pages, call `ApiProblems.WriteAsync(http, ApiProblems.ForEmptyResponse(http))` for empty API error responses. [ASP.NET Core error handling](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling-api)

## JWT, accounts, and authorization

- Use Identity with the project's OAuth 2.0/OpenID Connect issuer. JWT Bearer validates the signature, issuer, audience, and lifetime. Use JWTs from the issuer for a JWT contract. The bearer tokens issued by `MapIdentityApi` use a different format. After cryptographic validation, check `sub` and `sid`, or the configured claims, against the current session store. A revoked session or one belonging to a different account returns `401`. [JWT Bearer](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/configure-jwt-bearer-authentication)
- Require management permission for account creation by default. Design sign-in, account creation, and sign-out endpoints according to the [Application policy](application.md) and [Identity and session storage](infrastructure.md). After sign-out, check an unexpired JWT and refresh token from the old session and verify a different session for the same account.
- Read the actor ID from trusted claims after authentication and supply it to `ICurrentActor`. For system operations, use the configured system actor. Assign `CreatedAt`, `UpdatedAt`, `CreatedBy`, and `UpdatedBy` on the server.
- Put metadata on the attribute and run the access check in the authorization handler before the endpoint. Where supported, inherit from `AuthorizeAttribute` to select the default authentication policy and use `IAuthorizationRequirementData` to add the requirement. On other supported versions, encode the requirement in the policy name and use a custom policy provider with a fallback for ordinary policies. Register the handler with a lifetime compatible with its data access scope. [Attribute-based authorization](https://learn.microsoft.com/en-us/aspnet/core/security/authorization/custom-authorization-policies-with-iauthorizationrequirementdata)
- Read the active function–action pair, active account, current roles, and grants from the database. With `allowAdmin: true`, an active Admin can bypass the grant requirement for a valid pair. The default `allowAdmin: false` applies the same grant rule to Admin. Check resource access separately in the use case where required. Explicitly mark endpoints that are public by contract. [Permission schema](infrastructure.md#identity-sessions-and-permission-schema)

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

The example keeps the original `sub` claim name with `MapInboundClaims = false`. Register `PermissionAccess`, the `IPermissionFactsReader` implementation, and `IAuthorizationHandler` with scoped lifetimes. Configure JWT as the default scheme for the API group that uses this attribute.

## HTTP verification

Send `PUT /orders/{orderId}?expectedVersion=1` with JSON containing `shippingAddress`. Verify `204`, the saved version and address, and audit fields. Check malformed JSON, wrong `Content-Type`, FluentValidation errors, missing routes, missing resources, conflicts, and unexpected errors. For protected endpoints, check status, error code, authentication headers, Admin bypass enabled and disabled, and permissions changed after JWT issuance. Preserve resource permissions and the published contract when editing existing endpoints.

The original example was assembled in four temporary projects with .NET SDK 10.0.401, EF Core SQLite 10.0.14, MediatR 12.5.0, FluentValidation 12.2.0, Serilog.AspNetCore 10.0.0, JWT Bearer 10.0.12, and Identity EF Core 10.0.9. The source records a successful build and 94 passing TestServer and SQLite checks covering binding, OpenAPI, authorization, errors, a single save, concurrency, paging, auditing, repeatable seeding, Identity account creation and rollback, password authentication, and access-token revocation by session. The test host used test JWTs. Check issuance and refresh with the project's OAuth 2.0/OpenID Connect issuer during integration.
