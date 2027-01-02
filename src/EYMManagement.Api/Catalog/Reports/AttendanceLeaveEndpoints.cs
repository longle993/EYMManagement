using System.Globalization;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class AttendanceLeaveEndpoints(ISender sender)
{
    internal sealed class ApplicationLeavePermission;

    internal const string Resource = "/catechist-attendance/lessons/{scheduleId:guid}/{lessonDate}/leave/{catechistId:guid}";

    public static void Map(RouteGroupBuilder catalog, RouteGroupBuilder authenticatedCatalog)
    {
        var group = catalog.MapGroup(Resource).WithTags("AttendanceLeave");
        var authenticated = authenticatedCatalog.MapGroup(Resource).WithTags("AttendanceLeave")
            .WithMetadata(new ApplicationLeavePermission());
        authenticated.MapGet("", ([AsParameters] LeaveRoute route, AttendanceLeaveEndpoints handler,
                CancellationToken ct) => handler.State(route, ct))
            .WithName("getAttendanceLeaveState").WithBearerContract().CatalogProblems(400, 404, 503);
        authenticated.MapPut("", ([AsParameters] LeaveRoute route, AttendanceLeaveBody body,
                AttendanceLeaveEndpoints handler, HttpContext context, CancellationToken ct) =>
                handler.Save(route, body, context, ct))
            .WithName("saveAttendanceLeave").WithBearerContract().CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("",
            [Permission(CatalogFunctions.CatechistAttendanceLeave, CatalogActions.Delete)]
            ([AsParameters] LeaveRoute route, [FromBody] AttendanceLeaveBody body,
            AttendanceLeaveEndpoints handler, HttpContext context, CancellationToken ct) => handler.Revoke(route, body, context, ct))
            .WithName("revokeAttendanceLeave").WithBearerContract().CatalogProblems(400, 404, 409, 415, 503);
        group.MapGet("/reason",
            [Permission(CatalogFunctions.CatechistAttendanceLeave, CatalogActions.View)]
            ([AsParameters] LeaveRoute route, AttendanceLeaveEndpoints handler, HttpContext context,
            CancellationToken ct) => handler.Reason(route, context, ct))
            .WithName("getAttendanceLeaveReason").WithBearerContract().CatalogProblems(400, 404, 503);
        group.MapGet("/history",
            [Permission(CatalogFunctions.CatechistAttendanceLeave, CatalogActions.View)]
            ([AsParameters] LeaveRoute route, AttendanceLeaveEndpoints handler, HttpContext context,
            CancellationToken ct) => handler.History(route, context, ct))
            .WithName("getAttendanceLeaveHistory").WithBearerContract().CatalogProblems(400, 404, 503);
    }

    public async Task<Results<Created<AttendanceLeaveDto>, Ok<AttendanceLeaveDto>>> Save(
        LeaveRoute route, AttendanceLeaveBody body, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        var result = await sender.Send(new ChangeAttendanceLeave(route.ToKey(), body, false), ct);
        if (body.ExpectedVersion == 0)
            return TypedResults.Created(context.Request.Path.Value, result);
        return TypedResults.Ok(result);
    }

    public async Task<Ok<AttendanceLeaveState>> State(LeaveRoute route, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ReadAttendanceLeaveState(route.ToKey()), ct));

    public async Task<NoContent> Revoke(LeaveRoute route, AttendanceLeaveBody body, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        await sender.Send(new ChangeAttendanceLeave(route.ToKey(), body, true), ct);
        return TypedResults.NoContent();
    }

    public async Task<Ok<AttendanceLeaveReason>> Reason(LeaveRoute route, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        return TypedResults.Ok(await sender.Send(new ReadAttendanceLeaveReason(route.ToKey()), ct));
    }

    public async Task<Ok<IReadOnlyList<AttendanceLeaveAudit>>> History(LeaveRoute route, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        return TypedResults.Ok(await sender.Send(new ReadAttendanceLeaveHistory(route.ToKey()), ct));
    }

    internal sealed class LeaveRoute
    {
        [FromRoute(Name = "scheduleId")] public Guid ScheduleId { get; init; }
        [FromRoute(Name = "lessonDate")] public required string LessonDate { get; init; }
        [FromRoute(Name = "catechistId")] public Guid CatechistId { get; init; }

        public AttendanceLeaveKey ToKey()
        {
            if (!DateOnly.TryParseExact(LessonDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
                throw CatalogException.Validation("lessonDate", "Lesson date must use yyyy-MM-dd.");
            return new(ScheduleId, date, CatechistId);
        }
    }
}
