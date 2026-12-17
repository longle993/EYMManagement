using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Spreadsheet;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal sealed class ChildImportBlankWriter : IChildImportBlankWriter
{
    public byte[] Write(PublishedImportTemplate template) =>
        WorkbookFile.Create(template.Layout.Sheet, WorkbookStyles.Stylesheet(
            template.Layout.FontFamily, template.Layout.FontSize, template.Layout.Bold, template.Layout.Italic),
            writer => WriteSheet(writer, template));

    private static void WriteSheet(OpenXmlWriter writer, PublishedImportTemplate template)
    {
        var left = WorkbookFile.ColumnName(WorkbookFile.Leftmost(template.Columns.Select(column => column.Index)));
        writer.WriteStartElement(new Worksheet());
        WorkbookFile.MappedColumns(writer, template.Columns.Select(column =>
        {
            var date = column.Field == ChildImportField.DateOfBirth;
            var text = column.Field is ChildImportField.ChildId or ChildImportField.ParentPhone;
            return (column.Index, date ? 1u : text ? 2u : 0u);
        }).ToArray());
        writer.WriteStartElement(new SheetData());
        WriteRow(writer, 1, [Text(left + "1", template.Layout.Title)]);
        WriteRow(writer, 2, [Text(left + "2", template.Layout.Subtitle)]);
        WriteRow(writer, template.Layout.HeaderRow, template.Columns.Select(column =>
            Text($"{WorkbookFile.ColumnName(column.Index)}{template.Layout.HeaderRow}", column.Header)).ToArray());
        writer.WriteEndElement();
        writer.WriteEndElement();
    }

    private static void WriteRow(OpenXmlWriter writer, int row, Cell[] cells)
    {
        writer.WriteStartElement(new Row { RowIndex = (uint)row });
        foreach (var cell in cells)
            writer.WriteElement(cell);
        writer.WriteEndElement();
    }

    private static Cell Text(string coordinate, string value) => new()
    {
        CellReference = coordinate,
        DataType = CellValues.InlineString,
        StyleIndex = 0,
        InlineString = new InlineString(new Text { Text = value, Space = SpaceProcessingModeValues.Preserve })
    };
}
