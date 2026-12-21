using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

internal sealed record WorkbookImportRow(int Number, Guid? Id, IReadOnlyDictionary<int, ImportCell> Cells);

internal sealed class WorkbookImportKeys
{
    private readonly Dictionary<WorkbookField, WorkbookColumn> _columns;
    private readonly int _keyColumn;
    internal List<WorkbookImportRow> Rows { get; } = [];
    internal WorkbookImportPlan Plan { get; }
    internal ImportSheet? Sheet { get; }

    internal WorkbookImportKeys(CatalogWorkbookTemplate template, ImportReadResult read)
    {
        _columns = template.Columns.ToDictionary(c => c.Field);
        _keyColumn = _columns[template.Screen == WorkbookScreen.Catechists ? WorkbookField.CatechistId : WorkbookField.ClassroomId].Index;
        Sheet = read.Sheet;
        Plan = new(read.CountsComplete && Sheet is not null,
            read.Issues.Select(i => new ImportIssue(i.Code, i.Message, i.Row, i.Column)));
        if (!Plan.CountsComplete)
            return;

        var rows = Sheet!.Cells.Where(c => c.Row > template.Layout.HeaderRow)
            .GroupBy(c => c.Row).OrderBy(group => group.Key);
        foreach (var group in rows)
        {
            var cells = group.ToDictionary(c => c.Column);
            if (cells.Values.All(IsBlank))
                continue;
            var key = cells.GetValueOrDefault(_keyColumn);
            if (IsBlank(key))
                Rows.Add(new(group.Key, null, cells));
            else if (ParseId(key) is { } id)
                Rows.Add(new(group.Key, id, cells));
            else
                KeyIssue(group.Key, "invalid_cell", "The record ID is not valid.");
        }

        var duplicateIds = Rows.Where(row => row.Id.HasValue).GroupBy(row => row.Id)
            .Where(group => group.Count() > 1).Select(group => group.Key).ToHashSet();
        Rows.RemoveAll(row =>
        {
            if (!duplicateIds.Contains(row.Id))
                return false;
            KeyIssue(row.Number, "duplicate_record_id", "The record ID is repeated.");
            return true;
        });
    }

    internal Guid[] TargetIds() => Rows.Where(row => row.Id.HasValue).Select(row => row.Id!.Value).ToArray();

    internal bool ProcessMatched<T>(WorkbookImportRow row, IReadOnlyDictionary<Guid, T> records, string mode, out T? current)
        where T : class
    {
        current = null;
        if (row.Id is not { } id)
            return true;
        if (!records.TryGetValue(id, out current))
        {
            KeyIssue(row.Number, "unknown_record_id", "The record ID does not match an existing record.");
            return false;
        }
        if (mode != ChildImportModes.NonOverwrite)
            return true;
        Plan.Skip(row.Number, id);
        return false;
    }

    internal ImportCell? Cell(WorkbookImportRow row, WorkbookField field) =>
        _columns.TryGetValue(field, out var column) ? row.Cells.GetValueOrDefault(column.Index) : null;

    internal string? Text(WorkbookImportRow row, WorkbookField field, string? current, bool required)
    {
        var cell = Cell(row, field);
        if (IsBlank(cell))
        {
            if (_columns.TryGetValue(field, out var column) && column.ClearBlank)
                current = null;
            if (required && string.IsNullOrWhiteSpace(current))
                Issue(row, field, "A value is required.");
            return current;
        }
        if (cell!.Kind != ImportCellKind.Text)
        {
            Issue(row, field, "The cell must contain text.");
            return null;
        }
        return cell.Text!.Trim();
    }

    internal bool Replaces(WorkbookImportRow row, WorkbookField field) =>
        !IsBlank(Cell(row, field)) || (_columns.TryGetValue(field, out var column) && column.ClearBlank);

    internal void Issue(WorkbookImportRow row, WorkbookField field, string message, string code = "invalid_cell") =>
        Plan.Issues.Add(new(code, message, row.Number, _columns.GetValueOrDefault(field)?.Index));

    internal static Guid? ParseId(ImportCell? cell) =>
        cell?.Kind == ImportCellKind.Text && Guid.TryParseExact(cell.Text?.Trim(), "D", out var id) && id != Guid.Empty
            ? id : null;

    internal static bool IsBlank(ImportCell? cell) => cell is null || cell.Kind == ImportCellKind.Blank ||
        (cell.Kind == ImportCellKind.Text && string.IsNullOrWhiteSpace(cell.Text));

    private void KeyIssue(int row, string code, string message) => Plan.Issues.Add(new(code, message, row, _keyColumn));
}
