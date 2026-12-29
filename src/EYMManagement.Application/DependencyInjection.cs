using EYMManagement.Application.Catalog;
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
        services.AddValidatorsFromAssembly(assembly, includeInternalTypes: true);
        services.AddMediatR(config =>
        {
            config.RegisterServicesFromAssembly(assembly);
            config.AddOpenBehavior(typeof(CatalogValidationBehavior<,>));
        });
        return services;
    }
}
