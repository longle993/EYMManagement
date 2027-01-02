using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;

namespace EYMManagement.Api.Catalog;

internal static class CatalogWorkbookImportEndpoints
{
    public static void Map(RouteGroupBuilder catalog)
    {
        MapScreen(catalog, "catechists", CatalogFunctions.Catechist, WorkbookScreen.Catechists);
        MapScreen(catalog, "classrooms", CatalogFunctions.Class, WorkbookScreen.Classrooms);
    }

    private static void MapScreen(RouteGroupBuilder catalog, string path, string function, WorkbookScreen screen)
    {
        var group = catalog.MapGroup($"/{path}/import/templates").WithTags($"{path} import");
        group.MapGet("", (ICatalogWorkbookTemplates templates) => TypedResults.Ok(new ImportTemplateList(
                templates.List(screen, import: true).Select(template => new ImportTemplateItem(template.Id,
                    template.Label, template.Revision, template.IsDefault, template.AllowedModes, template.DefaultMode!)).ToArray())))
            .WithMetadata(new PermissionAttribute(function, CatalogActions.Import))
            .Produces<ImportTemplateList>(StatusCodes.Status200OK)
            .CatalogProblems(503);
        group.MapGet("/{templateId}/blank", (string templateId, HttpContext context,
            ICatalogWorkbookTemplates templates, ICatalogWorkbookSheetWriter writer, IWorkbookFiles files,
            IHostApplicationLifetime lifetime, CancellationToken ct) =>
        {
            var template = templates.Find(screen, import: true, templateId) ?? throw new CatalogException("template_not_found");
            return Blank(template, context, writer, files, lifetime, ct);
        })
            .WithMetadata(new PermissionAttribute(function, CatalogActions.Import))
            .Produces(StatusCodes.Status200OK, contentType: ImportEndpoints.Media)
            .AddOpenApiOperationTransformer((operation, _, _) => ImportEndpoints.AddFile(operation))
            .CatalogProblems(404, 503);
        group.MapPost("/{templateId}/preview",
            ([AsParameters] ImportPreviewRequest request, HttpContext context, ICatalogWorkbookImport importer,
                IWorkbookFiles files, IHostApplicationLifetime lifetime, CancellationToken ct) =>
            {
                var report = ImportEndpoints.Query(context.Request, "report");
                var mode = ImportEndpoints.Query(context.Request, "mode");
                var media = ImportEndpoints.MediaAccepted(context.Request);
                return ImportEndpoints.Execute(context, media, files, lifetime, ct, async (staged, token) =>
                {
                    var result = await importer.PreviewAsync(screen, request.TemplateId, report.Value, mode.Value, report.Repeated,
                        mode.Repeated, media, staged?.Content, staged?.Digest, token);
                    return Results.Json(result.Report, ChildImportJson.Options, statusCode: result.StatusCode);
                });
            })
            .WithMetadata(new PermissionAttribute(function, CatalogActions.Import))
            .Produces<ChildImportPreviewReport>(StatusCodes.Status200OK)
            .Produces<ChildImportPreviewReport>(StatusCodes.Status415UnsupportedMediaType)
            .Produces<ChildImportPreviewReport>(StatusCodes.Status422UnprocessableEntity)
            .ProducesProblem(StatusCodes.Status413PayloadTooLarge)
            .AddOpenApiOperationTransformer((operation, _, _) => ImportEndpoints.AddWorkbookInput(operation))
            .CatalogProblems(400, 404, 409, 503)
            .DisableAntiforgery();
        group.MapPost("/{templateId}/confirm",
            ([AsParameters] ImportConfirmRequest request, HttpContext context, ICatalogWorkbookImport importer,
                IWorkbookFiles files, IHostApplicationLifetime lifetime, CancellationToken ct) =>
            {
                var mode = ImportEndpoints.Query(context.Request, "mode");
                var proof = context.Request.Headers["X-Import-Preview"];
                var media = ImportEndpoints.MediaAccepted(context.Request);
                return ImportEndpoints.Execute(context, media, files, lifetime, ct, async (staged, token) =>
                    TypedResults.Ok(await importer.ConfirmAsync(screen, request.TemplateId, mode.Value, mode.Repeated, media,
                        proof.Count == 1 ? proof[0] : null, staged?.Content, staged?.Digest, token)));
            })
            .WithMetadata(new PermissionAttribute(function, CatalogActions.Import))
            .Produces<ChildImportOutcome>(StatusCodes.Status200OK)
            .AddOpenApiOperationTransformer((operation, _, _) => ImportEndpoints.AddWorkbookInput(operation))
            .CatalogProblems(400, 404, 409, 413, 415, 503)
            .DisableAntiforgery();
    }

    private static async Task<IResult> Blank(CatalogWorkbookTemplate template, HttpContext context,
        ICatalogWorkbookSheetWriter writer, IWorkbookFiles files, IHostApplicationLifetime lifetime, CancellationToken ct)
    {
        var operation = await files.BeginAsync(ct, lifetime.ApplicationStopping);
        WorkbookRelease? lease = null;
        var transferred = false;
        try
        {
            var bytes = writer.WriteBlank(template, operation.Token);
            operation.Token.ThrowIfCancellationRequested();
            var content = new MemoryStream(bytes, writable: false);
            var fileName = BlankFileName(template);
            var file = new WorkbookFileResult(content, bytes.LongLength, fileName, operation.Token);
            lease = new WorkbookRelease(new BlankWorkbookFileResult(file, operation.Token), content, operation);
            var result = ImportEndpoints.Offer(context, lease);
            transferred = true;
            return result;
        }
        catch (OperationCanceledException) when (!context.RequestAborted.IsCancellationRequested)
        {
            throw new CatalogException("excel_busy");
        }
        finally
        {
            if (!transferred)
                await (lease?.DisposeAsync() ?? operation.DisposeAsync());
        }
    }

    private static string BlankFileName(CatalogWorkbookTemplate template)
    {
        var screenSlug = template.Screen == WorkbookScreen.Catechists ? "giao-ly-vien" : "lop-hoc";
        var templateSlug = template.Id switch
        {
            "basic" => "co-ban",
            "roster" => "danh-sach",
            _ => template.Id
        };
        return $"mau-nhap-{screenSlug}-{templateSlug}.xlsx";
    }

    private sealed class BlankWorkbookFileResult(WorkbookFileResult file, CancellationToken operationToken) : IResult
    {
        public async Task ExecuteAsync(HttpContext context)
        {
            try
            {
                await file.ExecuteAsync(context);
            }
            catch (OperationCanceledException) when (operationToken.IsCancellationRequested &&
                !context.RequestAborted.IsCancellationRequested && !context.Response.HasStarted)
            {
                throw new CatalogException("excel_busy");
            }
        }
    }
}
