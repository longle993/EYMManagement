namespace EYMManagement.Application.Catalog;

internal static class WorkbookCellDates
{
    internal static bool TryDate(ImportCell cell, ImportSheet sheet, out DateOnly date)
    {
        date = default;
        if (cell.Kind == ImportCellKind.Date)
            return TryTypedDate(cell.Text, out date);
        if (cell.Kind == ImportCellKind.Text && DateOnly.TryParseExact(cell.Text?.Trim(), "yyyy-MM-dd",
                System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out date))
            return true;
        if (cell.Kind != ImportCellKind.Number || cell.Number is not { } number || number != decimal.Truncate(number))
            return false;
        if (number is < int.MinValue or > int.MaxValue)
            return false;
        if (cell.StyleIndex is not int style || !sheet.NumberFormats.TryGetValue(style, out var format) || !IsDateFormat(format))
            return false;
        var serial = (int)number;
        if (!sheet.Date1904)
        {
            if (serial is < 1 or > 2958465 or 60)
                return false;
            date = (serial < 60 ? new DateOnly(1899, 12, 31) : new DateOnly(1899, 12, 30)).AddDays(serial);
            return true;
        }

        if (serial is < 0 or > 2957003)
            return false;
        date = new DateOnly(1904, 1, 1).AddDays(serial);
        return true;
    }

    private static bool TryTypedDate(string? text, out DateOnly date)
    {
        date = default;
        if (string.IsNullOrEmpty(text) || !TypedDatePattern.IsMatch(text))
            return false;
        var day = text.Length >= 10 ? text[..10] : text;
        return DateOnly.TryParseExact(day, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
            System.Globalization.DateTimeStyles.None, out date);
    }

    private static readonly System.Text.RegularExpressions.Regex TypedDatePattern = new(
        @"^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.0+)?)?\z", System.Text.RegularExpressions.RegexOptions.CultureInvariant);

    private static bool IsDateFormat(int format) => format is >= 14 and <= 17 or 22 or 1000;
}
