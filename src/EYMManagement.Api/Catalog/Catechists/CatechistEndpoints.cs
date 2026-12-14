using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class CatechistEndpoints(ISender sender)
{
    private const string Collection = "/catechists";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("Catechists");
        group.MapGet("",
            [Permission(CatalogFunctions.Catechist, CatalogActions.View)]
            (CatechistEndpoints handler, CancellationToken ct) => handler.List(ct))
            .CatalogProblems(503);
        group.MapGet("/paged",
            [Permission(CatalogFunctions.Catechist, CatalogActions.View)]
            ([AsParameters] CatalogPageRequest request, CatechistEndpoints handler, CancellationToken ct) => handler.Page(request, ct))
            .CatalogProblems(400, 503);
        group.MapGet("/{id:guid}",
            [Permission(CatalogFunctions.Catechist, CatalogActions.View)]
            ([AsParameters] CatalogIdRequest request, CatechistEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("",
            [Permission(CatalogFunctions.Catechist, CatalogActions.Create)]
            ([AsParameters] CatechistCreateRequest request, CatechistEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 415, 503)
            .WithLocationHeader();
        group.MapPut("/{id:guid}",
            [Permission(CatalogFunctions.Catechist, CatalogActions.Update)]
            ([AsParameters] CatechistUpdateRequest request, CatechistEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 415, 503);
        group.MapDelete("/{id:guid}",
            [Permission(CatalogFunctions.Catechist, CatalogActions.Delete)]
            ([AsParameters] CatalogIdRequest request, CatechistEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<IReadOnlyList<CatechistDto>>> List(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListCatechistsQuery(), ct));

    public async Task<Ok<PageFiltered<CatechistDto>>> Page(CatalogPageRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new PageCatechistsQuery(request.Page, request.PageSize), ct));

    public async Task<Ok<CatechistDto>> Handler(CatalogIdRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetCatechistQuery(request.Id), ct));

    public async Task<Created<CatechistDto>> Handler(CatechistCreateRequest request, CancellationToken ct)
    {
        var body = request.Body;
        var result = await sender.Send(new CreateCatechistCommand(
            body.SaintName, body.SurnameAndMiddleName, body.GivenName, body.DateOfBirth), ct);
        return TypedResults.Created($"/api/catalog{Collection}/{result.Id:D}", result);
    }

    public async Task<Ok<CatechistDto>> Handler(CatechistUpdateRequest request, CancellationToken ct)
    {
        var body = request.Body;
        return TypedResults.Ok(await sender.Send(new UpdateCatechistCommand(
            request.Id, body.SaintName, body.SurnameAndMiddleName, body.GivenName, body.DateOfBirth), ct));
    }

    public async Task<NoContent> Delete(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteCatechistCommand(request.Id), ct);
        return TypedResults.NoContent();
    }
}
