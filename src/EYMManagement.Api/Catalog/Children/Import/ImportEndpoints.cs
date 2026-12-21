using System.Net.Http.Headers;
using EYMManagement.Api.Security;
using Microsoft.OpenApi;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class ImportEndpoints(
    ISender sender,
    IHttpContextAccessor http,
    IHostApplicationLifetime lifetime,
    IWorkbookFiles files)
{
    internal const string Media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    internal const string ResultFilterKey = "Children.Workbook.ResultFilter";
    private const int BodyLimit = 5 * 1024 * 1024;

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup("/children/import/templates").WithTags("Children import");
        group.MapGet("",
            [Permission(CatalogFunctions.Child, CatalogActions.Import)]
            (ImportEndpoints handler, CancellationToken ct) => handler.Handler(ct))
            .Produces<ImportTemplateList>(StatusCodes.Status200OK)
            .CatalogProblems(503);
        group.MapGet("/{templateId}/blank",
            [Permission(CatalogFunctions.Child, CatalogActions.Import)]
            ([AsParameters] ImportTemplateRequest request, ImportEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .Produces(StatusCodes.Status200OK, contentType: Media)
            .AddOpenApiOperationTransformer((operation, _, _) => AddFile(operation))
            .CatalogProblems(404, 503);
        group.MapPost("/{templateId}/preview",
            [Permission(CatalogFunctions.Child, CatalogActions.Import)]
            ([AsParameters] ImportPreviewRequest request, ImportEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .Produces<ChildImportPreviewReport>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status415UnsupportedMediaType)
            .Produces(StatusCodes.Status413PayloadTooLarge)
            .AddOpenApiOperationTransformer((operation, _, _) => AddWorkbookInput(operation))
            .CatalogProblems(400, 404, 409, 422, 503)
            .DisableAntiforgery();
        group.MapPost("/{templateId}/confirm",
            [Permission(CatalogFunctions.Child, CatalogActions.Import)]
            ([AsParameters] ImportConfirmRequest request, ImportEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .Produces<ChildImportOutcome>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status415UnsupportedMediaType)
            .Produces(StatusCodes.Status413PayloadTooLarge)
            .AddOpenApiOperationTransformer((operation, _, _) => AddWorkbookInput(operation))
            .CatalogProblems(400, 404, 409, 503)
            .DisableAntiforgery();
    }

    public async Task<Ok<ImportTemplateList>> Handler(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListImportTemplatesQuery(), ct));

    public async Task<IResult> Handler(ImportTemplateRequest request, CancellationToken ct)
    {
        var download = await sender.Send(new ImportBlankQuery(request.TemplateId), ct)
            ?? throw new CatalogException("template_not_found");
        return Results.File(download.Content, Media, download.FileName, enableRangeProcessing: false);
    }

    public Task<IResult> Handler(ImportPreviewRequest request, CancellationToken ct)
    {
        var context = http.HttpContext ?? throw new CatalogException("invalid_excel_request");
        var report = Query(context.Request, "report");
        var mode = Query(context.Request, "mode");
        return Execute(context, MediaAccepted(context.Request), files, lifetime, ct, async (staged, token) =>
        {
            var result = await sender.Send(new PreviewChildImportCommand(
                request.TemplateId, report.Value, mode.Value, report.Repeated, mode.Repeated,
                MediaAccepted(context.Request), staged?.Content, staged?.Digest), token);
            return Results.Json(result.Report, ChildImportJson.Options, statusCode: result.StatusCode);
        });
    }

    public Task<IResult> Handler(ImportConfirmRequest request, CancellationToken ct)
    {
        var context = http.HttpContext ?? throw new CatalogException("invalid_excel_request");
        var mode = Query(context.Request, "mode");
        return Execute(context, MediaAccepted(context.Request), files, lifetime, ct, async (staged, token) =>
        {
            var outcome = await sender.Send(new ConfirmChildImportCommand(
                request.TemplateId, mode.Value, mode.Repeated, MediaAccepted(context.Request), request.Preview,
                staged?.Content, staged?.Digest), token);
            return TypedResults.Ok(outcome);
        });
    }

    internal static async Task<IResult> Execute(
        HttpContext context, bool media, IWorkbookFiles files, IHostApplicationLifetime lifetime, CancellationToken ct, Func<IStagedWorkbook?, CancellationToken, Task<IResult>> execute)
    {
        if (media && context.Request.ContentLength > BodyLimit)
            throw new CatalogException("workbook_too_large");
        var operation = await files.BeginAsync(ct, lifetime.ApplicationStopping);
        IStagedWorkbook? staged = null;
        var transferred = false;
        try
        {
            if (media)
                staged = await files.CopyInputAsync(context.Request.Body, operation.Token);
            var result = await execute(staged, operation.Token);
            if (staged is not null)
                await staged.DisposeAsync();
            staged = null;
            transferred = true;
            return Offer(context, new WorkbookRelease(result, operation, EmptyRelease.Instance));
        }
        catch (BadHttpRequestException error) when (media && error.StatusCode == StatusCodes.Status413PayloadTooLarge)
        {
            throw new CatalogException("workbook_too_large");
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
                    if (staged is not null)
                        await staged.DisposeAsync();
                }
                finally
                {
                    await operation.DisposeAsync();
                }
            }
        }
    }

    internal static IResult Offer(HttpContext context, WorkbookRelease owned)
    {
        context.Response.RegisterForDisposeAsync(owned);
        var filter = context.RequestServices.GetKeyedService<Func<HttpContext, IResult, IResult>>(ResultFilterKey);
        return filter?.Invoke(context, owned) ?? owned;
    }

    internal static (string? Value, bool Repeated) Query(HttpRequest request, string name)
    {
        var values = request.Query[name];
        return values.Count switch
        {
            0 => (null, false),
            1 => (values[0], false),
            _ => (values[0], true)
        };
    }

    internal static bool MediaAccepted(HttpRequest request)
    {
        if (request.Headers.ContentEncoding.Count > 0)
            return false;
        return MediaTypeHeaderValue.TryParse(request.ContentType, out var parsed) &&
            string.Equals(parsed.MediaType, Media, StringComparison.OrdinalIgnoreCase) &&
            !parsed.Parameters.Any();
    }

    internal static Task AddWorkbookInput(OpenApiOperation operation)
    {
        operation.RequestBody = new OpenApiRequestBody
        {
            Required = true,
            Content = new Dictionary<string, OpenApiMediaType>
            {
                [Media] = new OpenApiMediaType
                {
                    Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "binary" }
                }
            }
        };
        return Task.CompletedTask;
    }

    internal static Task AddFile(OpenApiOperation operation)
    {
        if (operation.Responses?.TryGetValue("200", out var response) == true && response is OpenApiResponse success)
        {
            success.Content ??= new Dictionary<string, OpenApiMediaType>();
            success.Content[Media] = new OpenApiMediaType
            {
                Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "binary" }
            };
        }

        return Task.CompletedTask;
    }
}
