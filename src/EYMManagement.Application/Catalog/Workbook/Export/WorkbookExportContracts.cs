namespace EYMManagement.Application.Catalog;

public interface ICatalogWorkbookExportReader
{
    IAsyncEnumerable<IReadOnlyList<ExportValue>> ReadAsync(
        CatalogWorkbookTemplate template, Guid? academicYearId, CancellationToken ct);
}
