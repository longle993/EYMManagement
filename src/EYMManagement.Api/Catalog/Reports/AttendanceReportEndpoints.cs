using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class AttendanceReportEndpoints(AttendanceReport report, IAttendanceReportWorkbookWriter writer,
    IWorkbookFiles files, IHostApplicationLifetime lifetime)
{
    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup("/reports/catechist-attendance").WithTags("AttendanceReport");
        group.MapGet("",
            [Permission(CatalogFunctions.Report, CatalogActions.View)]
            ([AsParameters] AttendanceReportRequest request, AttendanceReportEndpoints handler, HttpContext context, CancellationToken ct) =>
                handler.Read(request, context, ct))
            .WithName("getAttendanceReport").WithBearerContract().CatalogProblems(400, 404, 503);
        group.MapGet("/export",
            [Permission(CatalogFunctions.Report, CatalogActions.Export)]
            ([AsParameters] AttendanceReportFilters filters, AttendanceReportEndpoints handler, HttpContext context, CancellationToken ct) =>
                handler.Export(filters.ToQuery(), context, ct))
            .WithName("exportAttendanceReport").WithBearerContract()
            .Produces(StatusCodes.Status200OK, contentType: ImportEndpoints.Media)
            .Produces(StatusCodes.Status204NoContent)
            .AddOpenApiOperationTransformer((operation, _, _) => ImportEndpoints.AddFile(operation))
            .CatalogProblems(400, 404, 422, 503);
    }

    public async Task<Ok<AttendanceReportDto>> Read(AttendanceReportRequest request, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        return TypedResults.Ok(await report.ReadAsync(request.ToQuery(request.Tab, request.Page, request.PageSize), ct));
    }

    public async Task<IResult> Export(AttendanceReportQuery query, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        var operation = await files.BeginAsync(ct, lifetime.ApplicationStopping);
        IExportStage? stage = null;
        var transferred = false;
        try
        {
            var (scope, data) = await report.ExportAsync(query, operation.Token);
            if (data.Summary.TotalLessons == 0)
                return TypedResults.NoContent();

            stage = await files.CreateOutputAsync(operation.Token);
            await writer.WriteAsync(scope, data, stage.Destination, operation.Token);
            stage.Complete();
            var file = new WorkbookFileResult(stage.Content, stage.Length, "catechist-attendance.xlsx", operation.Token);
            var lease = new WorkbookRelease(file, stage, operation);
            transferred = true;
            try
            {
                return ImportEndpoints.Offer(context, lease);
            }
            catch
            {
                await lease.DisposeAsync();
                throw;
            }
        }
        catch (OperationCanceledException) when (!context.RequestAborted.IsCancellationRequested)
        {
            throw new CatalogException("excel_busy");
        }
        finally
        {
            if (!transferred)
            {
                try
                {
                    if (stage is not null)
                        await stage.DisposeAsync();
                }
                finally
                {
                    await operation.DisposeAsync();
                }
            }
        }
    }
}

internal class AttendanceReportFilters
{
    [FromQuery(Name = "academicYearId")] public Guid? AcademicYearId { get; init; }
    [FromQuery(Name = "fromDate")] public string? FromDate { get; init; }
    [FromQuery(Name = "toDate")] public string? ToDate { get; init; }
    [FromQuery(Name = "divisionId")] public Guid? DivisionId { get; init; }
    [FromQuery(Name = "classroomId")] public Guid? ClassroomId { get; init; }
    [FromQuery(Name = "q")] public string? Q { get; init; }

    public AttendanceReportQuery ToQuery(string? tab = null, int? page = null, int? pageSize = null) =>
        new(AcademicYearId, FromDate, ToDate, DivisionId, ClassroomId, Q, tab, page, pageSize);
}

internal sealed class AttendanceReportRequest : AttendanceReportFilters
{
    [FromQuery(Name = "tab")] public string? Tab { get; init; }
    [FromQuery(Name = "page")] public int? Page { get; init; }
    [FromQuery(Name = "pageSize")] public int? PageSize { get; init; }
}
