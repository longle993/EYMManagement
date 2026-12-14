using EYMManagement.Application.Abstractions;

namespace EYMManagement.Api.Security;

internal sealed class CurrentActor(IHttpContextAccessor accessor) : ICurrentActor
{
    public string Id
    {
        get
        {
            var value = accessor.HttpContext?.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            if (!Guid.TryParse(value, out var accountId))
                throw new InvalidOperationException("An authenticated subject is required for catalog writes.");
            return accountId.ToString("D");
        }
    }
}
