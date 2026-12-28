using System.Diagnostics.CodeAnalysis;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EYMManagement.Application.Access;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace EYMManagement.Api.Security;

internal interface IVerifiedAccessSessionFeature
{
    byte[] Digest { get; }
}

internal sealed class VerifiedAccessSessionFeature(byte[] digest) : IVerifiedAccessSessionFeature
{
    public byte[] Digest { get; } = digest;
}

internal sealed class AccessJwtSettings
{
    private AccessJwtSettings(string issuer, string audience, byte[] signingKey)
    {
        Issuer = issuer;
        Audience = audience;
        SigningKey = signingKey;
    }

    public string Issuer { get; }

    public string Audience { get; }

    public byte[] SigningKey { get; }

    public static AccessJwtSettings Create(IConfiguration configuration)
    {
        var issuer = configuration["AccessJwt:Issuer"];
        var audience = configuration["AccessJwt:Audience"];
        var signingKey = configuration["AccessJwt:SigningKey"];
        if (!IsExactName(issuer) || !IsExactName(audience) || !TryReadSigningKey(signingKey, out var key))
            throw new InvalidOperationException("JWT configuration is invalid.");

        return new AccessJwtSettings(issuer, audience, key);
    }

    private static bool IsExactName([NotNullWhen(true)] string? value) =>
        !string.IsNullOrWhiteSpace(value) && string.Equals(value, value.Trim(), StringComparison.Ordinal);

    private static bool TryReadSigningKey(string? text, out byte[] key)
    {
        key = [];
        if (string.IsNullOrWhiteSpace(text) || !string.Equals(text, text.Trim(), StringComparison.Ordinal))
            return false;

        byte[] decoded;
        try
        {
            decoded = Convert.FromBase64String(text);
        }
        catch (FormatException)
        {
            return false;
        }

        if (decoded.Length != 32 || !string.Equals(Convert.ToBase64String(decoded), text, StringComparison.Ordinal))
            return false;

        key = decoded;
        return true;
    }
}

internal sealed class AccessJwtPostConfigure(AccessJwtSettings settings, TimeProvider clock)
    : IConfigureNamedOptions<JwtBearerOptions>, IPostConfigureOptions<JwtBearerOptions>
{
    public void Configure(JwtBearerOptions options) => Configure(Options.DefaultName, options);

    public void Configure(string? name, JwtBearerOptions options) => Apply(name, options);

    public void PostConfigure(string? name, JwtBearerOptions options) => Apply(name, options);

    private void Apply(string? name, JwtBearerOptions options)
    {
        if (!string.Equals(name, JwtBearerDefaults.AuthenticationScheme, StringComparison.Ordinal))
            return;

        // Named scheme binding runs before this configure pass. Framework post-configure runs before this post-configure pass.
        options.Authority = null;
        options.MetadataAddress = null!;
        options.ConfigurationManager = null!;
        options.Audience = null;
        options.Challenge = JwtBearerDefaults.AuthenticationScheme;
        options.ForwardAuthenticate = null;
        options.ForwardChallenge = null;
        options.ForwardDefault = null;
        options.ForwardForbid = null;
        options.ForwardDefaultSelector = null;
        options.IncludeErrorDetails = false;
        options.SaveToken = false;
        options.MapInboundClaims = false;
        options.UseSecurityTokenValidators = false;
        options.TokenHandlers.Clear();
        options.TokenHandlers.Add(new JsonWebTokenHandler
        {
            MapInboundClaims = false,
            SetDefaultTimesOnTokenCreation = false
        });
        options.TokenValidationParameters = CreateParameters();
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = RejectDuplicateAuthorization,
            OnTokenValidated = BindCurrentSession,
            OnChallenge = WriteBareChallenge
        };
    }

    private TokenValidationParameters CreateParameters() => new()
    {
        ValidateIssuer = true,
        ValidIssuer = settings.Issuer,
        ValidateAudience = true,
        ValidAudience = settings.Audience,
        AudienceValidator = ValidateAudience,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(settings.SigningKey),
        ValidateLifetime = true,
        RequireExpirationTime = true,
        RequireSignedTokens = true,
        ClockSkew = TimeSpan.Zero,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        ValidTypes = ["JWT"],
        NameClaimType = "sub",
        LifetimeValidator = ValidateLifetime,
        AlgorithmValidator = ValidateHeader
    };

    private bool ValidateAudience(IEnumerable<string> audiences, SecurityToken securityToken, TokenValidationParameters validationParameters)
    {
        var presented = audiences as IReadOnlyList<string> ?? audiences?.ToArray();
        return presented is { Count: 1 } && string.Equals(presented[0], settings.Audience, StringComparison.Ordinal);
    }

    private bool ValidateLifetime(DateTime? notBefore, DateTime? expires, SecurityToken securityToken, TokenValidationParameters validationParameters)
    {
        if (notBefore is null || expires is null)
            return false;

        var now = clock.GetUtcNow().UtcDateTime;
        return AsUtc(notBefore.Value) <= now && now < AsUtc(expires.Value);
    }

    private static bool ValidateHeader(string algorithm, SecurityKey key, SecurityToken token, TokenValidationParameters validationParameters)
    {
        // The XML HMAC-SHA256 alias maps to HS256. Trust only the literal header names.
        if (algorithm != SecurityAlgorithms.HmacSha256 || token is not JsonWebToken jwt)
            return false;

        var parts = jwt.EncodedToken.Split('.');
        if (parts.Length != 3)
            return false;

        try
        {
            using var header = JsonDocument.Parse(WebEncoders.Base64UrlDecode(parts[0]));
            return HeaderText(header.RootElement, "alg") == "HS256" && HeaderText(header.RootElement, "typ") == "JWT";
        }
        catch (FormatException)
        {
            return false;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private static Task RejectDuplicateAuthorization(MessageReceivedContext context)
    {
        if (context.Request.Headers.Authorization.Count > 1)
            context.Fail("Authentication failed.");

        return Task.CompletedTask;
    }

    private static async Task BindCurrentSession(TokenValidatedContext context)
    {
        if (context.SecurityToken is not JsonWebToken jwt || !TryReadCanonicalSubject(jwt, out var subject))
        {
            context.Fail("Authentication failed.");
            return;
        }

        var sessions = context.HttpContext.RequestServices.GetRequiredService<IAccessSessionStore>();
        var now = context.HttpContext.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow().UtcDateTime;
        var digest = SHA256.HashData(Encoding.UTF8.GetBytes(jwt.EncodedToken));
        var accountId = await sessions.FindCurrentAccountAsync(
            digest,
            now,
            context.HttpContext.RequestAborted);
        if (accountId != subject)
        {
            context.Fail("Authentication failed.");
            return;
        }

        context.HttpContext.Features.Set<IVerifiedAccessSessionFeature>(new VerifiedAccessSessionFeature(digest));
        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, subject.ToString("D"))],
            context.Scheme.Name);
        context.Principal = new ClaimsPrincipal(identity);
        context.Success();
        context.Properties.StoreTokens([]);
    }

    private static Task WriteBareChallenge(JwtBearerChallengeContext context)
    {
        context.HandleResponse();
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        context.Response.Headers.WWWAuthenticate = JwtBearerDefaults.AuthenticationScheme;
        return Task.CompletedTask;
    }

    private static bool TryReadCanonicalSubject(JsonWebToken jwt, out Guid accountId)
    {
        accountId = default;
        var subjects = jwt.Claims.Where(claim => claim.Type == "sub").Select(claim => claim.Value).ToArray();
        if (subjects.Length != 1 || !Guid.TryParseExact(subjects[0], "D", out accountId))
            return false;

        return string.Equals(subjects[0], accountId.ToString("D"), StringComparison.Ordinal);
    }

    private static DateTime AsUtc(DateTime value) =>
        value.Kind == DateTimeKind.Utc ? value : DateTime.SpecifyKind(value, DateTimeKind.Utc);

    private static string? HeaderText(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
