using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class SqliteUnitOfWork(CatalogDbContext db) : IUnitOfWork
{
    private const int SqliteBusy = 5;
    private const int SqliteLocked = 6;
    private const int SqliteConstraintForeignKey = 787;
    private const int SqliteConstraintTrigger = 1811;
    private const int SqliteConstraintUnique = 2067;

    public Task<IWriteTransaction> BeginWriteAsync(CancellationToken ct) =>
        MapBusyAsync(async () =>
        {
            ct.ThrowIfCancellationRequested();
            await db.Database.OpenConnectionAsync(ct);

            SqliteTransaction? transaction = null;
            try
            {
                ct.ThrowIfCancellationRequested();
                // Reserve the database's write lock before any checks that determine the write.
                transaction = ((SqliteConnection)db.Database.GetDbConnection()).BeginTransaction(deferred: false);
                ct.ThrowIfCancellationRequested();
                var enlisted = await db.Database.UseTransactionAsync(transaction, ct);
                return (IWriteTransaction)new WriteTransaction(db, enlisted!, transaction);
            }
            catch
            {
                try
                {
                    if (transaction is not null)
                        await transaction.DisposeAsync();
                }
                finally
                {
                    await db.Database.CloseConnectionAsync();
                }

                throw;
            }
        }, ct);

    public Task<int> SaveChangesAsync(CancellationToken ct) => MapBusyAsync(async () =>
    {
        try
        {
            return await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception) when (exception.InnerException is SqliteException)
        {
            var sqlite = (SqliteException)exception.InnerException;
            if (IsBusy(sqlite))
                throw;

            var code = GetConflictCode(exception, sqlite);
            if (code is null)
                throw;

            throw new CatalogException(code, exception);
        }
    }, ct);

    private static string? GetConflictCode(DbUpdateException exception, SqliteException sqlite)
    {
        if (sqlite.SqliteExtendedErrorCode == SqliteConstraintUnique)
        {
            if (sqlite.Message.Contains("UNIQUE constraint failed: AcademicYears.NameKey'", StringComparison.Ordinal) ||
                sqlite.Message.Contains("UNIQUE constraint failed: Divisions.NameKey'", StringComparison.Ordinal))
                return "duplicate_name";

            if (sqlite.Message.Contains("UNIQUE constraint failed: Classrooms.AcademicYearId, Classrooms.ClassCodeKey'",
                StringComparison.Ordinal))
                return "duplicate_class_code";
        }

        // SQLite implements RESTRICT with an internal trigger.
        if (sqlite.SqliteExtendedErrorCode is SqliteConstraintForeignKey or SqliteConstraintTrigger &&
            sqlite.Message.Contains("FOREIGN KEY constraint failed", StringComparison.Ordinal) &&
            exception.Entries.Any(entry => entry.State == EntityState.Deleted && entry.Entity is AcademicYear or Division))
            return "resource_in_use";

        return null;
    }

    internal static async Task<T> MapBusyAsync<T>(Func<Task<T>> operation, CancellationToken ct)
    {
        try
        {
            return await operation();
        }
        catch (SqliteException exception) when (IsBusy(exception))
        {
            ct.ThrowIfCancellationRequested();
            throw new CatalogException("storage_busy", exception);
        }
        catch (DbUpdateException exception) when (exception.InnerException is SqliteException sqlite && IsBusy(sqlite))
        {
            ct.ThrowIfCancellationRequested();
            throw new CatalogException("storage_busy", exception);
        }
    }

    private static bool IsBusy(SqliteException exception) => exception.SqliteErrorCode is SqliteBusy or SqliteLocked;

    private sealed class WriteTransaction(CatalogDbContext db, IDbContextTransaction enlisted, SqliteTransaction transaction)
        : IWriteTransaction
    {
        private bool committed;

        public async Task CommitAsync(CancellationToken ct)
        {
            try
            {
                ct.ThrowIfCancellationRequested();
                await enlisted.CommitAsync(ct);
                committed = true;
            }
            catch (SqliteException exception) when (IsBusy(exception))
            {
                ct.ThrowIfCancellationRequested();
                throw new CatalogException("storage_busy", exception);
            }
        }

        public async ValueTask DisposeAsync()
        {
            try
            {
                await enlisted.DisposeAsync();
            }
            finally
            {
                try
                {
                    await transaction.DisposeAsync();
                }
                finally
                {
                    await db.Database.CloseConnectionAsync();
                    if (!committed)
                        db.ChangeTracker.Clear();
                }
            }
        }
    }
}
