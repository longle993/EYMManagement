using System.Security.Cryptography;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ChildImportOutcome(int Created, int Updated, int Skipped);

public sealed record ConfirmChildImportCommand(
    string TemplateId, string? Mode, bool ModeRepeated, bool MediaAccepted, string? Token, Stream? Content, byte[]? Digest)
    : IRequest<ChildImportOutcome>;

internal sealed class ConfirmChildImportHandler(
    IChildImportTemplates templates,
    IChildImportWorkbookReader reader,
    IChildImportStore store,
    IChildImportPreviewProtector protector,
    ICatalogRepository<Child> children,
    IAccessPolicyReader access,
    ICurrentActor actor,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IRequestHandler<ConfirmChildImportCommand, ChildImportOutcome>
{
    public Task<ChildImportOutcome> Handle(ConfirmChildImportCommand command, CancellationToken ct) =>
        ConfirmAsync(command, ct);

    private async Task<ChildImportOutcome> ConfirmAsync(ConfirmChildImportCommand command, CancellationToken ct)
    {
        var template = templates.Find(command.TemplateId) ?? throw new CatalogException("template_not_found");
        if (command.ModeRepeated || command.Mode is not (ChildImportModes.NonOverwrite or ChildImportModes.Overwrite))
            throw new CatalogException("invalid_excel_request");
        if (!command.MediaAccepted)
            throw new CatalogException("unsupported_workbook_media_type");
        var grant = command.Token is null ? null : protector.Unprotect(command.Token);
        if (grant is null || !Bound(grant, template, command))
            throw new CatalogException("import_preview_required");
        if (command.Digest is null || !command.Digest.AsSpan().SequenceEqual(grant.WorkbookDigest))
            throw new CatalogException("import_preview_required");
        if (grant.ExpiresAtUtc <= clock.GetUtcNow())
            throw new CatalogException("import_preview_required");

        var read = reader.Read(template, command.Content ?? Stream.Null, ct);
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var now = clock.GetUtcNow();
        if (grant.ExpiresAtUtc <= now)
            throw new CatalogException("import_preview_required");
        if (!Guid.TryParse(actor.Id, out var accountId) || !await access.HasGrantAsync(accountId, CatalogFunctions.Child, CatalogActions.Import, ct))
            throw new CatalogException("forbidden");

        await store.PruneAsync(now, ct);
        var nonceHash = SHA256.HashData(grant.Nonce);
        var replay = await store.FindReceiptAsync(nonceHash, now, ct);
        if (replay is not null)
        {
            await unitOfWork.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return new ChildImportOutcome(replay.Created, replay.Updated, replay.Skipped);
        }

        var keys = MatchedKeys(template, read);
        var locked = keys.Count == 0 ? [] : (await store.LockTrackedAsync(keys, ct)).ToArray();
        var snapshots = locked.Select(row => new ChildVersionSnapshot(
            row.Entity.Id, row.Version, row.Entity.SaintName, row.Entity.SurnameAndMiddleName, row.Entity.GivenName,
            row.Entity.DateOfBirth, row.Entity.ParentPhone)).ToArray();
        if (!ChildImportPlanner.HashState(snapshots).AsSpan().SequenceEqual(grant.StateDigest))
            throw new CatalogException("import_preview_stale");

        var versions = snapshots.ToDictionary(row => row.Id, row => row.Version);
        var stored = snapshots.ToDictionary(row => row.Id, row => new StoredChild(
            row.Id, row.SaintName, row.SurnameAndMiddleName, row.GivenName, row.DateOfBirth, row.ParentPhone));
        var plan = ChildImportPlanner.Plan(template, command.Mode!, read, versions, stored, clock);
        if (!plan.Valid)
            throw new CatalogException("import_preview_stale");

        foreach (var row in plan.CreateRows)
            children.Add(new Child(row.SaintName, row.SurnameAndMiddleName, row.GivenName, row.DateOfBirth, row.ParentPhone));
        foreach (var row in plan.UpdateRows)
        {
            var child = locked.Single(item => item.Entity.Id == row.Id).Entity;
            child.Update(row.SaintName, row.SurnameAndMiddleName, row.GivenName, row.DateOfBirth, row.ParentPhone);
            children.Update(child);
        }

        store.StageReceipt(nonceHash, grant.ExpiresAtUtc, plan.Creates, plan.Updates, plan.Skips);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new ChildImportOutcome(plan.Creates, plan.Updates, plan.Skips);
    }

    private bool Bound(ChildImportPreviewGrant grant, PublishedImportTemplate template, ConfirmChildImportCommand command) =>
        grant.ActorId == actor.Id && grant.TemplateId == template.Id && grant.Revision == template.Revision && grant.Mode == command.Mode;

    private static List<Guid> MatchedKeys(PublishedImportTemplate template, ImportReadResult read)
    {
        if (read.Sheet is null)
            return [];
        var keyColumn = template.Columns.Single(column => column.Field == ChildImportField.ChildId).Index;
        return read.Sheet.Cells
            .Where(cell => cell.Row > template.Layout.HeaderRow && cell.Column == keyColumn && cell.Kind == ImportCellKind.Text)
            .Select(cell => Guid.TryParseExact(cell.Text?.Trim(), "D", out var id) ? id : Guid.Empty)
            .Where(id => id != Guid.Empty)
            .Distinct()
            .ToList();
    }

}
