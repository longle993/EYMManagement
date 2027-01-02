using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record WorkbookDownload(string FileName, byte[] Content);

public sealed record ImportBlankQuery(string TemplateId) : IRequest<WorkbookDownload?>;

public interface IChildImportBlankWriter
{
    byte[] Write(PublishedImportTemplate template);
}

internal sealed class ImportBlankHandler(IChildImportTemplates templates, IChildImportBlankWriter writer)
    : IRequestHandler<ImportBlankQuery, WorkbookDownload?>
{
    public Task<WorkbookDownload?> Handle(ImportBlankQuery query, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var template = templates.Find(query.TemplateId);
        if (template is null)
            return Task.FromResult<WorkbookDownload?>(null);
        var fileName = template.Id switch
        {
            "basic" => "mau-nhap-thieu-nhi-co-ban.xlsx",
            "family-details" => "mau-nhap-thieu-nhi-thong-tin-gia-dinh.xlsx",
            _ => $"mau-nhap-thieu-nhi-{template.Id}.xlsx"
        };
        return Task.FromResult<WorkbookDownload?>(new WorkbookDownload(fileName, writer.Write(template)));
    }
}

public enum ImportCellKind
{
    Blank,
    Invalid,
    Text,
    Number,
    Boolean,
    Error,
    Formula,
    Date
}

public sealed record ImportCell(
    int Row, int Column, ImportCellKind Kind, string? Text, decimal? Number, int? StyleIndex);

public sealed record ImportSheet(IReadOnlyList<ImportCell> Cells, bool Date1904, IReadOnlyDictionary<int, int> NumberFormats);

public sealed record ImportReadIssue(string Code, string Message, int? Row, int? Column);

public sealed record ImportReadResult(bool CountsComplete, ImportSheet? Sheet, IReadOnlyList<ImportReadIssue> Issues);

public interface IChildImportWorkbookReader
{
    ImportReadResult Read(PublishedImportTemplate template, Stream package, CancellationToken ct);
}

public interface IWorkbookAdmission
{
    ValueTask<IAsyncDisposable> EnterAsync(CancellationToken ct);
}

public interface IWorkbookOperation : IAsyncDisposable
{
    CancellationToken Token { get; }
}

public interface IStagedWorkbook : IAsyncDisposable
{
    Stream Content { get; }
    byte[] Digest { get; }
    long Length { get; }
}

public interface IExportStage : IAsyncDisposable
{
    Stream Destination { get; }
    Stream Content { get; }
    long Length { get; }
    void Complete();
}

public interface IWorkbookFiles
{
    ValueTask<IWorkbookOperation> BeginAsync(CancellationToken requestAborted, CancellationToken stopping);
    ValueTask<IStagedWorkbook> CopyInputAsync(Stream body, CancellationToken ct);
    ValueTask<IExportStage> CreateOutputAsync(CancellationToken ct);
}
