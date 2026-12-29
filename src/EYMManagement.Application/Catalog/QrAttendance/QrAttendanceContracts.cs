namespace EYMManagement.Application.Catalog;

public readonly record struct QrLessonKey(Guid ScheduleId, DateOnly LessonDate);

public sealed record QrLesson(
    Guid ScheduleId,
    DateOnly LessonDate,
    string Name,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    DateTimeOffset CheckInOpensAt,
    DateTimeOffset CheckInClosesAt,
    string WindowStatus);

public sealed record QrAttendanceLessonsResponse(DateTimeOffset ServerNow, IReadOnlyList<QrLesson> Items);

public sealed record QrAttendanceRecentItem(string DisplayName, DateTimeOffset CheckedInAt);

public sealed record QrAttendanceSummary(int Total, IReadOnlyList<QrAttendanceRecentItem> Recent);

public sealed record QrAttendanceReceipt(string DisplayName, DateTimeOffset CheckedInAt);

public interface IQrAttendanceReader
{
    Task<QrAttendanceLessonsResponse> ListLessonsAsync(CancellationToken ct);
    Task<QrAttendanceSummary> ReadSummaryAsync(QrLessonKey lesson, CancellationToken ct);
}

public interface IQrAttendanceStore
{
    Task<QrAttendanceReceipt> ScanAsync(QrLessonKey lesson, QrToken token, CancellationToken ct);
}
