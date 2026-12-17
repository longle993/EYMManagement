using System.Net.Http.Headers;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class ExportEndpoints(
    ISender sender,
    IHttpContextAccessor http,
    IHostApplicationLifetime lifetime,
    IChildExportTemplates templates,
    IChildExportReader reader,
    IChildExportWorkbookWriter writer,
    IWorkbookFiles files)
{
    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup("/children/export/templates").WithTags("Children export");
        group.MapGet("",
            [Permission(CatalogFunctions.Child, CatalogActions.Export)]
            (ExportEndpoints handler, CancellationToken ct) => handler.Handler(ct))
            .Produces<ExportTemplateList>(StatusCodes.Status200OK)
            .CatalogProblems(503);
        group.MapGet("/{templateId}/workbook",
            [Permission(CatalogFunctions.Child, CatalogActions.Export)]
            ([AsParameters] ExportTemplateRequest request, ExportEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .Produces(StatusCodes.Status200OK, contentType: ImportEndpoints.Media)
            .AddOpenApiOperationTransformer((operation, _, _) => ImportEndpoints.AddFile(operation))
            .CatalogProblems(404, 422, 503);
    }

    public async Task<Ok<ExportTemplateList>> Handler(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListExportTemplatesQuery(), ct));

    public async Task<IResult> Handler(ExportTemplateRequest request, CancellationToken ct)
    {
        var context = http.HttpContext ?? throw new CatalogException("template_not_found");
        var template = templates.Find(request.TemplateId) ?? throw new CatalogException("template_not_found");
        var operation = await files.BeginAsync(ct, lifetime.ApplicationStopping);
        IExportStage? stage = null;
        var transferred = false;
        try
        {
            stage = await files.CreateOutputAsync(operation.Token);
            await writer.WriteAsync(template, reader.ReadAsync(template, operation.Token), stage.Destination, operation.Token);
            stage.Complete();
            var download = new WorkbookFileResult(stage.Content, stage.Length, template.Id + ".xlsx", operation.Token);
            transferred = true;
            return ImportEndpoints.Offer(context, new WorkbookRelease(download, stage, operation));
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

internal sealed class WorkbookFileResult(Stream content, long length, string name, CancellationToken token) : IResult
{
    public async Task ExecuteAsync(HttpContext httpContext)
    {
        if (token.IsCancellationRequested)
        {
            if (!httpContext.RequestAborted.IsCancellationRequested)
                throw new CatalogException("excel_busy");
            return;
        }

        var response = httpContext.Response;
        response.StatusCode = StatusCodes.Status200OK;
        response.ContentType = ImportEndpoints.Media;
        response.ContentLength = length;
        response.Headers.ContentDisposition = new ContentDispositionHeaderValue("attachment") { FileName = name }.ToString();
        try
        {
            await content.CopyToAsync(response.Body, 81920, token);
        }
        catch (Exception) when (response.HasStarted)
        {
            WorkbookOperationLog.Write(httpContext.RequestServices, "export_copy_failed");
            httpContext.Abort();
        }
    }
}

internal sealed class EmptyRelease : IAsyncDisposable
{
    internal static readonly EmptyRelease Instance = new();
    public ValueTask DisposeAsync() => ValueTask.CompletedTask;
}

internal sealed class WorkbookRelease(IResult result, IAsyncDisposable first, IAsyncDisposable second) : IResult, IAsyncDisposable
{
    private int released;

    public async Task ExecuteAsync(HttpContext httpContext)
    {
        try
        {
            await result.ExecuteAsync(httpContext);
        }
        finally
        {
            await DisposeAsync();
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (Interlocked.Exchange(ref released, 1) != 0)
            return;
        try
        {
            await first.DisposeAsync();
        }
        finally
        {
            await second.DisposeAsync();
        }
    }
}
