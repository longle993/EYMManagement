using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Workbook.Import;

internal sealed class CatalogImportReceipt
{
    public WorkbookScreen Screen { get; init; }
    public byte[] NonceHash { get; init; } = [];
    public DateTimeOffset ExpiresAtUtc { get; init; }
    public int CreatedCount { get; init; }
    public int UpdatedCount { get; init; }
    public int SkippedCount { get; init; }
}

internal sealed class CatalogImportReceiptStore(CatalogDbContext db) : ICatalogImportReceipts
{
    public Task<ChildImportOutcome?> FindAsync(WorkbookScreen screen, byte[] nonceHash, DateTimeOffset now,
        CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => db.Set<CatalogImportReceipt>().AsNoTracking()
            .Where(receipt => receipt.Screen == screen && receipt.NonceHash == nonceHash && receipt.ExpiresAtUtc > now)
            .Select(receipt => new ChildImportOutcome(receipt.CreatedCount, receipt.UpdatedCount, receipt.SkippedCount))
            .SingleOrDefaultAsync(ct), ct);

    public void Stage(WorkbookScreen screen, byte[] nonceHash, DateTimeOffset expiry, ChildImportOutcome outcome) =>
        db.Set<CatalogImportReceipt>().Add(new CatalogImportReceipt
        {
            Screen = screen,
            NonceHash = nonceHash,
            ExpiresAtUtc = expiry,
            CreatedCount = outcome.Created,
            UpdatedCount = outcome.Updated,
            SkippedCount = outcome.Skipped
        });

    public Task PruneAsync(DateTimeOffset now, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => db.Database.ExecuteSqlInterpolatedAsync($"""
            WITH expired AS
            (
                SELECT TOP (512) *
                FROM dbo.CatalogImportReceipts
                WHERE ExpiresAtUtc <= {now.AddMinutes(-5)}
                ORDER BY ExpiresAtUtc, Screen, NonceHash
            )
            DELETE FROM expired
            """, ct), ct);
}
