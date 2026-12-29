using System.Globalization;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

public sealed record QrAttendanceScanRequest(string Token);

internal sealed class QrAttendanceLessonRouteRequest
{
    [FromRoute(Name = "scheduleId")]
    public Guid ScheduleId { get; init; }

    [FromRoute(Name = "lessonDate")]
    public string LessonDate { get; init; } = "";
}

internal sealed class QrAttendanceScanRouteRequest
{
    [FromRoute(Name = "scheduleId")]
    public Guid ScheduleId { get; init; }

    [FromRoute(Name = "lessonDate")]
    public string LessonDate { get; init; } = "";

    [FromBody]
    public QrAttendanceScanRequest Body { get; init; } = null!;
}

internal sealed class QrAttendanceEndpoints(ISender sender)
{
    private const string Prefix = "/qr-attendance";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Prefix).WithTags("QrAttendance");

        group.MapGet("/lessons",
                [Permission(CatalogFunctions.QrAttendance, CatalogActions.Scan)]
                (QrAttendanceEndpoints handler, CancellationToken ct) => handler.ListLessons(ct))
            .CatalogProblems(503);

        group.MapGet("/lessons/{scheduleId:guid}/{lessonDate}/summary",
                [Permission(CatalogFunctions.QrAttendance, CatalogActions.Scan)]
                ([AsParameters] QrAttendanceLessonRouteRequest request, QrAttendanceEndpoints handler, CancellationToken ct) =>
                    handler.Summary(request, ct))
            .CatalogProblems(400, 409, 503);

        group.MapPost("/lessons/{scheduleId:guid}/{lessonDate}/scan",
                [Permission(CatalogFunctions.QrAttendance, CatalogActions.Scan)]
                ([AsParameters] QrAttendanceScanRouteRequest request, QrAttendanceEndpoints handler, CancellationToken ct) =>
                    handler.Scan(request, ct))
            .CatalogProblems(400, 404, 409, 413, 415, 503);
    }

    public async Task<Ok<QrAttendanceLessonsResponse>> ListLessons(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListQrAttendanceLessonsQuery(), ct));

    public async Task<Ok<QrAttendanceSummary>> Summary(QrAttendanceLessonRouteRequest request, CancellationToken ct)
    {
        var lessonDate = ParseLessonDate(request.LessonDate);
        return TypedResults.Ok(await sender.Send(new GetQrAttendanceSummaryQuery(request.ScheduleId, lessonDate), ct));
    }

    public async Task<Ok<QrAttendanceReceipt>> Scan(QrAttendanceScanRouteRequest request, CancellationToken ct)
    {
        var lessonDate = ParseLessonDate(request.LessonDate);
        if (!QrToken.TryParse(request.Body.Token, out var token) || token is null)
            throw new CatalogException("qr_code_unusable");

        return TypedResults.Ok(await sender.Send(
            new ScanQrAttendanceCommand(request.ScheduleId, lessonDate, token), ct));
    }

    private static DateOnly ParseLessonDate(string value)
    {
        if (!DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
            throw CatalogException.Validation("lessonDate", "Lesson date must use yyyy-MM-dd.");
        return parsed;
    }
}
