using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class CatechistAttendanceEndpoints(ISender sender)
{
    private const string Collection = "/catechist-attendance";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("CatechistAttendance");
        group.MapPost("",
            [Permission(CatalogFunctions.CatechistAttendance, CatalogActions.Create)]
            ([AsParameters] CatechistAttendanceCreateRequest request, CatechistAttendanceEndpoints handler,
                CancellationToken ct) => handler.Create(request, ct))
            .WithLocationHeader()
            .CatalogProblems(400, 409, 415, 503);
        group.MapGet("/{month}",
            [Permission(CatalogFunctions.CatechistAttendance, CatalogActions.View)]
            ([AsParameters] CatechistAttendanceListRequest request, CatechistAttendanceEndpoints handler,
                CancellationToken ct) => handler.List(request, ct))
            .CatalogProblems(400, 503);
        group.MapGet("/{month}/{id:guid}",
            [Permission(CatalogFunctions.CatechistAttendance, CatalogActions.View)]
            ([AsParameters] CatechistAttendanceRecordRequest request, CatechistAttendanceEndpoints handler,
                CancellationToken ct) => handler.Get(request, ct))
            .CatalogProblems(400, 404, 503);
        group.MapPut("/{month}/{id:guid}",
            [Permission(CatalogFunctions.CatechistAttendance, CatalogActions.Update)]
            ([AsParameters] CatechistAttendanceUpdateRequest request, CatechistAttendanceEndpoints handler,
                CancellationToken ct) => handler.Update(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{month}/{id:guid}",
            [Permission(CatalogFunctions.CatechistAttendance, CatalogActions.Delete)]
            ([AsParameters] CatechistAttendanceRecordRequest request, CatechistAttendanceEndpoints handler,
                CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(400, 404, 503);
    }

    public async Task<Created<CatechistAttendanceDto>> Create(CatechistAttendanceCreateRequest request, CancellationToken ct)
    {
        var body = request.Body;
        var result = await sender.Send(new CreateCatechistAttendanceCommand(body.CatechistId, body.ScheduleId,
            body.LessonDate, body.CheckedInAt), ct);
        return TypedResults.Created($"/api/catalog{Collection}/{result.Month}/{result.Id:D}", result);
    }

    public async Task<Ok<PageFiltered<CatechistAttendanceDto>>> List(CatechistAttendanceListRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListCatechistAttendanceQuery(request.Month, request.CatechistId,
            request.ScheduleId, request.LessonDate, request.Page, request.PageSize), ct));

    public async Task<Ok<CatechistAttendanceDto>> Get(CatechistAttendanceRecordRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetCatechistAttendanceQuery(request.Month, request.Id), ct));

    public async Task<Ok<CatechistAttendanceDto>> Update(CatechistAttendanceUpdateRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new UpdateCatechistAttendanceCommand(request.Month, request.Id,
            request.Body.CheckedInAt), ct));

    public async Task<NoContent> Delete(CatechistAttendanceRecordRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteCatechistAttendanceCommand(request.Month, request.Id), ct);
        return TypedResults.NoContent();
    }
}
