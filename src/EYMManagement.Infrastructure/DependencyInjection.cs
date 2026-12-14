using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Infrastructure.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace EYMManagement.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, Func<IServiceProvider, string?> getConnectionString)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddHttpContextAccessor();
        services.AddScoped<AccessAuditContext>();
        services.AddScoped<AuditSaveChangesInterceptor>();
        services.AddDbContext<CatalogDbContext>((provider, options) =>
        {
            options.UseCatalogSqlServer(getConnectionString(provider))
                .AddInterceptors(provider.GetRequiredService<AuditSaveChangesInterceptor>());
        });
        services.AddIdentityCore<AccessUser>(options =>
            {
                options.Password.RequiredLength = 15;
                options.Password.RequiredUniqueChars = 1;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
                options.Lockout.AllowedForNewUsers = true;
                options.User.AllowedUserNameCharacters =
                    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-";
                options.User.RequireUniqueEmail = false;
            })
            .AddRoles<Roles>()
            .AddEntityFrameworkStores<CatalogDbContext>()
            .AddSignInManager();
        services.AddScoped(typeof(ICatalogRepository<>), typeof(CatalogRepository<>));
        services.AddScoped<IUnitOfWork, SqlServerUnitOfWork>();
        services.AddScoped<IAccessAccountStore, AccessAccountStore>();
        services.AddScoped<IAccessRoleStore, AccessRoleStore>();
        services.AddScoped<IAccessPolicyReader, AccessPolicyReader>();
        services.AddScoped<IAccessSessionStore, AccessSessionStore>();
        services.AddScoped<IAccessBootstrap, AccessBootstrap>();
        services.AddScoped<AccessUseCases>();
        return services;
    }
}
