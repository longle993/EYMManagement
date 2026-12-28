namespace EYMManagement.Application.Abstractions;

public interface IUnitOfWork
{
    Task<IWriteTransaction> BeginWriteAsync(CancellationToken ct);
    Task<int> SaveChangesAsync(CancellationToken ct);
}

public interface IWriteTransaction : IAsyncDisposable
{
    Task CommitAsync(CancellationToken ct);
    Task RollbackAsync(CancellationToken ct);
}
