namespace EYMManagement.Application.Abstractions;

public interface IUnitOfWork
{
    Task<IWriteTransaction> BeginWriteAsync(CancellationToken ct);
    Task<IWriteTransaction> BeginRosterWriteAsync(CancellationToken ct, bool rebuild = false, Guid? yearId = null);
    Task<int> SaveChangesAsync(CancellationToken ct);
}

public interface IWriteTransaction : IAsyncDisposable
{
    Task CommitAsync(CancellationToken ct);
    Task RollbackAsync(CancellationToken ct);
}
