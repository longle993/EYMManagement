using System.Globalization;

namespace EYMManagement.Application.Catalog;

public static class AttendanceTimeRules
{
    internal static DateTime Parse(string? text)
    {
        var format = text?.Length switch
        {
            19 => "yyyy-MM-dd'T'HH:mm:ss",
            >= 21 and <= 27 when text[19] == '.' => "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF",
            _ => null
        };
        if (format is not null && DateTime.TryParseExact(text, format, CultureInfo.InvariantCulture,
            DateTimeStyles.None, out var time))
            return time;

        throw CatalogException.Validation("checkedInAt", "Enter a local date and time with seconds and no time zone.");
    }

    public static void Validate(DateOnly lessonDate, DateTime checkedInAt, DateTimeOffset utcNow)
    {
        if (checkedInAt.Kind != DateTimeKind.Unspecified || DateOnly.FromDateTime(checkedInAt) != lessonDate)
            throw CatalogException.Validation("checkedInAt", "Check-in must be on the lesson date in Vietnam.");
        if (checkedInAt > CatalogVietnamTime.FromUtc(utcNow))
            throw CatalogException.Validation("checkedInAt", "Check-in must not be in the future.");
    }
}
