using EYMManagement.Application.Catalog;
using EYMManagement.Application.Dashboards;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;

namespace EYMManagement.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        var assembly = typeof(DependencyInjection).Assembly;
        services.AddScoped<ICatalogWorkbookImport, CatalogWorkbookImport>();
        services.AddScoped<IYearReadScope, YearReadScope>();
        services.AddScoped<AttendanceRoster>();
        services.AddScoped<AttendanceReport>();
        services.AddScoped<DashboardConfiguration>();
        services.AddValidatorsFromAssembly(assembly, includeInternalTypes: true);
        services.AddMediatR(config =>
        {
            config.RegisterServicesFromAssembly(assembly);
            config.AddOpenBehavior(typeof(CatalogValidationBehavior<,>));
        });
        return services;
    }
}
