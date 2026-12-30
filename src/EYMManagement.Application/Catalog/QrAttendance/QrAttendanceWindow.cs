namespace EYMManagement.Application.Catalog;

public enum QrWindowEvaluation
{
    Unavailable,
    Upcoming,
    Open,
    Closed
}

public readonly record struct QrWindowBounds(
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    DateTimeOffset CheckInOpensAt,
    DateTimeOffset CheckInClosesAt);

public static class QrAttendanceWindow
{
    public static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    public const int HorizonDays = 7;

    public static DateTime NowVietnam(TimeProvider clock) => CatalogVietnamTime.Now(clock);

    public static DateTime FromUtcToVietnam(DateTimeOffset instant) => CatalogVietnamTime.FromUtc(instant);

    public static DateTimeOffset ToVietnamOffset(DateTime vietnamLocal) =>
        new(DateTime.SpecifyKind(vietnamLocal, DateTimeKind.Unspecified), VietnamOffset);

    public static DateOnly HorizonEnd(DateOnly today) =>
        DateOnly.FromDayNumber(Math.Min(today.DayNumber + HorizonDays, DateOnly.MaxValue.DayNumber));

    public static QrWindowBounds ComputeBounds(
        DateOnly lessonDate, TimeOnly startTime, TimeOnly endTime, long earlyMinutes, long lateMinutes)
    {
        var startsAt = ToVietnamOffset(lessonDate.ToDateTime(startTime));
        var endsAt = ToVietnamOffset(lessonDate.ToDateTime(endTime));

        var startMinute = (startTime.Hour * 60) + startTime.Minute;
        var clampedEarly = Math.Max(0L, earlyMinutes);
        var clampedLate = Math.Max(0L, lateMinutes);

        var firstMinute = startMinute - (int)Math.Min(clampedEarly, startMinute);
        var lastMinute = startMinute + (int)Math.Min(clampedLate, 1439L - startMinute);

        var opensAt = ToVietnamOffset(lessonDate.ToDateTime(new TimeOnly(firstMinute / 60, firstMinute % 60)));
        var closesAt = endsAt;
        if (lastMinute < 1439)
        {
            var minuteAfterLast = ToVietnamOffset(lessonDate.ToDateTime(TimeOnly.MinValue).AddMinutes(lastMinute + 1));
            if (minuteAfterLast < endsAt)
                closesAt = minuteAfterLast;
        }

        return new QrWindowBounds(startsAt, endsAt, opensAt, closesAt);
    }

    public static QrWindowEvaluation Evaluate(
        DateOnly lessonDate,
        TimeOnly startTime,
        TimeOnly endTime,
        long earlyMinutes,
        long lateMinutes,
        DateTime vietnamNow,
        out QrWindowBounds bounds)
    {
        bounds = ComputeBounds(lessonDate, startTime, endTime, earlyMinutes, lateMinutes);
        var today = DateOnly.FromDateTime(vietnamNow);
        if (lessonDate < today || lessonDate > HorizonEnd(today))
            return QrWindowEvaluation.Unavailable;

        var nowOffset = ToVietnamOffset(vietnamNow);
        if (nowOffset >= bounds.EndsAt)
            return QrWindowEvaluation.Unavailable;
        if (nowOffset < bounds.CheckInOpensAt)
            return QrWindowEvaluation.Upcoming;
        if (nowOffset >= bounds.CheckInClosesAt)
            return QrWindowEvaluation.Closed;

        return QrWindowEvaluation.Open;
    }

    public static string ToStatusString(QrWindowEvaluation evaluation) => evaluation switch
    {
        QrWindowEvaluation.Upcoming => "upcoming",
        QrWindowEvaluation.Open => "open",
        QrWindowEvaluation.Closed => "closed",
        _ => throw new ArgumentOutOfRangeException(nameof(evaluation))
    };

    public static void EnsureOpen(QrWindowEvaluation evaluation)
    {
        if (evaluation == QrWindowEvaluation.Unavailable)
            throw new CatalogException("qr_lesson_unavailable");
        if (evaluation != QrWindowEvaluation.Open)
            throw new CatalogException("qr_window_closed");
    }
}
