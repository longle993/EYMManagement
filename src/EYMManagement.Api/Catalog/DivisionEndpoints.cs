using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class DivisionEndpoints(ISender sender)
{
    private const string Collection = "/divisions";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("Divisions");
        group.MapGet("", (DivisionEndpoints handler, CancellationToken ct) => handler.List(ct))
            .CatalogProblems(503);
        group.MapGet("/{id:guid}", ([AsParameters] CatalogIdRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("", ([AsParameters] DivisionCreateRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 409, 415, 503);
        group.MapPut("/{id:guid}", ([AsParameters] DivisionUpdateRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{id:guid}", ([AsParameters] CatalogIdRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<IReadOnlyList<DivisionDto>>> List(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListDivisionsQuery(), ct));

    public async Task<Ok<DivisionDto>> Handler(CatalogIdRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetDivisionQuery(request.Id), ct));

    public async Task<Created<DivisionDto>> Handler(DivisionCreateRequest request, CancellationToken ct)
    {
        var result = await sender.Send(new CreateDivisionCommand(request.Body.Name), ct);
        return TypedResults.Created($"/api/catalog{Collection}/{result.Id:D}", result);
    }

    public async Task<Ok<DivisionDto>> Handler(DivisionUpdateRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new UpdateDivisionCommand(request.Id, request.Body.Name), ct));

    public async Task<NoContent> Delete(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteDivisionCommand(request.Id), ct);
        return TypedResults.NoContent();
    }
}
