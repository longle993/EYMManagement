using EYMManagement.Api.Catalog;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Application.Dashboards;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.AspNetCore.Mvc;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Dashboards;

internal static class DashboardEndpoints
{
    public static void MapDashboards(this WebApplication app)
    {
        var group = app.MapGroup("/api/dashboards").WithTags("Dashboards");
        var admin = group.MapGroup("").RequireAuthorization(AccessAuthorization.AdministratorPolicy);
        admin.MapGet("/layouts", async (DashboardConfiguration service, CancellationToken ct) =>
                TypedResults.Ok(await service.ListAsync(ct)))
            .WithName("listDashboardLayouts").WithBearerContract().CatalogProblems(503);
        admin.MapGet("/layouts/{layoutId}", async (Guid layoutId, DashboardConfiguration service, CancellationToken ct) =>
                TypedResults.Ok(await service.GetAsync(layoutId, ct)))
            .WithName("getDashboardLayout").WithBearerContract().CatalogProblems(400, 404, 503);
        admin.MapPost("/layouts", async (DashboardLayoutBody body, DashboardConfiguration service, CancellationToken ct) =>
            {
                var layout = await service.SaveLayoutAsync(null, body, ct);
                return TypedResults.Created($"/api/dashboards/layouts/{layout.Id:D}", layout);
            })
            .WithName("createDashboardLayout").WithBearerContract().WithLocationHeader().CatalogProblems(400, 413, 415, 503);
        admin.MapPut("/layouts/{layoutId}", async (Guid layoutId, DashboardLayoutBody body, DashboardConfiguration service,
                CancellationToken ct) => TypedResults.Ok(await service.SaveLayoutAsync(layoutId, body, ct)))
            .WithName("updateDashboardLayout").WithBearerContract().CatalogProblems(400, 404, 409, 413, 415, 503);
        admin.MapGet("/arrangement", async (DashboardConfiguration service, CancellationToken ct) =>
                TypedResults.Ok(await service.ReadArrangementAsync(ct)))
            .WithName("getDashboardArrangement").WithBearerContract().CatalogProblems(503);
        admin.MapPut("/arrangement", async (DashboardArrangementBody body, DashboardConfiguration service, CancellationToken ct) =>
                TypedResults.Ok(await service.ArrangeAsync(body, ct)))
            .WithName("updateDashboardArrangement").WithBearerContract().CatalogProblems(400, 409, 413, 415, 503);

        var viewer = group.MapGroup("").RequireAuthorization(AccessAuthorization.CatalogPolicy);
        viewer.MapGet("/eligible",
            [Permission(CatalogFunctions.Dashboard, CatalogActions.View)]
            async (DashboardConfiguration service, CancellationToken ct) => TypedResults.Ok(await service.ReadEligibleAsync(ct)))
            .WithName("getEligibleDashboardLayouts").WithBearerContract().CatalogProblems(503);
        viewer.MapPut("/selection",
            [Permission(CatalogFunctions.Dashboard, CatalogActions.View)]
            async (DashboardSelectionBody body, DashboardConfiguration service, CancellationToken ct) =>
            {
                await service.SelectAsync(body, ct);
                return TypedResults.NoContent();
            })
            .WithName("selectDashboardLayout").WithBearerContract().CatalogProblems(400, 404, 413, 415, 503);
        viewer.MapGet("/layouts/{layoutId}/widgets",
            [Permission(CatalogFunctions.Dashboard, CatalogActions.View)]
            async (Guid layoutId, [AsParameters] DashboardWidgetRequest request, DashboardConfiguration service, CancellationToken ct) =>
                TypedResults.Ok(await service.ReadWidgetsAsync(layoutId, request.ToQuery(), request.LessonFromDate,
                    request.LessonToDate, ct)))
            .WithName("getDashboardWidgets").WithBearerContract().WithYearReadScopeHeader().CatalogProblems(400, 404, 503)
            .AddOpenApiOperationTransformer(DescribeWidgets);
    }

    private static async Task DescribeWidgets(OpenApiOperation operation, OpenApiOperationTransformerContext context,
        CancellationToken ct)
    {
        operation.Description = """
            Returns visible widgets in layout order. Position is the zero-based index in the saved layout.
            Data is an AttendanceReportSummary for statistics, a DashboardSeriesPoint array for bars or line,
            and an AttendanceReportRow array for timeline, calendar, or late-and-absent.
            Bars carry groupId and label. Lines carry bucketStart. Weeks start on Monday.
            Timeline and calendar use lessonFromDate and lessonToDate when supplied.
            """;
        var payload = await context.GetOrCreateSchemaAsync(typeof(DashboardWidgetsDto), cancellationToken: ct);
        if (payload.Properties!["items"].Items is OpenApiSchema widget &&
            operation.Responses?["200"].Content?["application/json"] is { } response)
        {
            widget.Properties!["data"] = new OpenApiSchema
            {
                AnyOf =
                [
                    await context.GetOrCreateSchemaAsync(typeof(AttendanceReportSummary), cancellationToken: ct),
                    await context.GetOrCreateSchemaAsync(typeof(DashboardSeriesPoint[]), cancellationToken: ct),
                    await context.GetOrCreateSchemaAsync(typeof(AttendanceReportRow[]), cancellationToken: ct)
                ]
            };
            response.Schema = payload;
        }
    }
}

internal sealed class DashboardWidgetRequest : AttendanceReportFilters
{
    [FromQuery(Name = "lessonFromDate")] public string? LessonFromDate { get; init; }
    [FromQuery(Name = "lessonToDate")] public string? LessonToDate { get; init; }
}
