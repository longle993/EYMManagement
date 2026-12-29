using EYMManagement.Application.Access;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Logging;

namespace EYMManagement.Api.Security;

internal sealed class AccessSessionEndpointMetadata;

internal static class AccessAuthorization
{
    public const string AuthenticatedPolicy = "Authenticated";
    public const string AdministratorPolicy = "Administrator";
    public const string CatalogPolicy = "CatalogPermission";
    public const string CatechistQrRosterPolicy = "CatechistQrRoster";

    private static readonly string[] CatechistQrRosterActions =
    [
        CatalogActions.View,
        CatalogActions.Issue,
        CatalogActions.Export,
        CatalogActions.Reissue
    ];

    public static void AddAccessAuthorization(this IServiceCollection services)
    {
        IdentityModelEventSource.ShowPII = false;
        IdentityModelEventSource.LogCompleteSecurityArtifact = false;
        services.AddSingleton(static provider => AccessJwtSettings.Create(provider.GetRequiredService<IConfiguration>()));
        services.AddSingleton(static provider => AccessRenewalSettings.Create(provider.GetRequiredService<IConfiguration>()));
        services.Replace(ServiceDescriptor.Singleton<IAccessRenewalEpoch>(
            static provider => provider.GetRequiredService<AccessRenewalSettings>()));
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
                .AddRequirements(new CatalogPermissionRequirement()))
            .AddPolicy(CatechistQrRosterPolicy, policy => policy
                .AddAuthenticationSchemes(JwtBearerDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser()
                .AddRequirements(new CatechistQrRosterRequirement()));
        services.AddScoped<IAuthorizationHandler, AdministratorAuthorizationHandler>();
        services.AddScoped<IAuthorizationHandler, CatalogPermissionHandler>();
        services.AddScoped<IAuthorizationHandler, CatechistQrRosterAuthorizationHandler>();
    }

    private static readonly HashSet<string> AllowedSessionRoutes = new(StringComparer.OrdinalIgnoreCase)
    {
        "/api/access/session/login",
        "/api/access/session/refresh",
        "/api/access/session/logout"
    };

    public static void ValidateEndpoints(IEnumerable<EndpointDataSource> sources)
    {
        var seenSessionRoutes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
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
            if (AllowedSessionRoutes.Contains(text))
            {
                var methods = endpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods;
                var isPostOnly = methods is { Count: 1 } &&
                    string.Equals(methods[0], HttpMethods.Post, StringComparison.OrdinalIgnoreCase);
                var hasMetadata = endpoint.Metadata.GetMetadata<AccessSessionEndpointMetadata>() is not null;
                if (!anonymous || !isPostOnly || !hasMetadata)
                    throw new InvalidOperationException("A session lifecycle route must declare POST, anonymous, and session endpoint metadata.");
                seenSessionRoutes.Add(text);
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

        if (seenSessionRoutes.Count != AllowedSessionRoutes.Count || catalogRoutes == 0 || protectedAccessRoutes == 0)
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

    private sealed class CatechistQrRosterRequirement : IAuthorizationRequirement;

    private sealed class CatechistQrRosterAuthorizationHandler(IAccessPolicyReader access, IHttpContextAccessor http)
        : AuthorizationHandler<CatechistQrRosterRequirement>
    {
        protected override async Task HandleRequirementAsync(
            AuthorizationHandlerContext context, CatechistQrRosterRequirement requirement)
        {
            if (!Guid.TryParse(context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value, out var accountId))
                return;
            if (await access.HasAnyGrantAsync(accountId, CatalogFunctions.CatechistQr, CatechistQrRosterActions,
                http.HttpContext?.RequestAborted ?? CancellationToken.None))
                context.Succeed(requirement);
        }
    }
}
