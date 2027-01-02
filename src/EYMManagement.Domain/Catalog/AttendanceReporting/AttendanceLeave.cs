namespace EYMManagement.Domain.Catalog;

public sealed record AttendanceLeave(Guid ScheduleId, DateOnly LessonDate, Guid CatechistId,
    long Version, bool Active, string Reason);

public sealed record AttendanceLeaveChange(Guid ScheduleId, DateOnly LessonDate, Guid CatechistId,
    long Version, Guid ActorId, DateTimeOffset ChangedAt, string Action, string Reason);
