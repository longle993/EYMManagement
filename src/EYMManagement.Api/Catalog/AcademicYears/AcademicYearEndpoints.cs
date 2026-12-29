using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class AcademicYearEndpoints(ISender sender)
{
    private const string Collection = "/academic-years";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("AcademicYears");
        group.MapGet("",
            [Permission(CatalogFunctions.AcademicYear, CatalogActions.View)]
            (AcademicYearEndpoints handler, CancellationToken ct) => handler.List(ct))
            .CatalogProblems(404, 503)
            .WithYearReadScopeHeader();
        group.MapGet("/paged",
            [Permission(CatalogFunctions.AcademicYear, CatalogActions.View)]
            ([AsParameters] CatalogPageRequest request, AcademicYearEndpoints handler, CancellationToken ct) => handler.Page(request, ct))
            .CatalogProblems(400, 404, 503)
            .WithYearReadScopeHeader();
        group.MapGet("/current",
            [Permission(CatalogFunctions.AcademicYear, CatalogActions.View)]
            (AcademicYearEndpoints handler, CancellationToken ct) => handler.Current(ct))
            .CatalogProblems(404, 503);
        group.MapGet("/{id:guid}",
            [Permission(CatalogFunctions.AcademicYear, CatalogActions.View)]
            ([AsParameters] CatalogIdRequest request, AcademicYearEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("",
            [Permission(CatalogFunctions.AcademicYear, CatalogActions.Create)]
            ([AsParameters] AcademicYearCreateRequest request, AcademicYearEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 409, 415, 503);
        group.MapPut("/{id:guid}",
            [Permission(CatalogFunctions.AcademicYear, CatalogActions.Update)]
            ([AsParameters] AcademicYearUpdateRequest request, AcademicYearEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{id:guid}",
            [Permission(CatalogFunctions.AcademicYear, CatalogActions.Delete)]
            ([AsParameters] CatalogIdRequest request, AcademicYearEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<IReadOnlyList<AcademicYearDto>>> List(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListAcademicYearsQuery(), ct));

    public async Task<Ok<PageFiltered<AcademicYearDto>>> Page(CatalogPageRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new PageAcademicYearsQuery(request.Page, request.PageSize), ct));

    public async Task<Ok<AcademicYearDto>> Current(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetCurrentAcademicYearQuery(), ct));

    public async Task<Ok<AcademicYearDto>> Handler(CatalogIdRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetAcademicYearQuery(request.Id), ct));

    public async Task<Created<AcademicYearDto>> Handler(AcademicYearCreateRequest request, CancellationToken ct)
    {
        var result = await sender.Send(
            new CreateAcademicYearCommand(
                request.Body.Name,
                request.Body.StartDate,
                request.Body.EndDate,
                request.Body.IsCurrent == true),
            ct);
        return TypedResults.Created($"/api/catalog{Collection}/{result.Id:D}", result);
    }

    public async Task<Ok<AcademicYearDto>> Handler(AcademicYearUpdateRequest request, CancellationToken ct)
    {
        var mode = request.Body.IsCurrent switch
        {
            true => CurrentAcademicYearUpdateMode.Select,
            false => CurrentAcademicYearUpdateMode.RequireNonCurrent,
            null => CurrentAcademicYearUpdateMode.Keep
        };
        return TypedResults.Ok(await sender.Send(
            new UpdateAcademicYearCommand(
                request.Id,
                request.Body.Name,
                request.Body.StartDate,
                request.Body.EndDate,
                mode),
            ct));
    }

    public async Task<NoContent> Delete(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteAcademicYearCommand(request.Id), ct);
        return TypedResults.NoContent();
    }
}
