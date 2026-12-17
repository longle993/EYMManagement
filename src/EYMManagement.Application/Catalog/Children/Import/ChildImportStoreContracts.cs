namespace EYMManagement.Application.Catalog;

public sealed record ChildVersionSnapshot(
    Guid Id,
    byte[] Version,
    string? SaintName,
    string SurnameAndMiddleName,
    string GivenName,
    DateOnly DateOfBirth,
    string? ParentPhone);

public sealed record ChildImportReceiptRecord(int Created, int Updated, int Skipped);

public sealed record TrackedChild(EYMManagement.Domain.Catalog.Child Entity, byte[] Version);

public interface IChildImportStore
{
    Task<IReadOnlyList<ChildVersionSnapshot>> ReadVersionsAsync(IReadOnlyList<Guid> ids, CancellationToken ct);
    Task<ChildImportReceiptRecord?> FindReceiptAsync(byte[] nonceHash, DateTimeOffset utcNow, CancellationToken ct);
    Task<IReadOnlyList<TrackedChild>> LockTrackedAsync(IReadOnlyList<Guid> ids, CancellationToken ct);
    void StageReceipt(byte[] nonceHash, DateTimeOffset expiresAtUtc, int created, int updated, int skipped);
    Task PruneAsync(DateTimeOffset utcNow, CancellationToken ct);
}

public interface IChildImportMaintenance
{
    Task PruneAsync(CancellationToken ct);
}
