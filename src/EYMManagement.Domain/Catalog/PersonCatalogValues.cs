namespace EYMManagement.Domain.Catalog;

/// <summary>Shared normalization and notation rules for the person catalogs.</summary>
public static class PersonCatalogValues
{
    private const int MinimumPhoneDigits = 7;
    private const int MaximumPhoneDigits = 15;

    /// <summary>Trims an optional value and turns an absent or blank value into <c>null</c>.</summary>
    public static string? TrimOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>
    /// Checks phone notation after trimming: 7-15 ASCII digits, an optional leading <c>+</c> followed by 1-9, single
    /// space/hyphen/dot separators between groups and at most one balanced, nonempty digit group in parentheses.
    /// </summary>
    public static bool IsValidPhone(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return false;

        var text = value.Trim();
        var index = 0;
        var last = Kind.Start;
        if (text[0] == '+')
        {
            if (text.Length < 2 || text[1] is < '1' or > '9')
                return false;

            index = 1;
            last = Kind.Plus;
        }

        var digits = 0;
        var groupDigits = 0;
        var opened = false;
        var inside = false;
        for (; index < text.Length; index++)
        {
            var character = text[index];
            switch (character)
            {
                case >= '0' and <= '9':
                    digits++;
                    if (inside)
                        groupDigits++;

                    last = Kind.Digit;
                    break;
                case ' ' or '-' or '.':
                    if (inside || last is not (Kind.Digit or Kind.Close))
                        return false;

                    last = Kind.Separator;
                    break;
                case '(':
                    if (opened || last is Kind.Plus or Kind.Open)
                        return false;

                    opened = true;
                    inside = true;
                    groupDigits = 0;
                    last = Kind.Open;
                    break;
                case ')':
                    if (!inside || groupDigits == 0)
                        return false;

                    inside = false;
                    last = Kind.Close;
                    break;
                default:
                    return false;
            }
        }

        return !inside && last is Kind.Digit or Kind.Close && digits is >= MinimumPhoneDigits and <= MaximumPhoneDigits;
    }

    private enum Kind { Start, Plus, Digit, Separator, Open, Close }
}
