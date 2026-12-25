using EYMManagement.Application.Access;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Logging;

namespace EYMManagement.Api.Security;

internal static class AccessAuthorization
{
    public const string AuthenticatedPolicy = "Authenticated";
    public const string AdministratorPolicy = "Administrator";
    public const string CatalogPolicy = "CatalogPermission";

    public static void AddAccessAuthorization(this IServiceCollection services)
    {
        IdentityModelEventSource.ShowPII = false;
        IdentityModelEventSource.LogCompleteSecurityArtifact = false;
        services.AddSingleton(static provider => AccessJwtSettings.Create(provider.GetRequiredService<IConfiguration>()));
        services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultForbidScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer();
        // JwtBearerConfigureOptions parses Authentication:Schemes:Bearer before local options replace it.
        // Drop only that registration. JwtBearerHandler and JwtBearerPostConfigureOptions stay.
        for (var index = services.Count - 1; index >= 0; index--)
        {
            var descriptor = services[index];
            if (descriptor.ServiceType == typeof(IConfigureOptions<JwtBearerOptions>) &&
                descriptor.ImplementationType?.FullName == "Microsoft.AspNetCore.Authentication.JwtBearerConfigureOptions")
            {
                services.RemoveAt(index);
            }
        }

        services.AddSingleton<AccessJwtPostConfigure>();
        services.AddSingleton<IConfigureOptions<JwtBearerOptions>>(static provider => provider.GetRequiredService<AccessJwtPostConfigure>());
        services.AddSingleton<IPostConfigureOptions<JwtBearerOptions>>(static provider => provider.GetRequiredService<AccessJwtPostConfigure>());
        services.AddAuthorizationBuilder()
            .AddPolicy(AuthenticatedPolicy, policy => policy
                .AddAuthenticationSchemes(JwtBearerDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser())
            .AddPolicy(AdministratorPolicy, policy => policy
                .AddAuthenticationSchemes(JwtBearerDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser()
                .AddRequirements(new AdministratorRequirement()))
            .AddPolicy(CatalogPolicy, policy => policy
                .AddAuthenticationSchemes(JwtBearerDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser()
                .AddRequirements(new CatalogPermissionRequirement()));
        services.AddScoped<IAuthorizationHandler, AdministratorAuthorizationHandler>();
        services.AddScoped<IAuthorizationHandler, CatalogPermissionHandler>();
    }

    public static void ValidateEndpoints(IEnumerable<EndpointDataSource> sources)
    {
        var sawLogin = false;
        var catalogRoutes = 0;
        var protectedAccessRoutes = 0;
        foreach (var endpoint in sources.SelectMany(source => source.Endpoints).OfType<RouteEndpoint>())
        {
            var text = "/" + (endpoint.RoutePattern.RawText ?? "").Trim('/');
            var catalog = text.StartsWith("/api/catalog/", StringComparison.OrdinalIgnoreCase) ||
                text.Equals("/api/catalog", StringComparison.OrdinalIgnoreCase);
            var access = text.StartsWith("/api/access/", StringComparison.OrdinalIgnoreCase) ||
                text.Equals("/api/access", StringComparison.OrdinalIgnoreCase);
            if (!catalog && !access)
                continue;

            var anonymous = endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null;
            if (text.Equals("/api/access/login", StringComparison.OrdinalIgnoreCase))
            {
                if (!anonymous)
                    throw new InvalidOperationException("Login must allow anonymous access.");
                sawLogin = true;
                continue;
            }

            if (anonymous)
                throw new InvalidOperationException("A protected route cannot allow anonymous access.");
            if (catalog && endpoint.Metadata.GetOrderedMetadata<PermissionAttribute>().Count != 1)
                throw new InvalidOperationException("A catalog route must declare one permission.");
            if (catalog)
                catalogRoutes++;
            else
                protectedAccessRoutes++;
        }

        if (!sawLogin || catalogRoutes == 0 || protectedAccessRoutes == 0)
            throw new InvalidOperationException("Access and catalog routes were not available for authorization validation.");
    }

    private sealed class AdministratorRequirement : IAuthorizationRequirement;

    private sealed class AdministratorAuthorizationHandler(IAccessPolicyReader access, IHttpContextAccessor http)
        : AuthorizationHandler<AdministratorRequirement>
    {
        protected override async Task HandleRequirementAsync(
            AuthorizationHandlerContext context, AdministratorRequirement requirement)
        {
            if (!Guid.TryParse(context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value, out var accountId))
                return;
            if (await access.IsAdministratorAsync(accountId, http.HttpContext?.RequestAborted ?? CancellationToken.None))
                context.Succeed(requirement);
        }
    }
}
