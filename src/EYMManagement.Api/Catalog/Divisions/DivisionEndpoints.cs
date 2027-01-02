using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class DivisionEndpoints(ISender sender)
{
    private const string Collection = "/divisions";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("Divisions");
        group.MapGet("",
            [Permission(CatalogFunctions.Division, CatalogActions.View)]
            ([FromQuery] Guid? academicYearId, DivisionEndpoints handler, CancellationToken ct) =>
                handler.List(academicYearId, ct))
            .CatalogProblems(400, 404, 503);
        group.MapGet("/paged",
            [Permission(CatalogFunctions.Division, CatalogActions.View)]
            ([AsParameters] CatalogPageRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Page(request, ct))
            .CatalogProblems(400, 503);
        group.MapGet("/{id:guid}",
            [Permission(CatalogFunctions.Division, CatalogActions.View)]
            ([AsParameters] CatalogIdRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("",
            [Permission(CatalogFunctions.Division, CatalogActions.Create)]
            ([AsParameters] DivisionCreateRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 409, 415, 503);
        group.MapPut("/{id:guid}",
            [Permission(CatalogFunctions.Division, CatalogActions.Update)]
            ([AsParameters] DivisionUpdateRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{id:guid}",
            [Permission(CatalogFunctions.Division, CatalogActions.Delete)]
            ([AsParameters] CatalogIdRequest request, DivisionEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<IReadOnlyList<DivisionDto>>> List(Guid? academicYearId, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListDivisionsQuery(academicYearId), ct));

    public async Task<Ok<PageFiltered<DivisionDto>>> Page(CatalogPageRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new PageDivisionsQuery(request.Page, request.PageSize), ct));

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
