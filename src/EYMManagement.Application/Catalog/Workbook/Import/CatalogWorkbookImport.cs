using System.Security.Cryptography;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;

namespace EYMManagement.Application.Catalog;

internal sealed class CatalogWorkbookImport(
    ICatalogWorkbookTemplates templates,
    ICatalogWorkbookSheetReader reader,
    ICatalogImportPreviewProtector protector,
    ICatechistWorkbookImportStore catechistStore,
    IClassroomWorkbookImportStore classroomStore,
    ICatalogRepository<Domain.Catalog.Catechist> catechists,
    ICatalogRepository<Domain.Catalog.Classroom> classrooms,
    ICatalogImportReceipts receipts,
    IAccessPolicyReader access,
    ICurrentActor actor,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : ICatalogWorkbookImport
{
    public async Task<ChildImportPreviewResult> PreviewAsync(WorkbookScreen screen, string templateId, string? report,
        string? mode, bool reportRepeated, bool modeRepeated, bool validMedia, Stream? content, byte[]? digest,
        CancellationToken ct)
    {
        var template = GetTemplate(screen, templateId);
        if (reportRepeated || modeRepeated || report is not ("summary-only" or "detailed"))
            throw new CatalogException("invalid_excel_request");
        mode ??= template.DefaultMode;
        if (mode is null || !template.AllowedModes.Contains(mode, StringComparer.Ordinal))
            throw new CatalogException("invalid_excel_request");

        if (!validMedia)
        {
            var rejected = new WorkbookImportPlan(false,
                [new("unsupported_workbook_media_type", "The workbook media type is not supported.", null, null)]);
            return BuildReport(template, mode, 415, report, rejected, null, null);
        }

        var input = new WorkbookImportKeys(template, reader.Read(template, content ?? Stream.Null, ct));
        var plan = await Plan(screen, input, mode, forUpdate: false, ct);
        if (!plan.Valid)
            return BuildReport(template, mode, 422, report, plan, null, null);

        var expires = clock.GetUtcNow().AddMinutes(15);
        var token = protector.Protect(screen, new ChildImportPreviewGrant(actor.Id, template.Id, template.Revision, mode,
            digest ?? throw new InvalidOperationException("A staged workbook digest is required."),
            plan.Digest(), expires, RandomNumberGenerator.GetBytes(16)));
        return BuildReport(template, mode, 200, report, plan, token, expires);
    }

    public async Task<ChildImportOutcome> ConfirmAsync(WorkbookScreen screen, string templateId, string? mode,
        bool modeRepeated, bool validMedia, string? token, Stream? content, byte[]? digest, CancellationToken ct)
    {
        var template = GetTemplate(screen, templateId);
        if (modeRepeated || mode is not (ChildImportModes.NonOverwrite or ChildImportModes.Overwrite))
            throw new CatalogException("invalid_excel_request");
        if (!validMedia)
            throw new CatalogException("unsupported_workbook_media_type");

        var proof = token is null ? null : protector.Unprotect(screen, token);
        if (proof is null || proof.ActorId != actor.Id || proof.TemplateId != template.Id ||
            proof.Revision != template.Revision || proof.Mode != mode || digest is null ||
            !digest.AsSpan().SequenceEqual(proof.WorkbookDigest) || proof.ExpiresAtUtc <= clock.GetUtcNow())
            throw new CatalogException("import_preview_required");

        var input = new WorkbookImportKeys(template, reader.Read(template, content ?? Stream.Null, ct));
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true);
        var now = clock.GetUtcNow();
        if (proof.ExpiresAtUtc <= now)
            throw new CatalogException("import_preview_required");

        var function = screen == WorkbookScreen.Catechists ? CatalogFunctions.Catechist : CatalogFunctions.Class;
        if (!Guid.TryParse(actor.Id, out var id) || !await access.HasGrantAsync(id, function, CatalogActions.Import, ct))
            throw new CatalogException("forbidden");

        var nonceHash = SHA256.HashData(proof.Nonce);
        var replay = await receipts.FindAsync(screen, nonceHash, now, ct);
        if (replay is not null)
            return replay;

        await receipts.PruneAsync(now, ct);
        var plan = await Plan(screen, input, mode, forUpdate: true, ct);
        if (!plan.Valid || !plan.Digest().AsSpan().SequenceEqual(proof.StateDigest))
            throw new CatalogException("import_preview_stale");

        plan.Stage();
        var outcome = plan.Outcome;
        receipts.Stage(screen, nonceHash, proof.ExpiresAtUtc, outcome);
        try
        {
            await unitOfWork.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch (CatalogException error) when (error.Code is "duplicate_class_code" or "resource_not_found")
        {
            throw new CatalogException("import_preview_stale", error);
        }
        return outcome;
    }

    private CatalogWorkbookTemplate GetTemplate(WorkbookScreen screen, string templateId) =>
        templates.Find(screen, import: true, templateId) ?? throw new CatalogException("template_not_found");

    private Task<WorkbookImportPlan> Plan(WorkbookScreen screen, WorkbookImportKeys input, string mode, bool forUpdate, CancellationToken ct) =>
        screen switch
        {
            WorkbookScreen.Catechists => new CatechistWorkbookImportPlanner(catechistStore, catechists, clock)
                .PlanAsync(input, mode, forUpdate, ct),
            WorkbookScreen.Classrooms => new ClassroomWorkbookImportPlanner(classroomStore, classrooms)
                .PlanAsync(input, mode, forUpdate, ct),
            _ => throw new ArgumentOutOfRangeException(nameof(screen))
        };

    private static ChildImportPreviewResult BuildReport(CatalogWorkbookTemplate template, string mode, int status, string report,
        WorkbookImportPlan plan, string? token, DateTimeOffset? expires)
    {
        var counts = plan.CountsComplete ? plan.Outcome : new ChildImportOutcome(0, 0, 0);
        var issues = report == "detailed" ? plan.Issues.OrderBy(issue => issue.Row).ThenBy(issue => issue.Column)
            .ThenBy(issue => issue.Code, StringComparer.Ordinal)
            .Select(issue => new ChildImportIssue(issue.Code, issue.Message, issue.Row, ExcelColumn(issue.Column))).ToArray() : null;
        return new(status, new ChildImportPreviewReport(plan.Valid, template.Revision, mode,
            new ChildImportPreviewSummary(counts.Created, counts.Updated, counts.Skipped, plan.Issues.Count, plan.CountsComplete),
            issues, token, expires));
    }

    private static string? ExcelColumn(int? column)
    {
        if (column is not > 0)
            return null;
        var index = column.Value;
        var text = "";
        while (index > 0)
        {
            index--;
            text = (char)('A' + index % 26) + text;
            index /= 26;
        }
        return text;
    }
}
