using System.Security.Claims;
using EYMManagement.Api.Catalog;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Access;

internal static class AccessApi
{
    public static void AddAccessEndpoints(this IServiceCollection services)
    {
        services.AddScoped<AccessEndpoints>();
        services.AddScoped<AccessSessionEndpoints>();
        services.AddScoped<CatechistQrAccessEndpoints>();
    }

    public static void MapAccess(this WebApplication app)
    {
        var group = app.MapGroup("/api/access").WithTags("Access");
        group.MapGet("/me", (AccessEndpoints handler, CancellationToken ct) => handler.Me(ct))
            .RequireAuthorization(AccessAuthorization.AuthenticatedPolicy)
            .CatalogProblems(503);

        CatechistQrAccessEndpoints.Map(group);

        group.MapAccessSession();

        var admin = group.MapGroup("").RequireAuthorization(AccessAuthorization.AdministratorPolicy);
        admin.MapGet("/users", ([AsParameters] AccessListRequest request, AccessEndpoints handler, CancellationToken ct) =>
                handler.ListUsers(request, ct))
            .CatalogProblems(400, 503);
        admin.MapPost("/users", ([AsParameters] RegisterUserRequest request, AccessEndpoints handler, CancellationToken ct) =>
                handler.Register(request, ct))
            .CatalogProblems(400, 409, 415, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                SetJsonSchema(operation, "201", ObjectSchema(
                    ("id", JsonSchemaType.String, "uuid"),
                    ("username", JsonSchemaType.String, null)));
                return Task.CompletedTask;
            });
        admin.MapPost("/users/{userId}/reset-password",
                ([AsParameters] ResetPasswordRequest request, AccessEndpoints handler, CancellationToken ct) =>
                    handler.ResetPassword(request, ct))
            .WithMetadata(new HttpsRequiredBeforeBodyBinding())
            .WithBearerContract()
            .CatalogProblems(400, 404, 409, 415, 503);
        admin.MapDelete("/users/{userId}",
                ([AsParameters] UserIdRequest request, AccessEndpoints handler, CancellationToken ct) =>
                    handler.RetireAccount(request, ct))
            .WithBearerContract()
            .CatalogProblems(400, 404, 409, 503);
        admin.MapPut("/users/{userId}/catechists/{catechistId}",
                ([AsParameters] AccountCatechistLinkRequest request, AccessEndpoints handler, CancellationToken ct) =>
                    handler.AssignCatechist(request, ct))
            .CatalogProblems(400, 404, 409, 503);
        admin.MapDelete("/users/{userId}/catechists/{catechistId}",
                ([AsParameters] AccountCatechistLinkRequest request, AccessEndpoints handler, CancellationToken ct) =>
                    handler.UnlinkCatechist(request, ct))
            .CatalogProblems(400, 404, 409, 503);
        admin.MapGet("/roles", ([AsParameters] AccessListRequest request, AccessEndpoints handler, CancellationToken ct) =>
                handler.ListRoles(request, ct))
            .CatalogProblems(400, 503);
        admin.MapGet("/roles/{roleId}", ([AsParameters] RoleIdRequest request, AccessEndpoints handler, CancellationToken ct) =>
                handler.GetRoleDetail(request, ct))
            .CatalogProblems(400, 404, 503);
        admin.MapPost("/roles", ([AsParameters] CreateRoleRequest request, AccessEndpoints handler, CancellationToken ct) =>
                handler.CreateRole(request, ct))
            .CatalogProblems(400, 409, 415, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                SetJsonSchema(operation, "201", ObjectSchema(
                    ("id", JsonSchemaType.String, "uuid"),
                    ("name", JsonSchemaType.String, null)));
                return Task.CompletedTask;
            });
        admin.MapDelete("/roles/{roleId}",
                ([AsParameters] RoleIdRequest request, AccessEndpoints handler, CancellationToken ct) =>
                    handler.RetireRole(request, ct))
            .WithBearerContract()
            .CatalogProblems(400, 404, 409, 503);
        admin.MapPut("/users/{userId}/roles/{roleId}", ([AsParameters] AssignRoleRequest request, AccessEndpoints handler, CancellationToken ct) =>
                handler.SetMembership(request, enabled: true, ct))
            .CatalogProblems(400, 404, 503);
        admin.MapDelete("/users/{userId}/roles/{roleId}",
                ([AsParameters] AssignRoleRequest request, AccessEndpoints handler, CancellationToken ct) =>
                    handler.SetMembership(request, enabled: false, ct))
            .WithBearerContract()
            .CatalogProblems(400, 404, 409, 503);
        admin.MapPut("/roles/{roleId}/permissions/{function}/{action}",
                ([AsParameters] GrantRequest request, AccessEndpoints handler, CancellationToken ct) => handler.Grant(request, ct))
            .CatalogProblems(400, 404, 503);
        admin.MapDelete("/roles/{roleId}/permissions/{function}/{action}",
                ([AsParameters] GrantRequest request, AccessEndpoints handler, CancellationToken ct) => handler.Revoke(request, ct))
            .CatalogProblems(400, 404, 503);
    }

    internal static void SetJsonSchema(OpenApiOperation operation, string status, OpenApiSchema schema)
    {
        if (operation.Responses?.TryGetValue(status, out var existing) != true || existing is not OpenApiResponse response)
            return;
        response.Content ??= new Dictionary<string, OpenApiMediaType>();
        response.Content["application/json"] = new OpenApiMediaType { Schema = schema };
    }

    internal static OpenApiSchema ObjectSchema(params (string Name, JsonSchemaType Type, string? Format)[] fields) => new()
    {
        Type = JsonSchemaType.Object,
        Properties = fields.ToDictionary(
            field => field.Name,
            field => (IOpenApiSchema)new OpenApiSchema { Type = field.Type, Format = field.Format }),
        Required = fields.Select(field => field.Name).ToHashSet(StringComparer.Ordinal)
    };
}

internal sealed class AccessEndpoints(AccessUseCases access, IHttpContextAccessor http)
{
    public async Task<Ok<AccessMeResponse>> Me(CancellationToken ct)
    {
        NoStore();
        var userIdValue = http.HttpContext?.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdValue, out var accountId))
            throw new CatalogException("unauthenticated");
        return TypedResults.Ok(await access.GetMeAsync(accountId, ct));
    }

    public async Task<Ok<PageFiltered<AccessUserSummaryDto>>> ListUsers(AccessListRequest request, CancellationToken ct)
    {
        NoStore();
        return TypedResults.Ok(await access.ListUsersAsync(request.Q, request.Page, request.PageSize, ct));
    }

    public async Task<Ok<PageFiltered<AccessRoleSummaryDto>>> ListRoles(AccessListRequest request, CancellationToken ct)
    {
        NoStore();
        return TypedResults.Ok(await access.ListRolesAsync(request.Q, request.Page, request.PageSize, ct));
    }

    public async Task<Ok<AccessRoleDetailDto>> GetRoleDetail(RoleIdRequest request, CancellationToken ct)
    {
        NoStore();
        return TypedResults.Ok(await access.GetRoleDetailAsync(request.RoleId, ct));
    }

    public async Task<Created<UserResponse>> Register(RegisterUserRequest request, CancellationToken ct)
    {
        var account = await access.RegisterAsync(request.Body.Username, request.Body.Password, ct);
        NoStore();
        return TypedResults.Created((string?)null, new UserResponse(account.Id, account.Username));
    }

    public async Task<Created<RoleResponse>> CreateRole(CreateRoleRequest request, CancellationToken ct)
    {
        var role = await access.CreateRoleAsync(request.Body.Name, ct);
        NoStore();
        return TypedResults.Created((string?)null, new RoleResponse(role.Id, role.Name));
    }

    public async Task<NoContent> ResetPassword(ResetPasswordRequest request, CancellationToken ct)
    {
        await access.ResetPasswordAsync(request.UserId, request.Body.Password, ct);
        return TypedResults.NoContent();
    }

    public async Task<NoContent> RetireAccount(UserIdRequest request, CancellationToken ct)
    {
        await access.RetireAccountAsync(request.UserId, ct);
        return TypedResults.NoContent();
    }

    public async Task<NoContent> RetireRole(RoleIdRequest request, CancellationToken ct)
    {
        await access.RetireRoleAsync(request.RoleId, ct);
        return TypedResults.NoContent();
    }

    public async Task<NoContent> SetMembership(AssignRoleRequest request, bool enabled, CancellationToken ct)
    {
        await access.SetMembershipAsync(request.UserId, request.RoleId, enabled, ct);
        NoStore();
        return TypedResults.NoContent();
    }

    public async Task<NoContent> AssignCatechist(AccountCatechistLinkRequest request, CancellationToken ct)
    {
        await access.AssignCatechistAsync(request.UserId, request.CatechistId, ct);
        NoStore();
        return TypedResults.NoContent();
    }

    public async Task<NoContent> UnlinkCatechist(AccountCatechistLinkRequest request, CancellationToken ct)
    {
        await access.UnlinkCatechistAsync(request.UserId, request.CatechistId, ct);
        NoStore();
        return TypedResults.NoContent();
    }

    public async Task<NoContent> Grant(GrantRequest request, CancellationToken ct)
    {
        await access.SetGrantAsync(request.RoleId, request.Function, request.Action, enabled: true, ct);
        NoStore();
        return TypedResults.NoContent();
    }

    public async Task<NoContent> Revoke(GrantRequest request, CancellationToken ct)
    {
        await access.SetGrantAsync(request.RoleId, request.Function, request.Action, enabled: false, ct);
        NoStore();
        return TypedResults.NoContent();
    }

    private void NoStore() => http.HttpContext!.Response.Headers.CacheControl = "no-store";
}
