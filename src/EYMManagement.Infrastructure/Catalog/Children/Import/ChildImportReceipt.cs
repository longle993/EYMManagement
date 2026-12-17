using EYMManagement.Domain.Catalog;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal sealed class ChildImportReceipt : IAuditedRecord
{
    public byte[] NonceHash { get; set; } = [];
    public DateTimeOffset ExpiresAtUtc { get; set; }
    public int CreatedCount { get; set; }
    public int UpdatedCount { get; set; }
    public int SkippedCount { get; set; }
    public CatalogStatus Status { get; set; } = CatalogStatus.Active;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
}
