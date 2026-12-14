using System.Security.Cryptography;
using EYMManagement.Api.Access;
using EYMManagement.Application.Access;
using Microsoft.AspNetCore.WebUtilities;

namespace EYMManagement.Api.Security;

internal sealed class SessionTokenIssuer(AccessUseCases access, IAccessSessionStore sessions, TimeProvider clock)
{
    public async Task<LoginResponse> LoginAsync(string username, string password, CancellationToken ct)
    {
        var account = await access.VerifyAsync(username, password, ct);
        var secret = RandomNumberGenerator.GetBytes(32);
        var expires = clock.GetUtcNow().UtcDateTime.AddSeconds(AccessUseCases.SessionSeconds);
        await sessions.CreateAsync(SHA256.HashData(secret), account.Id, account.SecurityStamp, expires, ct);
        return new LoginResponse(
            SessionTokenDefaults.Scheme,
            SessionTokenDefaults.Prefix + WebEncoders.Base64UrlEncode(secret),
            AccessUseCases.SessionSeconds);
    }
}
