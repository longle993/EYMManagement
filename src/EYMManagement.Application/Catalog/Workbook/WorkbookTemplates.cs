namespace EYMManagement.Application.Catalog;

public enum WorkbookScreen { Catechists, Classrooms }

public enum WorkbookField
{
    CatechistId, ClassroomId, SaintName, SurnameAndMiddleName, GivenName, DateOfBirth,
    AcademicYearId, AcademicYearName, ClassCode, Name, DivisionId, DivisionName
}

public sealed record WorkbookColumn(int Index, WorkbookField Field, string Header, bool ClearBlank = false);

public sealed record CatalogWorkbookTemplate(
    WorkbookScreen Screen, string Id, string Label, string Revision, bool IsDefault, ChildImportLayout Layout,
    IReadOnlyList<WorkbookColumn> Columns, string? DefaultMode, IReadOnlyList<string> AllowedModes);

public interface ICatalogWorkbookTemplates
{
    IReadOnlyList<CatalogWorkbookTemplate> List(WorkbookScreen screen, bool import);
    CatalogWorkbookTemplate? Find(WorkbookScreen screen, bool import, string id);
}

public interface ICatalogWorkbookSheetReader
{
    ImportReadResult Read(CatalogWorkbookTemplate template, Stream package, CancellationToken ct);
}

public interface ICatalogWorkbookSheetWriter
{
    byte[] WriteBlank(CatalogWorkbookTemplate template, CancellationToken ct);
    Task WriteAsync(CatalogWorkbookTemplate template, IAsyncEnumerable<IReadOnlyList<ExportValue>> rows,
        Stream destination, CancellationToken ct);
}
