using System.Security.Cryptography;
using EYMManagement.Application.Access;
using Microsoft.AspNetCore.WebUtilities;

namespace EYMManagement.Api.Access;

internal sealed class LoginRequest
{
    [Microsoft.AspNetCore.Mvc.FromBody]
    public required LoginBody Body { get; init; }
}

internal sealed record LoginBody(string Username, string Password);

internal sealed record LoginResponse(string TokenType, string AccessToken, int ExpiresIn);

internal sealed class RegisterUserRequest
{
    [Microsoft.AspNetCore.Mvc.FromBody]
    public required RegisterUserBody Body { get; init; }
}

internal sealed record RegisterUserBody(string Username, string Password);

internal sealed class ResetPasswordRequest
{
    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "userId")]
    public required string UserId { get; init; }

    [Microsoft.AspNetCore.Mvc.FromBody]
    public required ResetPasswordBody Body { get; init; }
}

internal sealed record ResetPasswordBody(string Password);

internal sealed class HttpsRequiredBeforeBodyBinding;

internal sealed class UserIdRequest
{
    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "userId")]
    public required string UserId { get; init; }
}

internal sealed record UserResponse(Guid Id, string Username);

internal sealed class CreateRoleRequest
{
    [Microsoft.AspNetCore.Mvc.FromBody]
    public required CreateRoleBody Body { get; init; }
}

internal sealed record CreateRoleBody(string Name);

internal sealed record RoleResponse(Guid Id, string Name);

internal sealed class AssignRoleRequest
{
    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "userId")]
    public required string UserId { get; init; }

    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "roleId")]
    public required string RoleId { get; init; }
}

internal sealed class AccountCatechistLinkRequest
{
    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "userId")]
    public required string UserId { get; init; }

    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "catechistId")]
    public required string CatechistId { get; init; }
}

internal sealed class GrantRequest
{
    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "roleId")]
    public required string RoleId { get; init; }

    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "function")]
    public required string Function { get; init; }

    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "action")]
    public required string Action { get; init; }
}

internal sealed class AccessListRequest
{
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "q")]
    public string? Q { get; init; }

    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "page")]
    public int? Page { get; init; }

    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "pageSize")]
    public int? PageSize { get; init; }
}

internal sealed class RoleIdRequest
{
    [Microsoft.AspNetCore.Mvc.FromRoute(Name = "roleId")]
    public required string RoleId { get; init; }
}
