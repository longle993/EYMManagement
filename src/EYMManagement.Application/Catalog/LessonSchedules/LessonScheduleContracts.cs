using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public record LessonScheduleSummary(
    Guid Id,
    string Name,
    string? Note,
    DateOnly StartDate,
    DateOnly EndDate,
    IReadOnlyList<string> Weekdays,
    TimeOnly StartTime,
    TimeOnly EndTime,
    long EarlyAttendanceMinutes,
    long LateAttendanceMinutes,
    string Status)
{
    public static string StatusName(LessonScheduleStatus status) => status switch
    {
        LessonScheduleStatus.Active => "active",
        LessonScheduleStatus.Cancelled => "cancelled",
        _ => throw new ArgumentOutOfRangeException(nameof(status))
    };
}

public sealed record LessonScheduleDetail : LessonScheduleSummary
{
    public LessonScheduleDetail(LessonScheduleSummary summary, IReadOnlyList<LessonWindow> lessons) : base(summary)
    {
        Lessons = lessons;
    }

    public IReadOnlyList<LessonWindow> Lessons { get; }
}

public sealed record ScheduleAndFirstLesson(LessonSchedule Schedule, LessonWindow FirstLesson);

public interface ILessonScheduleStore
{
    Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct);
    Task<PageFiltered<LessonScheduleSummary>> ListAsync(CatalogPage page, CancellationToken ct);
    Task<ILessonScheduleWrite> BeginWriteAsync(CancellationToken ct);
}

public interface ILessonScheduleWrite : IAsyncDisposable
{
    Task<ScheduleAndFirstLesson?> LoadAsync(Guid id, CancellationToken ct);
    Task<bool> HasAttendanceAsync(Guid scheduleId, CancellationToken ct);
    Task<LessonWindow?> FindOverlapAsync(LessonRecurrence proposed, Guid? excludedId, CancellationToken ct);
    Task SaveAsync(LessonSchedule schedule, IEnumerable<LessonWindow>? replacement, CancellationToken ct);
    Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct);
    Task CommitAsync(CancellationToken ct);
}
