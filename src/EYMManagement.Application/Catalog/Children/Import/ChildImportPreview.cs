using System.Security.Cryptography;
using System.Text.Json.Serialization;
using EYMManagement.Application.Abstractions;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ChildImportPreviewSummary(int Creates, int Updates, int Skips, int Errors, bool CountsComplete);

public sealed record ChildImportIssue(string Code, string Message, int? Row, string? Column);

public sealed record ChildImportPreviewReport(
    bool Valid,
    string TemplateRevision,
    string Mode,
    ChildImportPreviewSummary Summary,
    IReadOnlyList<ChildImportIssue>? Errors,
    string? PreviewToken,
    DateTimeOffset? ExpiresAtUtc);

public sealed record ChildImportPreviewResult(int StatusCode, ChildImportPreviewReport Report);

public sealed record PreviewChildImportCommand(
    string TemplateId, string? Report, string? Mode, bool ReportRepeated, bool ModeRepeated,
    bool MediaAccepted, Stream? Content, byte[]? Digest)
    : IRequest<ChildImportPreviewResult>;

internal sealed class PreviewChildImportHandler(
    IChildImportTemplates templates,
    IChildImportWorkbookReader reader,
    IChildImportStore store,
    IChildImportPreviewProtector protector,
    ICurrentActor actor,
    TimeProvider clock) : IRequestHandler<PreviewChildImportCommand, ChildImportPreviewResult>
{
    public Task<ChildImportPreviewResult> Handle(PreviewChildImportCommand command, CancellationToken ct) =>
        PreviewAsync(command, ct);

    private async Task<ChildImportPreviewResult> PreviewAsync(PreviewChildImportCommand command, CancellationToken ct)
    {
        var template = templates.Find(command.TemplateId) ?? throw new CatalogException("template_not_found");
        if (!TryMode(template, command, out var mode))
            throw new CatalogException("invalid_excel_request");
        if (!command.MediaAccepted)
            return Report(template, mode, 415, false, 0, 0, 0, [MediaIssue()], detailed: command.Report == "detailed", null, null);

        var read = reader.Read(template, command.Content ?? Stream.Null, ct);
        var keys = CandidateKeys(template, read);
        var snapshots = keys.Count == 0 ? [] : await store.ReadVersionsAsync(keys, ct);
        var versions = snapshots.ToDictionary(row => row.Id, row => row.Version);
        var stored = snapshots.ToDictionary(row => row.Id, row => new StoredChild(
            row.Id, row.SaintName, row.SurnameAndMiddleName, row.GivenName, row.DateOfBirth, row.ParentPhone));
        var plan = ChildImportPlanner.Plan(template, mode, read, versions, stored, clock);
        string? token = null;
        DateTimeOffset? expires = null;
        if (plan.Valid)
        {
            expires = clock.GetUtcNow().AddMinutes(15);
            var matched = plan.MatchedIds.Select(id => snapshots.Single(row => row.Id == id)).ToArray();
            token = protector.Protect(new ChildImportPreviewGrant(
                actor.Id, template.Id, template.Revision, mode, command.Digest ?? [],
                ChildImportPlanner.HashState(matched), expires.Value, RandomNumberGenerator.GetBytes(16)));
        }

        var detailed = command.Report == "detailed";
        return Report(template, mode, plan.Valid ? 200 : 422, plan.CountsComplete, plan.Creates, plan.Updates, plan.Skips,
            plan.Issues, detailed, token, expires);
    }

    private static bool TryMode(PublishedImportTemplate template, PreviewChildImportCommand command, out string mode)
    {
        mode = template.DefaultMode;
        if (command.ReportRepeated || command.ModeRepeated || command.Report is not ("summary-only" or "detailed"))
            return false;
        if (command.Mode is null)
            return true;
        if (!ChildImportModes.All.Contains(command.Mode) || !template.AllowedModes.Contains(command.Mode))
            return false;
        mode = command.Mode;
        return true;
    }

    private static List<Guid> CandidateKeys(PublishedImportTemplate template, ImportReadResult read)
    {
        if (read.Sheet is null)
            return [];
        var keyColumn = template.Columns.Single(column => column.Field == ChildImportField.ChildId).Index;
        var ids = new List<Guid>();
        foreach (var cell in read.Sheet.Cells.Where(cell => cell.Row > template.Layout.HeaderRow && cell.Column == keyColumn))
        {
            if (cell.Kind == ImportCellKind.Text && Guid.TryParseExact(cell.Text?.Trim(), "D", out var id))
                ids.Add(id);
        }

        return ids.Distinct().ToList();
    }

    private static ChildImportPreviewResult Report(
        PublishedImportTemplate template, string mode, int status, bool complete, int creates, int updates, int skips,
        IReadOnlyList<ImportIssue> issues, bool detailed, string? token, DateTimeOffset? expires) =>
        new(status, new ChildImportPreviewReport(
            issues.Count == 0 && complete, template.Revision, mode,
            new ChildImportPreviewSummary(complete ? creates : 0, complete ? updates : 0, complete ? skips : 0, issues.Count, complete),
            detailed ? issues.Select(issue => new ChildImportIssue(issue.Code, issue.Message, issue.Row, ColumnName(issue.Column))).ToArray() : null,
            token, expires));

    private static ImportIssue MediaIssue() =>
        new("unsupported_workbook_media_type", "The workbook media type is not supported.", null, null);

    private static string? ColumnName(int? column)
    {
        if (column is not int index || index <= 0)
            return null;
        var name = "";
        while (index > 0)
        {
            index--;
            name = (char)('A' + index % 26) + name;
            index /= 26;
        }

        return name;
    }
}

public static class ChildImportJson
{
    public static readonly System.Text.Json.JsonSerializerOptions Options = new(System.Text.Json.JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };
}
