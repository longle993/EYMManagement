using System.Security.Cryptography;
using System.Text;
using EYMManagement.Api.Access;
using EYMManagement.Application.Access;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace EYMManagement.Api.Security;

internal sealed class SessionTokenIssuer(
    AccessUseCases access,
    IAccessSessionStore sessions,
    TimeProvider clock,
    AccessJwtSettings jwt)
{
    private readonly JsonWebTokenHandler _tokens = new() { SetDefaultTimesOnTokenCreation = false };

    public async Task<LoginResponse> LoginAsync(string username, string password, CancellationToken ct)
    {
        var account = await access.VerifyAsync(username, password, ct);
        var issued = DateTimeOffset.FromUnixTimeSeconds(clock.GetUtcNow().ToUnixTimeSeconds());
        var expires = issued.AddSeconds(AccessUseCases.SessionSeconds);
        var jti = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(16));
        var token = _tokens.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = jwt.Issuer,
            Audience = jwt.Audience,
            IssuedAt = issued.UtcDateTime,
            NotBefore = issued.UtcDateTime,
            Expires = expires.UtcDateTime,
            TokenType = "JWT",
            Claims = new Dictionary<string, object>
            {
                ["sub"] = account.Id.ToString("D"),
                ["jti"] = jti
            },
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(jwt.SigningKey), SecurityAlgorithms.HmacSha256)
        });
        await sessions.CreateAsync(
            SHA256.HashData(Encoding.UTF8.GetBytes(token)),
            account.Id,
            account.SecurityStamp,
            expires.UtcDateTime,
            ct);
        return new LoginResponse(JwtBearerDefaults.AuthenticationScheme, token, AccessUseCases.SessionSeconds);
    }
}
