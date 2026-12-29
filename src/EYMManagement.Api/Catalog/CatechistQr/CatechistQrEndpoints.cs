using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Catalog;

public sealed record CatechistQrSelectionRequest(IReadOnlyList<Guid> CatechistIds);

internal sealed class CatechistQrIdRequest
{
    [FromRoute(Name = "catechistId")]
    public Guid CatechistId { get; init; }
}

internal sealed class CatechistQrSelectionRouteRequest
{
    [FromBody]
    public CatechistQrSelectionRequest Body { get; init; } = null!;
}

internal sealed class CatechistQrEndpoints(ISender sender)
{
    private const string Prefix = "/catechist-qr";
    internal const string PngMediaType = "image/png";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Prefix).WithTags("CatechistQr");

        group.MapGet("/{catechistId:guid}/image",
                [Permission(CatalogFunctions.CatechistQr, CatalogActions.View)]
                ([AsParameters] CatechistQrIdRequest request, CatechistQrEndpoints handler, CancellationToken ct) =>
                    handler.Image(request, ct))
            .ProducesQrPng()
            .CatalogProblems(400, 404, 503);

        group.MapPost("/issue",
                [Permission(CatalogFunctions.CatechistQr, CatalogActions.Issue)]
                ([AsParameters] CatechistQrSelectionRouteRequest request, CatechistQrEndpoints handler, CancellationToken ct) =>
                    handler.Issue(request, ct))
            .CatalogProblems(400, 413, 415, 503);

        group.MapPost("/{catechistId:guid}/reissue",
                [Permission(CatalogFunctions.CatechistQr, CatalogActions.Reissue)]
                ([AsParameters] CatechistQrIdRequest request, CatechistQrEndpoints handler, CancellationToken ct) =>
                    handler.Reissue(request, ct))
            .CatalogProblems(400, 404, 409, 503);

        group.MapGet("/{catechistId:guid}/export",
                [Permission(CatalogFunctions.CatechistQr, CatalogActions.Export)]
                ([AsParameters] CatechistQrIdRequest request, CatechistQrEndpoints handler, CancellationToken ct) =>
                    handler.ExportSingle(request, ct))
            .ProducesQrPng()
            .CatalogProblems(400, 404, 503);

        group.MapPost("/export",
                [Permission(CatalogFunctions.CatechistQr, CatalogActions.Export)]
                ([AsParameters] CatechistQrSelectionRouteRequest request, CatechistQrEndpoints handler, CancellationToken ct) =>
                    handler.ExportGroup(request, ct))
            .CatalogProblems(400, 413, 415, 422, 503);
    }

    public async Task<FileContentHttpResult> Image(CatechistQrIdRequest request, CancellationToken ct)
    {
        var png = await sender.Send(new GetCatechistQrImageQuery(request.CatechistId), ct);
        return TypedResults.File(png, PngMediaType);
    }

    public async Task<Ok<CatechistQrIssueResponse>> Issue(CatechistQrSelectionRouteRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new IssueCatechistQrCommand(request.Body.CatechistIds), ct));

    public async Task<NoContent> Reissue(CatechistQrIdRequest request, CancellationToken ct)
    {
        await sender.Send(new ReissueCatechistQrCommand(request.CatechistId), ct);
        return TypedResults.NoContent();
    }

    public async Task<FileContentHttpResult> ExportSingle(CatechistQrIdRequest request, CancellationToken ct)
    {
        var png = await sender.Send(new GetCatechistQrImageQuery(request.CatechistId), ct);
        return TypedResults.File(png, PngMediaType, fileDownloadName: "catechist-qr.png");
    }

    public async Task<Ok<CatechistQrExportResponse>> ExportGroup(
        CatechistQrSelectionRouteRequest request, CancellationToken ct)
    {
        var result = await sender.Send(new ExportCatechistQrGroupQuery(request.Body.CatechistIds), ct);
        var pdfBase64 = result.PdfBytes is null ? null : Convert.ToBase64String(result.PdfBytes);
        return TypedResults.Ok(new CatechistQrExportResponse(pdfBase64, result.Skipped));
    }
}

internal static class CatechistQrOpenApi
{
    public static RouteHandlerBuilder ProducesQrPng(this RouteHandlerBuilder endpoint) =>
        endpoint.Produces(StatusCodes.Status200OK, contentType: CatechistQrEndpoints.PngMediaType)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                if (operation.Responses?.TryGetValue("200", out var response) == true &&
                    response is OpenApiResponse success)
                {
                    success.Content ??= new Dictionary<string, OpenApiMediaType>();
                    success.Content[CatechistQrEndpoints.PngMediaType] = new OpenApiMediaType
                    {
                        Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "binary" }
                    };
                }

                return Task.CompletedTask;
            });
}
