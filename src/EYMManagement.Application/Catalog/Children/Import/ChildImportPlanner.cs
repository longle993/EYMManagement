using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public sealed record ImportIssue(string Code, string Message, int? Row, int? Column);

public sealed record ImportPlannedCreate(
    int Row, string? SaintName, string SurnameAndMiddleName, string GivenName, DateOnly DateOfBirth, string? ParentPhone);

public sealed record ImportPlannedUpdate(
    Guid Id, int Row, string? SaintName, string SurnameAndMiddleName, string GivenName, DateOnly DateOfBirth, string? ParentPhone);

public sealed record ImportPlan(
    bool CountsComplete,
    int Creates,
    int Updates,
    int Skips,
    IReadOnlyList<ImportIssue> Issues,
    IReadOnlyList<ImportPlannedCreate> CreateRows,
    IReadOnlyList<ImportPlannedUpdate> UpdateRows,
    IReadOnlyList<Guid> MatchedIds)
{
    public bool Valid => Issues.Count == 0 && CountsComplete;
}

public static class ChildImportPlanner
{
    public static ImportPlan Plan(
        PublishedImportTemplate template,
        string mode,
        ImportReadResult read,
        IReadOnlyDictionary<Guid, byte[]> versions,
        IReadOnlyDictionary<Guid, StoredChild> stored,
        TimeProvider clock)
    {
        if (read.Sheet is null || !read.CountsComplete)
        {
            return new ImportPlan(false, 0, 0, 0, read.Issues.Select(ToIssue).ToArray(), [], [], []);
        }

        var columns = template.Columns.ToDictionary(column => column.Index);
        var keyColumn = template.Columns.Single(column => column.Field == ChildImportField.ChildId).Index;
        var rows = read.Sheet.Cells
            .Where(cell => cell.Row > template.Layout.HeaderRow)
            .GroupBy(cell => cell.Row)
            .Select(group => group.ToDictionary(cell => cell.Column))
            .Where(cells => cells.Values.Any(IsPopulated))
            .OrderBy(cells => cells.Values.First().Row)
            .ToArray();

        var parsedKeys = new List<(int Row, int Column, Guid Id)>();
        var blankKeyRows = new List<Dictionary<int, ImportCell>>();
        var issues = new List<ImportIssue>();
        foreach (var cells in rows)
        {
            var row = cells.Values.First().Row;
            if (!cells.TryGetValue(keyColumn, out var key) || IsBlank(key))
            {
                blankKeyRows.Add(cells);
                continue;
            }

            if (key.Kind != ImportCellKind.Text || !TryGuid(key.Text, out var id))
            {
                issues.Add(Cell("invalid_cell", "The Child ID is not valid.", row, keyColumn));
                continue;
            }

            parsedKeys.Add((row, keyColumn, id));
        }

        var duplicateIds = parsedKeys.GroupBy(item => item.Id).Where(group => group.Count() > 1).Select(group => group.Key).ToHashSet();
        var creates = new List<ImportPlannedCreate>();
        var updates = new List<ImportPlannedUpdate>();
        var matched = new List<Guid>();
        var skips = 0;
        foreach (var key in parsedKeys)
        {
            if (duplicateIds.Contains(key.Id))
            {
                issues.Add(Cell("duplicate_child_id", "The Child ID is repeated.", key.Row, key.Column));
                continue;
            }

            if (!versions.ContainsKey(key.Id))
            {
                issues.Add(Cell("unknown_child_id", "The Child ID does not match a Child.", key.Row, key.Column));
                continue;
            }

            matched.Add(key.Id);
            var cells = rows.Single(row => row.Values.First().Row == key.Row);
            if (mode == ChildImportModes.NonOverwrite)
            {
                skips++;
                continue;
            }

            if (TryMerge(template, columns, cells, stored[key.Id], clock, read.Sheet, issues, out var update))
                updates.Add(update);
        }

        foreach (var cells in blankKeyRows)
        {
            if (TryCreate(template, columns, cells, clock, read.Sheet, issues, out var created))
                creates.Add(created);
        }

        issues.Sort(Compare);
        return new ImportPlan(true, creates.Count, updates.Count, skips, issues, creates, updates, matched);
    }

    public static byte[] HashState(IEnumerable<ChildVersionSnapshot> rows)
    {
        using var buffer = new MemoryStream();
        foreach (var row in rows.OrderBy(row => row.Id))
        {
            var id = row.Id.ToByteArray();
            Write(buffer, id);
            Write(buffer, row.Version);
        }

        return System.Security.Cryptography.SHA256.HashData(buffer.ToArray());
    }

    private static bool TryCreate(
        PublishedImportTemplate template, Dictionary<int, ChildImportColumn> columns, Dictionary<int, ImportCell> cells,
        TimeProvider clock, ImportSheet sheet, List<ImportIssue> issues, out ImportPlannedCreate created)
    {
        created = null!;
        var values = new Dictionary<ChildImportField, object?>();
        var rowIssues = new List<ImportIssue>();
        foreach (var column in template.Columns.Where(column => column.Field != ChildImportField.ChildId))
        {
            cells.TryGetValue(column.Index, out var cell);
            if (!TryValue(column, cell, sheet, allowClear: true, current: null, rowIssues, out var value))
                continue;
            values[column.Field] = value;
        }

        if (rowIssues.Count > 0)
        {
            issues.AddRange(rowIssues);
            return false;
        }

        if (!RequireWrite(values, cells.Values.First().Row, template, rowIssues, clock))
        {
            issues.AddRange(rowIssues);
            return false;
        }

        created = new ImportPlannedCreate(
            cells.Values.First().Row,
            Optional(values, ChildImportField.SaintName),
            (string)values[ChildImportField.SurnameAndMiddleName]!,
            (string)values[ChildImportField.GivenName]!,
            (DateOnly)values[ChildImportField.DateOfBirth]!,
            Optional(values, ChildImportField.ParentPhone));
        return true;
    }

    private static bool TryMerge(
        PublishedImportTemplate template, Dictionary<int, ChildImportColumn> columns, Dictionary<int, ImportCell> cells,
        StoredChild current, TimeProvider clock, ImportSheet sheet, List<ImportIssue> issues, out ImportPlannedUpdate update)
    {
        update = null!;
        var values = new Dictionary<ChildImportField, object?>
        {
            [ChildImportField.SaintName] = current.SaintName,
            [ChildImportField.SurnameAndMiddleName] = current.SurnameAndMiddleName,
            [ChildImportField.GivenName] = current.GivenName,
            [ChildImportField.DateOfBirth] = current.DateOfBirth,
            [ChildImportField.ParentPhone] = current.ParentPhone
        };
        var rowIssues = new List<ImportIssue>();
        foreach (var column in template.Columns.Where(column => column.Field != ChildImportField.ChildId))
        {
            cells.TryGetValue(column.Index, out var cell);
            if (IsBlank(cell) && column.Blank == ChildImportBlankPolicy.Preserve)
                continue;
            if (!TryValue(column, cell, sheet, column.Blank == ChildImportBlankPolicy.Clear, values[column.Field], rowIssues, out var value))
                continue;
            values[column.Field] = value;
        }

        if (rowIssues.Count == 0 && !RequireWrite(values, cells.Values.First().Row, template, rowIssues, clock))
            rowIssues.Add(Cell("invalid_child_value", "The Child values are not valid.", cells.Values.First().Row, null));

        if (rowIssues.Count > 0)
        {
            issues.AddRange(rowIssues.Where(issue => issue.Column is not null));
            if (rowIssues.All(issue => issue.Column is null))
                issues.Add(rowIssues[0]);
            return false;
        }

        update = new ImportPlannedUpdate(
            current.Id,
            cells.Values.First().Row,
            Optional(values, ChildImportField.SaintName),
            (string)values[ChildImportField.SurnameAndMiddleName]!,
            (string)values[ChildImportField.GivenName]!,
            (DateOnly)values[ChildImportField.DateOfBirth]!,
            Optional(values, ChildImportField.ParentPhone));
        return true;
    }

    private static bool RequireWrite(
        Dictionary<ChildImportField, object?> values, int row, PublishedImportTemplate template,
        List<ImportIssue> issues, TimeProvider clock)
    {
        var before = issues.Count;
        RequireText(values, ChildImportField.SurnameAndMiddleName, "A surname and middle name is required.", row, template, issues);
        RequireText(values, ChildImportField.GivenName, "A given name is required.", row, template, issues);
        var column = Column(template, ChildImportField.DateOfBirth);
        if (!values.TryGetValue(ChildImportField.DateOfBirth, out var dob) || dob is not DateOnly date)
            issues.Add(Cell("invalid_child_value", "A date of birth is required.", row, column));
        else if (date > PersonValidationRules.VietnamToday(clock))
            issues.Add(Cell("invalid_child_value", "The date of birth cannot be in the future.", row, column));
        if (values.TryGetValue(ChildImportField.ParentPhone, out var phone) && phone is string text && !PersonCatalogValues.IsValidPhone(text))
            issues.Add(Cell("invalid_child_value", "The phone number is not in a valid notation.", row, Column(template, ChildImportField.ParentPhone)));
        return issues.Count == before;
    }

    private static void RequireText(
        Dictionary<ChildImportField, object?> values, ChildImportField field, string message, int row,
        PublishedImportTemplate template, List<ImportIssue> issues)
    {
        if (!values.TryGetValue(field, out var value) || value is not string text || string.IsNullOrWhiteSpace(text))
            issues.Add(Cell("invalid_child_value", message, row, Column(template, field)));
    }

    private static bool TryValue(
        ChildImportColumn column, ImportCell? cell, ImportSheet sheet, bool allowClear, object? current,
        List<ImportIssue> issues, out object? value)
    {
        value = current;
        if (IsBlank(cell))
        {
            value = allowClear ? null : current;
            return true;
        }

        if (cell!.Kind is ImportCellKind.Formula or ImportCellKind.Error or ImportCellKind.Boolean or ImportCellKind.Invalid)
        {
            issues.Add(Cell("invalid_cell", "The cell value is not supported.", cell.Row, cell.Column));
            return false;
        }

        switch (column.Field)
        {
            case ChildImportField.DateOfBirth:
                if (!TryDate(cell, sheet, out var date))
                {
                    issues.Add(Cell("invalid_cell", "The date of birth is not valid.", cell.Row, cell.Column));
                    return false;
                }

                value = date;
                return true;
            case ChildImportField.ParentPhone:
            case ChildImportField.ChildId:
                if (cell.Kind != ImportCellKind.Text)
                {
                    issues.Add(Cell("invalid_cell", "The cell value is not supported.", cell.Row, cell.Column));
                    return false;
                }

                value = PersonCatalogValues.TrimOptional(cell.Text);
                return true;
            default:
                if (cell.Kind != ImportCellKind.Text)
                {
                    issues.Add(Cell("invalid_cell", "The cell value is not supported.", cell.Row, cell.Column));
                    return false;
                }

                value = column.Field == ChildImportField.SaintName
                    ? PersonCatalogValues.TrimOptional(cell.Text)
                    : cell.Text;
                return true;
        }
    }

    private static bool TryDate(ImportCell cell, ImportSheet sheet, out DateOnly date)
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

    private static bool IsPopulated(ImportCell cell) =>
        cell.Kind == ImportCellKind.Formula || !IsBlank(cell);

    private static bool IsBlank(ImportCell? cell) =>
        cell is null || cell.Kind == ImportCellKind.Blank ||
        (cell.Kind == ImportCellKind.Text && string.IsNullOrWhiteSpace(cell.Text));

    private static bool TryGuid(string? text, out Guid id)
    {
        id = default;
        var trimmed = text?.Trim();
        return Guid.TryParseExact(trimmed, "D", out id);
    }

    private static string? Optional(Dictionary<ChildImportField, object?> values, ChildImportField field) =>
        values.TryGetValue(field, out var value) ? value as string : null;

    private static int Column(PublishedImportTemplate template, ChildImportField field) =>
        template.Columns.Single(column => column.Field == field).Index;

    private static ImportIssue ToIssue(ImportReadIssue issue) => new(issue.Code, issue.Message, issue.Row, issue.Column);

    private static ImportIssue Cell(string code, string message, int row, int? column) => new(code, message, row, column);

    private static int Compare(ImportIssue left, ImportIssue right)
    {
        var row = Nullable.Compare(left.Row, right.Row);
        if (row != 0)
            return row;
        var column = Nullable.Compare(left.Column, right.Column);
        return column != 0 ? column : string.CompareOrdinal(left.Code, right.Code);
    }

    private static void Write(Stream buffer, byte[] value)
    {
        Span<byte> length = stackalloc byte[4];
        System.Buffers.Binary.BinaryPrimitives.WriteInt32LittleEndian(length, value.Length);
        buffer.Write(length);
        buffer.Write(value);
    }
}

public sealed record StoredChild(
    Guid Id, string? SaintName, string SurnameAndMiddleName, string GivenName, DateOnly DateOfBirth, string? ParentPhone);

public static class ChildImportModes
{
    public const string NonOverwrite = "non-overwrite";
    public const string Overwrite = "overwrite";
    public static readonly string[] All = [NonOverwrite, Overwrite];
}
