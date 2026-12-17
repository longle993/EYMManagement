namespace EYMManagement.Application.Catalog;

public interface IChildExportWorkbookWriter
{
    Task WriteAsync(PublishedExportTemplate template, IAsyncEnumerable<ExportRow> rows, Stream destination, CancellationToken ct);
}
