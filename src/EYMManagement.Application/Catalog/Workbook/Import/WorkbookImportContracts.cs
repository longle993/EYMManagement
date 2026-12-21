using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public interface ICatalogWorkbookImport
{
    Task<ChildImportPreviewResult> PreviewAsync(WorkbookScreen screen, string templateId, string? report, string? mode,
        bool reportRepeated, bool modeRepeated, bool validMedia, Stream? content, byte[]? digest, CancellationToken ct);

    Task<ChildImportOutcome> ConfirmAsync(WorkbookScreen screen, string templateId, string? mode, bool modeRepeated,
        bool validMedia, string? token, Stream? content, byte[]? digest, CancellationToken ct);
}

public interface ICatechistWorkbookImportStore
{
    Task<IReadOnlyList<Catechist>> ReadAsync(IReadOnlyList<Guid> ids, bool forUpdate, CancellationToken ct);
}

public sealed record ClassroomCodeSlot(Guid AcademicYearId, string CodeKey);

public sealed record ClassroomImportLookups(IReadOnlyList<Guid> Targets, IReadOnlyList<Guid> Years,
    IReadOnlyList<Guid> Divisions, IReadOnlyList<ClassroomCodeSlot> Slots);

public sealed record ClassroomImportTarget(Guid Id, Guid AcademicYearId, string ClassCode, string Name,
    Guid DivisionId, Classroom? Entity);

public sealed record ClassroomImportFacts(IReadOnlyList<ClassroomImportTarget> Targets, IReadOnlyList<Guid> Years,
    IReadOnlyList<Guid> Divisions, IReadOnlyList<ClassroomCodeSlot> Occupied);

public interface IClassroomWorkbookImportStore
{
    Task<ClassroomImportFacts> ReadAsync(ClassroomImportLookups request, bool forUpdate, CancellationToken ct);
}

public interface ICatalogImportReceipts
{
    Task<ChildImportOutcome?> FindAsync(WorkbookScreen screen, byte[] nonceHash, DateTimeOffset now, CancellationToken ct);
    void Stage(WorkbookScreen screen, byte[] nonceHash, DateTimeOffset expiry, ChildImportOutcome outcome);
    Task PruneAsync(DateTimeOffset now, CancellationToken ct);
}

public interface ICatalogImportPreviewProtector
{
    string Protect(WorkbookScreen screen, ChildImportPreviewGrant grant);
    ChildImportPreviewGrant? Unprotect(WorkbookScreen screen, string token);
}

internal sealed class WorkbookImportPlan(bool countsComplete, IEnumerable<ImportIssue> initialIssues)
{
    internal bool CountsComplete { get; } = countsComplete;
    internal List<ImportIssue> Issues { get; } = [.. initialIssues];
    private readonly List<RowChange> _rows = [];

    internal bool Valid => CountsComplete && Issues.Count == 0;

    internal ChildImportOutcome Outcome => new(_rows.Count(row => row.Disposition == RowDisposition.Create),
        _rows.Count(row => row.Disposition == RowDisposition.Update), _rows.Count(row => row.Disposition == RowDisposition.Skip));

    internal void Skip(int row, Guid id) => _rows.Add(new(row, id, RowDisposition.Skip, null, null));
    internal void Create<T>(int row, T inputs, Action stage) => _rows.Add(new(row, null, RowDisposition.Create, inputs, stage));
    internal void Update<T>(int row, Guid id, T inputs, Action stage) => _rows.Add(new(row, id, RowDisposition.Update, inputs, stage));

    internal byte[] Digest()
    {
        // JSON frames field values, including nulls, and prevents delimiter ambiguity.
        var state = _rows.OrderBy(row => row.Row).Select(row => new { row.Row, row.Id, row.Disposition, row.Inputs });
        return System.Security.Cryptography.SHA256.HashData(System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(state));
    }

    internal void Stage()
    {
        foreach (var row in _rows.OrderBy(row => row.Row))
            row.Stage?.Invoke();
    }

    private enum RowDisposition { Create, Update, Skip }
    private sealed record RowChange(int Row, Guid? Id, RowDisposition Disposition, object? Inputs, Action? Stage);
}
