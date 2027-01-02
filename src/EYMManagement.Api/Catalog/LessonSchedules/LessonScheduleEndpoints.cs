using System.Globalization;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class LessonScheduleEndpoints(ISender sender, AttendanceRoster roster)
{
    private const string Collection = "/lesson-schedules";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("LessonSchedules");
        group.MapGet("",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.View)]
            ([AsParameters] LessonScheduleListRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.List(request, ct))
            .CatalogProblems(400, 503);
        group.MapGet("/registration-context",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Create)]
            (LessonScheduleEndpoints handler, CancellationToken ct) => handler.RegistrationContext(ct))
            .CatalogProblems(404, 503);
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
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapPut("/{id:guid}",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Update)]
            ([AsParameters] LessonScheduleUpdateRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.Update(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapPut("/{id:guid}/roster",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Update)]
            ([AsParameters] LessonRosterUpdateRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.UpdateRoster(request, ct))
            .RequireAuthorization(AccessAuthorization.AdministratorPolicy)
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapPut("/{id:guid}/lessons/{lessonDate}",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Update)]
            ([AsParameters] LessonOccurrenceUpdateRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.UpdateOccurrence(request, ct))
            .WithBearerContract()
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapPost("/{id:guid}/cancel",
            [Permission(CatalogFunctions.LessonSchedule, CatalogActions.Cancel)]
            ([AsParameters] CatalogIdRequest request, LessonScheduleEndpoints handler, CancellationToken ct) =>
                handler.Cancel(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<PageFiltered<LessonScheduleSummary>>> List(LessonScheduleListRequest request, CancellationToken ct)
    {
        var status = ParseStatus(request.Status);
        var sort = ParseSort(request.Sort);
        return TypedResults.Ok(await sender.Send(
            new ListLessonSchedulesQuery(request.Page, request.PageSize, request.Q, status, sort), ct));
    }

    private static LessonScheduleStatus? ParseStatus(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        return value.Trim() switch
        {
            "active" => LessonScheduleStatus.Active,
            "cancelled" => LessonScheduleStatus.Cancelled,
            _ => throw CatalogException.Validation("status", "The status filter must be active or cancelled.")
        };
    }

    private static LessonScheduleSort? ParseSort(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        return value.Trim() switch
        {
            "name-asc" => LessonScheduleSort.NameAsc,
            "name-desc" => LessonScheduleSort.NameDesc,
            "start-date-asc" => LessonScheduleSort.StartDateAsc,
            "start-date-desc" => LessonScheduleSort.StartDateDesc,
            "status-asc" => LessonScheduleSort.StatusAsc,
            "status-desc" => LessonScheduleSort.StatusDesc,
            _ => throw CatalogException.Validation("sort", "The sort option is not supported.")
        };
    }

    public async Task<Ok<LessonScheduleDetail>> Get(CatalogIdRequest request, CancellationToken ct) =>
        TypedResults.Ok(await roster.ScopeDetailAsync(await sender.Send(new GetLessonScheduleQuery(request.Id), ct), ct));

    public async Task<Ok<LessonScheduleRegistrationContext>> RegistrationContext(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetLessonScheduleRegistrationContextQuery(), ct));

    public async Task<Created<LessonScheduleDetail>> Create(LessonScheduleCreateRequest request, CancellationToken ct)
    {
        var detail = await sender.Send(new CreateLessonScheduleCommand(request.Body.ToInput()), ct);
        return TypedResults.Created($"/api/catalog{Collection}/{detail.Id:D}", detail);
    }

    public async Task<Ok<LessonScheduleDetail>> Update(LessonScheduleUpdateRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new UpdateLessonScheduleCommand(request.Id, request.Body.ToInput()), ct));

    public async Task<Ok<LessonScheduleDetail>> UpdateRoster(LessonRosterUpdateRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new UpdateLessonRosterCommand(request.Id, request.Body), ct));

    public async Task<Ok<LessonScheduleDetail>> UpdateOccurrence(LessonOccurrenceUpdateRequest request, CancellationToken ct)
    {
        if (!DateOnly.TryParseExact(request.LessonDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            throw CatalogException.Validation("lessonDate", "Lesson date must use yyyy-MM-dd.");

        return TypedResults.Ok(await sender.Send(
            new UpdateLessonOccurrenceCommand(request.Id, date, request.Body.StartTime, request.Body.EndTime), ct));
    }

    public async Task<NoContent> Cancel(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new CancelLessonScheduleCommand(request.Id), ct);
        return TypedResults.NoContent();
    }
}
