using System.Globalization;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public enum LessonScheduleSort
{
    NameAsc,
    NameDesc,
    StartDateAsc,
    StartDateDesc,
    StatusAsc,
    StatusDesc
}

public sealed record LessonSchedulePageFilter(
    string? Search = null,
    LessonScheduleStatus? Status = null,
    LessonScheduleSort? Sort = null,
    bool CanCancel = false);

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
    string Status,
    int SessionCount,
    LessonWindow? FirstLesson)
{
    public DateTimeOffset? CancellationDeadline { get; init; }

    public string EarlyAttendanceMinutesText => EarlyAttendanceMinutes.ToString(CultureInfo.InvariantCulture);
    public string LateAttendanceMinutesText => LateAttendanceMinutes.ToString(CultureInfo.InvariantCulture);

    public static string StatusName(LessonScheduleStatus status) => status switch
    {
        LessonScheduleStatus.Active => "active",
        LessonScheduleStatus.Cancelled => "cancelled",
        _ => throw new ArgumentOutOfRangeException(nameof(status))
    };
}

public sealed record LessonScheduleDetail : LessonScheduleSummary
{
    public LessonScheduleDetail(LessonScheduleSummary summary, IReadOnlyList<LessonWindow> lessons,
        LessonRosterSelection? roster = null) : base(summary)
    {
        Lessons = lessons;
        Roster = roster;
    }

    public IReadOnlyList<LessonWindow> Lessons { get; }
    public LessonRosterSelection? Roster { get; }
}

public sealed record ScheduleAndFirstLesson(LessonSchedule Schedule, LessonWindow? FirstLesson);

public interface ILessonScheduleStore
{
    Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct);
    Task<PageFiltered<LessonScheduleSummary>> ListAsync(
        CatalogPage page, LessonSchedulePageFilter filter, CancellationToken ct);
    Task<ILessonScheduleWrite> BeginUnrosteredCreateAsync(CancellationToken ct);
    Task<ILessonScheduleWrite> BeginWriteAsync(CancellationToken ct);
}

public interface ILessonScheduleWrite : IAsyncDisposable
{
    Task<ScheduleAndFirstLesson?> LoadAsync(Guid id, CancellationToken ct);
    Task<LessonWindow?> LoadLastLessonAsync(Guid scheduleId, CancellationToken ct);
    Task<LessonScheduleLesson?> LoadOccurrenceAsync(Guid scheduleId, DateOnly date, CancellationToken ct);
    Task<bool> HasAttendanceAsync(Guid scheduleId, DateOnly? date, CancellationToken ct);
    Task<LessonWindow?> FindOverlapAsync(LessonRecurrence proposed, Guid? excludedId, CancellationToken ct);
    Task<LessonWindow?> FindOccurrenceOverlapAsync(Guid scheduleId, LessonWindow proposed, CancellationToken ct);
    Task SaveAsync(LessonSchedule schedule, IEnumerable<LessonWindow>? replacement, CancellationToken ct);
    Task SaveOccurrenceAsync(CancellationToken ct);
    Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct);
    Task CommitAsync(CancellationToken ct);
}
