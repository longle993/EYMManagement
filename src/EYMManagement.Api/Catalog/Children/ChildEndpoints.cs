using EYMManagement.Api.Security;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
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
        group.MapGet("",
            [Permission(CatalogFunctions.Child, CatalogActions.View)]
            (ChildEndpoints handler, CancellationToken ct) => handler.List(ct))
            .CatalogProblems(503);
        group.MapGet("/paged",
            [Permission(CatalogFunctions.Child, CatalogActions.View)]
            ([AsParameters] CatalogPageRequest request, [AsParameters] PersonPageFilterRequest filter, ChildEndpoints handler, CancellationToken ct) =>
                handler.Page(request, filter, ct))
            .CatalogProblems(400, 503)
            .WithDateQueries("bornFrom", "bornTo");
        group.MapGet("/{id:guid}",
            [Permission(CatalogFunctions.Child, CatalogActions.View)]
            ([AsParameters] CatalogIdRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("",
            [Permission(CatalogFunctions.Child, CatalogActions.Create)]
            ([AsParameters] ChildCreateRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 415, 503)
            .WithLocationHeader();
        group.MapPut("/{id:guid}",
            [Permission(CatalogFunctions.Child, CatalogActions.Update)]
            ([AsParameters] ChildUpdateRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 415, 503);
        group.MapPost("/bulk-delete",
            [Permission(CatalogFunctions.Child, CatalogActions.Delete)]
            ([AsParameters] CatalogBulkDeleteRequest request, ChildEndpoints handler, CancellationToken ct) =>
                handler.BulkDelete(request, ct))
            .CatalogProblems(400, 404, 415, 503)
            .WithBulkDeleteOutcomeHeader();
        group.MapDelete("/{id:guid}",
            [Permission(CatalogFunctions.Child, CatalogActions.Delete)]
            ([AsParameters] CatalogIdRequest request, ChildEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 503);
    }

    public async Task<Ok<IReadOnlyList<ChildDto>>> List(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListChildrenQuery(), ct));

    public async Task<Ok<PageFiltered<ChildDto>>> Page(
        CatalogPageRequest request, PersonPageFilterRequest filter, CancellationToken ct)
    {
        var bornFrom = CatalogQueryParser.ParseOptionalIsoDate(filter.BornFrom, "bornFrom");
        var bornTo = CatalogQueryParser.ParseOptionalIsoDate(filter.BornTo, "bornTo");
        var sort = ParseSort(filter.Sort);
        return TypedResults.Ok(await sender.Send(
            new PageChildrenQuery(request.Page, request.PageSize, filter.Q, bornFrom, bornTo, sort), ct));
    }

    private static ChildSort? ParseSort(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        return value.Trim() switch
        {
            "name-asc" => ChildSort.NameAsc,
            "name-desc" => ChildSort.NameDesc,
            "birth-date-asc" => ChildSort.BirthDateAsc,
            "birth-date-desc" => ChildSort.BirthDateDesc,
            _ => throw CatalogException.Validation("sort", "The sort option is not supported.")
        };
    }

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

    public async Task<NoContent> BulkDelete(CatalogBulkDeleteRequest request, CancellationToken ct)
    {
        await sender.Send(new BulkDeleteChildrenCommand(request.Body.Ids), ct);
        return TypedResults.NoContent();
    }

    public async Task<NoContent> Delete(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteChildCommand(request.Id), ct);
        return TypedResults.NoContent();
    }
}
