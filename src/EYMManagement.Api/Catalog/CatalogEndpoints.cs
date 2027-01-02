using EYMManagement.Api.Security;
using Microsoft.AspNetCore.Mvc;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Catalog;

internal sealed class CatalogIdRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }
}

internal static class CatalogEndpoints
{
    public static void AddCatalogEndpoints(this IServiceCollection services)
    {
        services.AddScoped<AcademicYearEndpoints>();
        services.AddScoped<ClassroomEndpoints>();
        services.AddScoped<DivisionEndpoints>();
        services.AddScoped<ChildEndpoints>();
        services.AddScoped<ChildEnrollmentEndpoints>();
        services.AddScoped<ImportEndpoints>();
        services.AddScoped<ExportEndpoints>();
        services.AddScoped<CatechistEndpoints>();
        services.AddScoped<CatechistAssignmentEndpoints>();
        services.AddScoped<LessonScheduleEndpoints>();
        services.AddScoped<AttendanceLeaveEndpoints>();
        services.AddScoped<AttendanceReportEndpoints>();
        services.AddScoped<CatechistAttendanceEndpoints>();
        services.AddScoped<CatechistQrEndpoints>();
        services.AddScoped<QrAttendanceEndpoints>();
    }

    public static void MapCatalog(this WebApplication app)
    {
        var catalog = app.MapGroup("/api/catalog").RequireAuthorization(AccessAuthorization.CatalogPolicy);
        AcademicYearEndpoints.Map(catalog);
        ClassroomEndpoints.Map(catalog);
        DivisionEndpoints.Map(catalog);
        ChildEndpoints.Map(catalog);
        ChildEnrollmentEndpoints.Map(catalog);
        ImportEndpoints.Map(catalog);
        ExportEndpoints.Map(catalog);
        CatechistEndpoints.Map(catalog);
        CatalogWorkbookImportEndpoints.Map(catalog);
        CatalogWorkbookExportEndpoints.Map(catalog);
        CatechistAssignmentEndpoints.Map(catalog);
        LessonScheduleEndpoints.Map(catalog);
        AttendanceReportEndpoints.Map(catalog);
        AttendanceLeaveEndpoints.Map(catalog, app.MapGroup("/api/catalog").RequireAuthorization(AccessAuthorization.AuthenticatedPolicy));
        CatechistAttendanceEndpoints.Map(catalog);
        CatechistQrEndpoints.Map(catalog);
        QrAttendanceEndpoints.Map(catalog);
    }

    public static RouteHandlerBuilder CatalogProblems(this RouteHandlerBuilder builder, params int[] statuses)
    {
        foreach (var status in statuses.Concat([401, 403, 500]))
            builder.ProducesProblem(status);
        return builder;
    }

    public static RouteHandlerBuilder WithBearerContract(this RouteHandlerBuilder builder) =>
        builder.AddOpenApiOperationTransformer((operation, context, _) =>
        {
            operation.Security =
            [
                new OpenApiSecurityRequirement
                {
                    [new OpenApiSecuritySchemeReference("Bearer", context.Document)] = []
                }
            ];
            return Task.CompletedTask;
        });
}
