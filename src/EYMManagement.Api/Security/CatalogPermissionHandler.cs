using EYMManagement.Application.Access;
using Microsoft.AspNetCore.Authorization;

namespace EYMManagement.Api.Security;

internal sealed class CatalogPermissionRequirement : IAuthorizationRequirement;

internal sealed class CatalogPermissionHandler(IHttpContextAccessor http, IAccessPolicyReader access)
    : AuthorizationHandler<CatalogPermissionRequirement>
{
    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context, CatalogPermissionRequirement requirement)
    {
        var endpoint = (context.Resource as HttpContext ?? http.HttpContext)?.GetEndpoint();
        var declarations = endpoint?.Metadata.GetOrderedMetadata<PermissionAttribute>() ?? [];
        if (declarations.Count != 1)
            return;

        var declaration = declarations[0];
        if (!CatalogPermissionKeys.Contains(declaration.Function, declaration.Action))
            return;
        if (!Guid.TryParse(context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value, out var accountId))
            return;
        if (await access.HasGrantAsync(accountId, declaration.Function, declaration.Action, http.HttpContext?.RequestAborted ?? CancellationToken.None))
            context.Succeed(requirement);
    }
}
