using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal sealed class ChildImportWorkbookReader(WorkbookSheetReader reader) : IChildImportWorkbookReader
{
    public ImportReadResult Read(PublishedImportTemplate template, Stream package, CancellationToken ct) =>
        reader.Read(template.Layout, template.Columns.Select(column => (column.Index, column.Header)).ToArray(), package, ct);
}
