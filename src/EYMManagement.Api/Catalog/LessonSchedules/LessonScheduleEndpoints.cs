using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class LessonScheduleEndpoints(ISender sender)
{
    private const string Collection = "/lesson-schedules";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("LessonSchedules");
        group.MapGet("",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.View)]
            ([AsParameters] CatalogPageRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.List(request, ct))
            .CatalogProblems(400, 503);
        group.MapGet("/{id:guid}",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.View)]
            ([AsParameters] CatalogIdRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.Get(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Create)]
            ([AsParameters] LessonScheduleCreateRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.Create(request, ct))
            .WithLocationHeader()
            .CatalogProblems(400, 409, 415, 503);
        group.MapPut("/{id:guid}",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Update)]
            ([AsParameters] LessonScheduleUpdateRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.Update(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapPost("/{id:guid}/cancel",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Cancel)]
            ([AsParameters] CatalogIdRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.Cancel(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<PageFiltered<LessonScheduleSummary>>> List(CatalogPageRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListLessonSchedulesQuery(request.Page, request.PageSize), ct));

    public async Task<Ok<LessonScheduleDetail>> Get(CatalogIdRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetLessonScheduleQuery(request.Id), ct));

    public async Task<Created<LessonScheduleDetail>> Create(LessonScheduleCreateRequest request, CancellationToken ct)
    {
        var detail = await sender.Send(new CreateLessonScheduleCommand(request.Body.ToInput()), ct);
        return TypedResults.Created($"/api/catalog{Collection}/{detail.Id:D}", detail);
    }

    public async Task<Ok<LessonScheduleDetail>> Update(LessonScheduleUpdateRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new UpdateLessonScheduleCommand(request.Id, request.Body.ToInput()), ct));

    public async Task<NoContent> Cancel(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new CancelLessonScheduleCommand(request.Id), ct);
        return TypedResults.NoContent();
    }
}
