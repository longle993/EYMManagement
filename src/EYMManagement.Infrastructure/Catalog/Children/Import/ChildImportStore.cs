using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal sealed class ChildImportStore(CatalogDbContext db) : IChildImportStore, IChildImportMaintenance
{
    private readonly TimeProvider _clock = TimeProvider.System;

    public ChildImportStore(CatalogDbContext db, TimeProvider clock) : this(db) => _clock = clock;

    public async Task<IReadOnlyList<ChildVersionSnapshot>> ReadVersionsAsync(IReadOnlyList<Guid> ids, CancellationToken ct)
    {
        if (ids.Count == 0)
            return [];
        var placeholders = string.Join(", ", Enumerable.Range(0, ids.Count).Select(index => "{" + index.ToString(System.Globalization.CultureInfo.InvariantCulture) + "}"));
        var sql = "SELECT [Id], [Version], [SaintName], [SurnameAndMiddleName], [GivenName], [DateOfBirth], [ParentPhone] FROM [Children] WHERE [Id] IN (" + placeholders + ")";
        var rows = await db.Database.SqlQueryRaw<VersionRow>(sql, ids.Cast<object>().ToArray()).ToListAsync(ct);
        return rows.Select(row => new ChildVersionSnapshot(
            row.Id, row.Version, row.SaintName, row.SurnameAndMiddleName, row.GivenName, row.DateOfBirth, row.ParentPhone)).ToArray();
    }

    private sealed class VersionRow
    {
        public Guid Id { get; set; }
        public byte[] Version { get; set; } = [];
        public string? SaintName { get; set; }
        public string SurnameAndMiddleName { get; set; } = "";
        public string GivenName { get; set; } = "";
        public DateOnly DateOfBirth { get; set; }
        public string? ParentPhone { get; set; }
    }

    public async Task<ChildImportReceiptRecord?> FindReceiptAsync(byte[] nonceHash, DateTimeOffset utcNow, CancellationToken ct)
    {
        var row = await db.Set<ChildImportReceipt>().AsNoTracking()
            .Where(receipt => receipt.NonceHash == nonceHash && receipt.ExpiresAtUtc > utcNow)
            .Select(receipt => new ChildImportReceiptRecord(receipt.CreatedCount, receipt.UpdatedCount, receipt.SkippedCount))
            .FirstOrDefaultAsync(ct);
        return row;
    }

    public async Task<IReadOnlyList<TrackedChild>> LockTrackedAsync(IReadOnlyList<Guid> ids, CancellationToken ct)
    {
        if (ids.Count == 0)
            return [];
        var parameters = ids.Cast<object>().ToArray();
        var placeholders = string.Join(", ", Enumerable.Range(0, ids.Count).Select(index => "{" + index.ToString(System.Globalization.CultureInfo.InvariantCulture) + "}"));
        var sql = "SELECT * FROM [Children] WITH (UPDLOCK, HOLDLOCK) WHERE [Id] IN (" + placeholders + ")";
        var children = await db.Set<Child>().FromSqlRaw(sql, parameters).AsTracking().ToListAsync(ct);
        return children.Select(child => new TrackedChild(child, db.Entry(child).Property<byte[]>("Version").OriginalValue)).ToArray();
    }

    public void StageReceipt(byte[] nonceHash, DateTimeOffset expiresAtUtc, int created, int updated, int skipped) =>
        db.Set<ChildImportReceipt>().Add(new ChildImportReceipt
        {
            NonceHash = nonceHash,
            ExpiresAtUtc = expiresAtUtc,
            CreatedCount = created,
            UpdatedCount = updated,
            SkippedCount = skipped
        });

    public Task PruneAsync(DateTimeOffset utcNow, CancellationToken ct) =>
        db.Set<ChildImportReceipt>().Where(receipt => receipt.ExpiresAtUtc <= utcNow.AddMinutes(-5))
            .OrderBy(receipt => receipt.ExpiresAtUtc).ThenBy(receipt => receipt.NonceHash).Take(512).ExecuteDeleteAsync(ct);

    Task IChildImportMaintenance.PruneAsync(CancellationToken ct) => PruneAsync(_clock.GetUtcNow(), ct);
}
