namespace EYMManagement.Domain.Catalog;

public enum LessonScheduleStatus
{
    Active = 0,
    Cancelled = 1
}

public sealed class LessonSchedule : IAuditedRecord
{
    private LessonSchedule() { }

    public LessonSchedule(string name, string? note, LessonRecurrence recurrence, long earlyMinutes, long lateMinutes)
    {
        Id = Guid.NewGuid();
        Update(name, note, recurrence, earlyMinutes, lateMinutes);
    }

    public Guid Id { get; private set; }
    public string Name { get; private set; } = null!;
    public string? Note { get; private set; }
    public DateOnly StartDate { get; private set; }
    public DateOnly EndDate { get; private set; }
    public int WeekdayMask { get; private set; }
    public TimeOnly StartTime { get; private set; }
    public TimeOnly EndTime { get; private set; }
    public long EarlyAttendanceMinutes { get; private set; }
    public long LateAttendanceMinutes { get; private set; }
    public LessonScheduleStatus Status { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }
    public string CreatedBy { get; private set; } = null!;
    public string UpdatedBy { get; private set; } = null!;

    public LessonRecurrence GetRecurrence() => new(StartDate, EndDate, WeekdayMask, StartTime, EndTime);

    public void Update(string name, string? note, LessonRecurrence recurrence, long earlyMinutes, long lateMinutes)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(earlyMinutes);
        ArgumentOutOfRangeException.ThrowIfNegative(lateMinutes);
        Name = CatalogText.TrimRequired(name, nameof(name));
        Note = note;
        StartDate = recurrence.StartDate;
        EndDate = recurrence.EndDate;
        WeekdayMask = recurrence.WeekdayMask;
        StartTime = recurrence.StartTime;
        EndTime = recurrence.EndTime;
        EarlyAttendanceMinutes = earlyMinutes;
        LateAttendanceMinutes = lateMinutes;
    }

    public void Cancel() => Status = LessonScheduleStatus.Cancelled;
}
