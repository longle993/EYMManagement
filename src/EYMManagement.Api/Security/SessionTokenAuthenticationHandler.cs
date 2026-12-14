using System.Net.Http.Headers;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Encodings.Web;
using EYMManagement.Application.Access;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;
using Microsoft.Net.Http.Headers;

namespace EYMManagement.Api.Security;

internal static class SessionTokenDefaults
{
    public const string Scheme = "Bearer";
    public const string Prefix = "eym1_";
}

internal sealed class SessionTokenAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    IAccessSessionStore sessions,
    TimeProvider clock)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(HeaderNames.Authorization, out var values) || values.Count == 0)
            return AuthenticateResult.NoResult();
        if (values.Count != 1 ||
            !AuthenticationHeaderValue.TryParse(values[0], out var header) ||
            !header.Scheme.Equals(SessionTokenDefaults.Scheme, StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrEmpty(header.Parameter) ||
            !TryReadToken(header.Parameter, out var secret))
        {
            return AuthenticateResult.Fail("Authentication failed.");
        }

        var accountId = await sessions.FindCurrentAccountAsync(
            SHA256.HashData(secret), clock.GetUtcNow().UtcDateTime, Context.RequestAborted);
        if (accountId is null)
            return AuthenticateResult.Fail("Authentication failed.");

        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, accountId.Value.ToString("D"))],
            Scheme.Name);
        return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name));
    }

    protected override Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        Response.StatusCode = StatusCodes.Status401Unauthorized;
        Response.Headers.WWWAuthenticate = SessionTokenDefaults.Scheme;
        return Task.CompletedTask;
    }

    private static bool TryReadToken(string token, out byte[] secret)
    {
        secret = [];
        if (!token.StartsWith(SessionTokenDefaults.Prefix, StringComparison.Ordinal))
            return false;

        try
        {
            secret = WebEncoders.Base64UrlDecode(token[SessionTokenDefaults.Prefix.Length..]);
        }
        catch (FormatException)
        {
            return false;
        }

        return secret.Length == 32 &&
            WebEncoders.Base64UrlEncode(secret) == token[SessionTokenDefaults.Prefix.Length..];
    }
}
