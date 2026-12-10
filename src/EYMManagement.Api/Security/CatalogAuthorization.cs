using System.Globalization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace EYMManagement.Api.Security;

internal static class CatalogAuthorization
{
    public const string Policy = "ManageCatalog";
    private const string RolesClaim = "https://eymmanagement.example/roles";
    private const string PermissionClaim = "permissions";

    public static void AddCatalogAuthorization(this IServiceCollection services)
    {
        services.AddSingleton(provider => CatalogAuthOptions.Read(provider.GetRequiredService<IConfiguration>()));
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<CatalogAuthOptions>((options, settings) =>
        {
            options.Authority = settings.Authority;
            options.Audience = settings.Audience;
            options.RequireHttpsMetadata = true;
            options.MapInboundClaims = false;
            options.SaveToken = false;
            options.IncludeErrorDetails = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                IssuerValidator = (issuer, _, _) => string.Equals(issuer, settings.Authority, StringComparison.Ordinal)
                    ? issuer
                    : throw new SecurityTokenInvalidIssuerException(),
                ValidateIssuerSigningKey = true,
                RequireSignedTokens = true,
                ValidAlgorithms = [SecurityAlgorithms.RsaSha256],
                ValidTypes = ["at+jwt", "application/at+jwt"],
                ValidateAudience = true,
                ValidAudience = settings.Audience,
                IgnoreTrailingSlashWhenValidatingAudience = false,
                ValidateLifetime = true,
                RequireExpirationTime = true,
                ClockSkew = TimeSpan.Zero
            };
            options.Events = new JwtBearerEvents { OnTokenValidated = ValidateClaims };
        });

        services.AddAuthorizationBuilder().AddPolicy(Policy, policy => policy
            .RequireAuthenticatedUser()
            .RequireAssertion(context => context.User.Claims.Any(claim =>
                claim.Type == RolesClaim && claim.Value == "Administrator") &&
                context.User.Claims.Any(claim =>
                    claim.Type == PermissionClaim && claim.Value == "catalog:manage")));
    }

    private static Task ValidateClaims(TokenValidatedContext context)
    {
        var claims = context.Principal!.Claims;
        var subjects = claims.Where(claim => claim.Type == "sub").ToArray();
        var issued = claims.Where(claim => claim.Type == "iat").ToArray();
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var expires = new DateTimeOffset(context.SecurityToken.ValidTo, TimeSpan.Zero).ToUnixTimeSeconds();
        if (subjects.Length != 1 || string.IsNullOrWhiteSpace(subjects[0].Value) ||
            issued.Length != 1 || !long.TryParse(issued[0].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var iat) ||
            iat > now || iat >= expires || expires - iat > 300)
        {
            context.Fail("Invalid access token claims.");
        }

        return Task.CompletedTask;
    }
}
