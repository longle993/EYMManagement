using Microsoft.OpenApi;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;

namespace EYMManagement.Api.Catalog;

internal static class CatalogWorkbookExportEndpoints
{
    public static void Map(RouteGroupBuilder catalog)
    {
        MapScreen(catalog, "catechists", CatalogFunctions.Catechist, WorkbookScreen.Catechists);
        MapScreen(catalog, "classrooms", CatalogFunctions.Class, WorkbookScreen.Classrooms);
    }

    private static void MapScreen(RouteGroupBuilder catalog, string path, string function, WorkbookScreen screen)
    {
        var group = catalog.MapGroup($"/{path}/export/templates").WithTags($"{path} export");
        group.MapGet("", (ICatalogWorkbookTemplates templates) => TypedResults.Ok(new ExportTemplateList(
                templates.List(screen, import: false).Select(template =>
                    new ExportTemplateItem(template.Id, template.Label, template.Revision, template.IsDefault)).ToArray())))
            .WithMetadata(new PermissionAttribute(function, CatalogActions.Export))
            .Produces<ExportTemplateList>(StatusCodes.Status200OK)
            .CatalogProblems(503);

        var download = group.MapGet("/{templateId}/workbook", (string templateId, HttpContext context,
                ICatalogWorkbookTemplates templates, ICatalogWorkbookSheetWriter writer, IWorkbookFiles files,
                IHostApplicationLifetime lifetime, CancellationToken ct) =>
            {
                var template = templates.Find(screen, import: false, templateId) ?? throw new CatalogException("template_not_found");
                var year = screen == WorkbookScreen.Classrooms ? YearFilter(context.Request) : null;
                var reader = context.RequestServices.GetRequiredKeyedService<ICatalogWorkbookExportReader>(screen);
                return Write(template, year, reader, writer, files, lifetime, context, ct);
            })
            .WithMetadata(new PermissionAttribute(function, CatalogActions.Export))
            .Produces(StatusCodes.Status200OK, contentType: ImportEndpoints.Media)
            .AddOpenApiOperationTransformer((operation, _, _) => ImportEndpoints.AddFile(operation))
            .CatalogProblems(400, 404, 422, 503);
        if (screen == WorkbookScreen.Classrooms)
            download.AddOpenApiOperationTransformer((operation, _, _) =>
            {
                operation.Parameters ??= [];
                operation.Parameters.Add(new OpenApiParameter
                {
                    Name = "academicYearId",
                    In = ParameterLocation.Query,
                    Required = false,
                    Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
                });
                return Task.CompletedTask;
            });
    }

    private static Guid? YearFilter(HttpRequest request)
    {
        var year = request.Query["academicYearId"];
        if (year.Count == 0)
            return null;
        if (year.Count != 1 || !Guid.TryParseExact(year[0], "D", out var parsed) || parsed == Guid.Empty)
            throw new CatalogException("invalid_excel_request");
        return parsed;
    }

    private static async Task<IResult> Write(CatalogWorkbookTemplate template, Guid? year,
        ICatalogWorkbookExportReader reader, ICatalogWorkbookSheetWriter writer, IWorkbookFiles files,
        IHostApplicationLifetime lifetime, HttpContext context, CancellationToken ct)
    {
        var operation = await files.BeginAsync(ct, lifetime.ApplicationStopping);
        IExportStage? stage = null;
        var transferred = false;
        try
        {
            stage = await files.CreateOutputAsync(operation.Token);
            await writer.WriteAsync(template, reader.ReadAsync(template, year, operation.Token), stage.Destination, operation.Token);
            stage.Complete();
            var file = new WorkbookFileResult(stage.Content, stage.Length, template.Id + ".xlsx", operation.Token);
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
