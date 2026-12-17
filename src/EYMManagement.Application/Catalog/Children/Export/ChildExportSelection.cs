namespace EYMManagement.Application.Catalog;

public sealed record ExportValue(string? Text, DateOnly? Date);

public sealed record ExportRow(IReadOnlyList<ExportValue> Cells);

public interface IChildExportReader
{
    IAsyncEnumerable<ExportRow> ReadAsync(PublishedExportTemplate template, CancellationToken ct);
}
