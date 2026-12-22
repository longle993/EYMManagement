namespace EYMManagement.Domain.Catalog;

public readonly record struct LessonWindow(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime)
{
    public DateTime StartsAt() => Date.ToDateTime(StartTime);
}

public sealed record LessonRecurrence
{
    private static readonly string[] WeekdayNames =
        ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

    public LessonRecurrence(DateOnly startDate, DateOnly endDate, int weekdayMask, TimeOnly startTime, TimeOnly endTime)
    {
        if (endDate < startDate)
            throw new ArgumentOutOfRangeException(nameof(endDate));
        if (weekdayMask is < 1 or > 127)
            throw new ArgumentOutOfRangeException(nameof(weekdayMask));
        if (endTime <= startTime)
            throw new ArgumentOutOfRangeException(nameof(endTime));

        StartDate = startDate;
        EndDate = endDate;
        WeekdayMask = weekdayMask;
        StartTime = startTime;
        EndTime = endTime;
    }

    public DateOnly StartDate { get; }
    public DateOnly EndDate { get; }
    public int WeekdayMask { get; }
    public TimeOnly StartTime { get; }
    public TimeOnly EndTime { get; }

    public static int GetWeekdayMask(IReadOnlyList<string?>? weekdays)
    {
        if (weekdays is null)
            return 0;

        var mask = 0;
        foreach (var weekday in weekdays)
        {
            var index = Array.IndexOf(WeekdayNames, weekday);
            if (index < 0)
                return 0;

            mask |= 1 << index;
        }

        return mask;
    }

    public static IReadOnlyList<string> GetWeekdays(int weekdayMask) =>
        WeekdayNames.Where((_, index) => (weekdayMask & (1 << index)) != 0).ToArray();

    public LessonWindow? First()
    {
        foreach (var lesson in Lessons())
            return lesson;

        return null;
    }

    public IEnumerable<LessonWindow> Lessons()
    {
        // Day number zero is Monday. Integer iteration can pass the last SQL date without constructing it.
        for (var day = StartDate.DayNumber; day <= EndDate.DayNumber; day++)
        {
            if ((WeekdayMask & (1 << (day % 7))) != 0)
                yield return new LessonWindow(DateOnly.FromDayNumber(day), StartTime, EndTime);
        }
    }
}
