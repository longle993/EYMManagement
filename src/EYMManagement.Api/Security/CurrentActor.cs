using EYMManagement.Application.Abstractions;

namespace EYMManagement.Api.Security;

internal sealed class CurrentActor(IHttpContextAccessor accessor) : ICurrentActor
{
    public string Id => accessor.HttpContext?.User.Claims.SingleOrDefault(claim => claim.Type == "sub")?.Value
        ?? throw new InvalidOperationException("An authenticated subject is required for catalog writes.");
}
