using System.Globalization;
using System.Text;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

using EYMManagement.Infrastructure.Catalog.Children.Import;

namespace EYMManagement.Infrastructure.Catalog.Workbook;

internal sealed class WorkbookSheetReader(WorkbookWorkspace workspace) : ICatalogWorkbookSheetReader
{
    private static readonly HashSet<string> CustomDates = new(StringComparer.OrdinalIgnoreCase)
    {
        "yyyy-mm-dd", "yyyy/mm/dd", "d/m/yyyy", "dd/mm/yyyy", "m/d/yyyy", "mm/dd/yyyy", "d-mmm-yy", "dd-mmm-yyyy"
    };

    public ImportReadResult Read(CatalogWorkbookTemplate template, Stream package, CancellationToken ct) =>
        Read(template.Layout, template.Columns.Select(column => (column.Index, column.Header)).ToArray(), package, ct);

    public ImportReadResult Read(ChildImportLayout layout, IReadOnlyList<(int Index, string Header)> columns, Stream package, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        package.Position = 0;
        workspace.Observe("input-preflight", package, package.Position, null, ct);
        if (!ChildImportPackagePreflight.TryAccept(package, ct))
            return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
        try
        {
            package.Position = 0;
            workspace.Observe("input-sdk", package, package.Position, null, ct);
            using var view = new LeaveOpenStream(package);
            using var document = SpreadsheetDocument.Open(view, false);
            var workbook = document.WorkbookPart;
            var workbookXml = workbook?.Workbook;
            var sheetCollection = workbookXml?.Sheets;
            if (workbook is null || workbookXml is null || sheetCollection is null)
                return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
            var sheets = sheetCollection.Elements<Sheet>().ToArray();
            if (sheets.Length == 0 || sheets.Length > WorkbookPackageProfile.SheetLimit)
                return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
            var selected = sheets.SingleOrDefault(sheet => sheet.Name?.Value == layout.Sheet);
            if (selected?.Id?.Value is null)
                return Fail("missing_worksheet", "The configured worksheet is missing.");
            var formats = Formats(workbook);
            var strings = Strings(workbook);
            var date1904 = workbookXml.WorkbookProperties?.Date1904?.Value == true;
            var part = (WorksheetPart)workbook.GetPartById(selected.Id.Value);
            return ReadSheet(layout, columns, part, formats, strings, date1904, ct);
        }
        catch (OpenXmlPackageException)
        {
            return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
        }
        catch (InvalidOperationException)
        {
            return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
        }
    }

    private static ImportReadResult ReadSheet(
        ChildImportLayout layout, IReadOnlyList<(int Index, string Header)> columns, WorksheetPart part, IReadOnlyDictionary<int, int> formats,
        IReadOnlyList<string> strings, bool date1904, CancellationToken ct)
    {
        var cells = new List<ImportCell>();
        var seen = new HashSet<(int Row, int Column)>();
        var mapped = columns.Select(column => column.Index).ToHashSet();
        using var reader = OpenXmlReader.Create(part);
        while (reader.Read())
        {
            ct.ThrowIfCancellationRequested();
            if (reader.ElementType == typeof(MergeCell))
            {
                if (reader.LoadCurrentElement() is not MergeCell merge)
                    continue;
                if (Intersects(merge.Reference?.Value, layout.HeaderRow, mapped))
                    return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
                continue;
            }

            if (reader.ElementType != typeof(Cell))
                continue;
            if (reader.LoadCurrentElement() is not Cell cell)
                continue;
            if (!TryCoordinate(cell.CellReference?.Value, out var row, out var column) || !seen.Add((row, column)))
                return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
            if (cells.Count >= WorkbookPackageProfile.CellLimit)
                return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
            cells.Add(ToCell(cell, row, column, strings));
        }

        var issues = new List<ImportReadIssue>();
        foreach (var column in columns)
        {
            var header = cells.SingleOrDefault(cell => cell.Row == layout.HeaderRow && cell.Column == column.Index);
            if (header is null || header.Kind != ImportCellKind.Text || header.Text != column.Header)
                issues.Add(new ImportReadIssue("invalid_header", "The configured column heading is missing.", layout.HeaderRow, column.Index));
        }

        if (issues.Count > 0)
            return new ImportReadResult(false, null, issues);
        var populated = cells.Where(cell => cell.Row > layout.HeaderRow)
            .GroupBy(cell => cell.Row)
            .Count(group => group.Any(cell => cell.Kind == ImportCellKind.Formula || !Blank(cell)));
        if (populated > WorkbookPackageProfile.PopulatedRowLimit)
            return Fail("invalid_package", "The workbook package is not a supported spreadsheet.");
        return new ImportReadResult(true, new ImportSheet(cells, date1904, formats), []);
    }

    private static ImportCell ToCell(Cell cell, int row, int column, IReadOnlyList<string> strings)
    {
        var style = cell.StyleIndex?.Value is uint index ? (int)index : 0;
        if (cell.CellFormula is not null)
            return new ImportCell(row, column, ImportCellKind.Formula, null, null, style);
        var type = cell.DataType?.Value;
        if (type == CellValues.Boolean)
            return new ImportCell(row, column, ImportCellKind.Boolean, cell.CellValue?.Text, null, style);
        if (type == CellValues.Error)
            return new ImportCell(row, column, ImportCellKind.Error, null, null, style);
        if (type == CellValues.SharedString && int.TryParse(cell.CellValue?.Text, NumberStyles.None, CultureInfo.InvariantCulture, out var shared) &&
            (uint)shared < (uint)strings.Count)
            return TextCell(row, column, strings[shared], style);
        if (type == CellValues.InlineString && cell.InlineString is not null)
            return TextCell(row, column, cell.InlineString?.InnerText, style);
        if (type == CellValues.Date)
        {
            var typed = cell.CellValue?.Text;
            return string.IsNullOrWhiteSpace(typed)
                ? new ImportCell(row, column, ImportCellKind.Blank, typed, null, style)
                : new ImportCell(row, column, ImportCellKind.Date, typed, null, style);
        }
        if (type == CellValues.String)
            return TextCell(row, column, cell.CellValue?.Text, style);
        if ((type is null || type == CellValues.Number) &&
            decimal.TryParse(cell.CellValue?.Text, NumberStyles.Number, CultureInfo.InvariantCulture, out var number))
            return new ImportCell(row, column, string.IsNullOrEmpty(cell.CellValue?.Text) ? ImportCellKind.Blank : ImportCellKind.Number, null, number, style);
        var kind = string.IsNullOrEmpty(cell.CellValue?.Text) && string.IsNullOrEmpty(cell.InlineString?.InnerText)
            ? ImportCellKind.Blank : ImportCellKind.Invalid;
        return new ImportCell(row, column, kind, null, null, style);
    }

    private static ImportCell TextCell(int row, int column, string? text, int style) =>
        string.IsNullOrWhiteSpace(text)
            ? new ImportCell(row, column, ImportCellKind.Blank, text, null, style)
            : new ImportCell(row, column, ImportCellKind.Text, text, null, style);

    private static bool Blank(ImportCell cell) =>
        cell.Kind == ImportCellKind.Blank || (cell.Kind == ImportCellKind.Text && string.IsNullOrWhiteSpace(cell.Text));

    private static IReadOnlyDictionary<int, int> Formats(WorkbookPart workbook)
    {
        var result = new Dictionary<int, int>();
        var stylesheet = workbook.WorkbookStylesPart?.Stylesheet;
        var formats = stylesheet?.CellFormats?.Elements<CellFormat>().ToArray() ?? [];
        var custom = stylesheet?.NumberingFormats?.Elements<NumberingFormat>().ToDictionary(
            format => (int)(format.NumberFormatId?.Value ?? 0), format => format.FormatCode?.Value ?? "") ?? [];
        for (var index = 0; index < formats.Length; index++)
        {
            var id = (int)(formats[index].NumberFormatId?.Value ?? 0);
            if (id is 14 or 15 or 16 or 17 or 22)
                result[index] = id;
            else if (id >= 164 && custom.TryGetValue(id, out var code) && NormalizeDateFormat(code.Trim()) is not null)
                result[index] = 1000;
        }

        return result;
    }

    private static string? NormalizeDateFormat(string code)
    {
        var buffer = new StringBuilder(code.Length);
        for (var index = 0; index < code.Length; index++)
        {
            if (code[index] != '\\')
            {
                buffer.Append(code[index]);
                continue;
            }

            if (index + 1 >= code.Length || code[index + 1] is not ('-' or '/'))
                return null;
            buffer.Append(code[++index]);
        }

        var normalized = buffer.ToString();
        return CustomDates.Contains(normalized) ? normalized : null;
    }

    private static IReadOnlyList<string> Strings(WorkbookPart workbook) =>
        workbook.SharedStringTablePart?.SharedStringTable?.Elements<SharedStringItem>().Select(item => item.InnerText).ToArray() ?? [];

    private static bool TryCoordinate(string? reference, out int row, out int column)
    {
        row = 0;
        column = 0;
        if (string.IsNullOrEmpty(reference))
            return false;
        var index = 0;
        while (index < reference.Length && reference[index] is >= 'A' and <= 'Z')
        {
            column = column * 26 + (reference[index] - 'A' + 1);
            if (column > 16384)
                return false;
            index++;
        }

        if (index == 0 || index == reference.Length)
            return false;
        if (!int.TryParse(reference[index..], NumberStyles.None, CultureInfo.InvariantCulture, out row) || row is < 1 or > 1048576)
            return false;
        var rebuilt = ColumnName(column) + row.ToString(CultureInfo.InvariantCulture);
        return rebuilt == reference;
    }

    private static string ColumnName(int column)
    {
        var name = "";
        while (column > 0)
        {
            column--;
            name = (char)('A' + column % 26) + name;
            column /= 26;
        }

        return name;
    }

    private static bool Intersects(string? reference, int headerRow, HashSet<int> mapped)
    {
        if (string.IsNullOrEmpty(reference) || !reference.Contains(':'))
            return false;
        var parts = reference.Split(':');
        if (!TryCoordinate(parts[0], out var row1, out var column1) || !TryCoordinate(parts[1], out var row2, out var column2))
            return true;
        var top = Math.Min(row1, row2);
        var bottom = Math.Max(row1, row2);
        var left = Math.Min(column1, column2);
        var right = Math.Max(column1, column2);
        for (var column = left; column <= right; column++)
        {
            if (!mapped.Contains(column))
                continue;
            if (top <= headerRow && bottom >= headerRow)
                return true;
            if (bottom > headerRow)
                return true;
        }

        return false;
    }

    private static ImportReadResult Fail(string code, string message) =>
        new(false, null, [new ImportReadIssue(code, message, null, null)]);
}
