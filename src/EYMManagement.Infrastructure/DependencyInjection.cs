using EYMManagement.Application.Abstractions;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace EYMManagement.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, Func<IServiceProvider, string> getConnectionString)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddScoped<AuditSaveChangesInterceptor>();
        services.AddDbContext<CatalogDbContext>((provider, options) =>
        {
            var sqlite = new SqliteConnectionStringBuilder(getConnectionString(provider))
            {
                ForeignKeys = true,
                DefaultTimeout = 5
            };
            options.UseSqlite(sqlite.ConnectionString)
                .AddInterceptors(provider.GetRequiredService<AuditSaveChangesInterceptor>());
        });
        services.AddScoped(typeof(ICatalogRepository<>), typeof(CatalogRepository<>));
        services.AddScoped<IUnitOfWork, SqliteUnitOfWork>();
        return services;
    }
}
