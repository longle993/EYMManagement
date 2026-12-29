using System.Globalization;

namespace EYMManagement.Application.Catalog;

public readonly record struct AttendanceMonth
{
    private AttendanceMonth(int year, int month) => (Year, Month) = (year, month);

    public int Year { get; }
    public int Month { get; }
    public bool Contains(DateOnly date) => date.Year == Year && date.Month == Month;

    public static AttendanceMonth FromDate(DateOnly date) => new(date.Year, date.Month);

    public static AttendanceMonth Parse(string value)
    {
        if (value.Length != 6 || value.Any(c => !char.IsAsciiDigit(c))
            || !DateOnly.TryParseExact(value + "01", "yyyyMMdd", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var firstDay))
            throw CatalogException.Validation("month", "The month must use the yyyyMM format.");

        return FromDate(firstDay);
    }

    public override string ToString() => FormattableString.Invariant($"{Year:D4}{Month:D2}");
}
