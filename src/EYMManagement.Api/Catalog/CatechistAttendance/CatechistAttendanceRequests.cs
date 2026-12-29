using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class CatechistAttendanceCreateBody
{
    public required Guid CatechistId { get; init; }
    public required Guid ScheduleId { get; init; }
    public required DateOnly LessonDate { get; init; }
    public required string? CheckedInAt { get; init; }
}

internal sealed class CatechistAttendanceUpdateBody
{
    public required string? CheckedInAt { get; init; }
}

internal sealed class CatechistAttendanceCreateRequest
{
    [FromBody] public required CatechistAttendanceCreateBody Body { get; init; }
}

internal sealed class CatechistAttendanceUpdateRequest
{
    [FromRoute(Name = "month")] public required string Month { get; init; }
    [FromRoute(Name = "id")] public Guid Id { get; init; }
    [FromBody] public required CatechistAttendanceUpdateBody Body { get; init; }
}

internal sealed class CatechistAttendanceRecordRequest
{
    [FromRoute(Name = "month")] public required string Month { get; init; }
    [FromRoute(Name = "id")] public Guid Id { get; init; }
}

internal sealed class CatechistAttendanceListRequest
{
    [FromRoute(Name = "month")] public required string Month { get; init; }
    [FromQuery(Name = "catechistId")] public Guid? CatechistId { get; init; }
    [FromQuery(Name = "scheduleId")] public Guid? ScheduleId { get; init; }
    [FromQuery(Name = "lessonDate")] public DateOnly? LessonDate { get; init; }
    [FromQuery(Name = "page")] public int? Page { get; init; }
    [FromQuery(Name = "pageSize")] public int? PageSize { get; init; }
}
