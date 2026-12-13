using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class ChildEndpoints(ISender sender)
{
    private const string Collection = "/children";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("Children");
        group.MapGet("", (ChildEndpoints handler, CancellationToken ct) => handler.List(ct))
            .CatalogProblems(503);
        group.MapGet("/{id:guid}", ([AsParameters] CatalogIdRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("", ([AsParameters] ChildCreateRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 415, 503)
            .WithLocationHeader();
        group.MapPut("/{id:guid}", ([AsParameters] ChildUpdateRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 415, 503);
        group.MapDelete("/{id:guid}", ([AsParameters] CatalogIdRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 503);
    }

    public async Task<Ok<IReadOnlyList<ChildDto>>> List(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListChildrenQuery(), ct));

    public async Task<Ok<ChildDto>> Handler(CatalogIdRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetChildQuery(request.Id), ct));

    public async Task<Created<ChildDto>> Handler(ChildCreateRequest request, CancellationToken ct)
    {
        var body = request.Body;
        var result = await sender.Send(new CreateChildCommand(
            body.SaintName, body.SurnameAndMiddleName, body.GivenName, body.DateOfBirth, body.ParentPhone), ct);
        return TypedResults.Created($"/api/catalog{Collection}/{result.Id:D}", result);
    }

    public async Task<Ok<ChildDto>> Handler(ChildUpdateRequest request, CancellationToken ct)
    {
        var body = request.Body;
        return TypedResults.Ok(await sender.Send(new UpdateChildCommand(
            request.Id, body.SaintName, body.SurnameAndMiddleName, body.GivenName, body.DateOfBirth,
            body.ParentPhone), ct));
    }

    public async Task<NoContent> Delete(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteChildCommand(request.Id), ct);
        return TypedResults.NoContent();
    }
}
