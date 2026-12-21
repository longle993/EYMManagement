using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Export;

internal sealed class ChildExportWorkbookWriter(WorkbookSheetWriter writer) : IChildExportWorkbookWriter
{
    public Task WriteAsync(PublishedExportTemplate template, IAsyncEnumerable<ExportRow> rows, Stream destination, CancellationToken ct) =>
        writer.WriteAsync(new ChildImportLayout(template.Layout.Sheet, template.Layout.HeaderRow, template.Layout.FontFamily,
                template.Layout.FontSize, template.Layout.Bold, template.Layout.Italic, template.Layout.Title, template.Layout.Subtitle),
            template.Columns.Select(column => (column.Index, column.Header, Style(column.Field))).ToArray(),
            rows.Select(row => row.Cells), destination, ct);

    private static uint Style(ChildExportField field) => field switch
    {
        ChildExportField.DateOfBirth => 1,
        ChildExportField.ChildId or ChildExportField.ParentPhone => 2,
        _ => 0
    };
}
