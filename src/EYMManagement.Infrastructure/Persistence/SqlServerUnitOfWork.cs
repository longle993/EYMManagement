using System.Data;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class SqlServerUnitOfWork(CatalogDbContext db) : IUnitOfWork
{
    private const int Deadlock = 1205;
    private const int LockTimeout = 1222;
    private const int ForeignKeyConflict = 547;
    private const int DuplicateName = 51001;
    private const int DuplicateClassCode = 51002;
    private const string WriterGate = "EYMManagement.Catalog.Write";

    public async Task<IWriteTransaction> BeginWriteAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        IDbContextTransaction? transaction = null;
        try
        {
            transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            // One database-scoped gate before any lookup that decides the write.
            var result = await RequestWriterGateAsync(ct);
            if (result < 0)
                throw GateFailure(result, ct);

            return new WriteTransaction(db, transaction);
        }
        catch (Exception exception)
        {
            await ReleaseAsync(transaction);
            throw Rethrow(exception, ct);
        }
    }

    public Task<int> SaveChangesAsync(CancellationToken ct) =>
        MapAsync(() => db.SaveChangesAsync(ct), ct);

    internal static async Task<T> MapAsync<T>(Func<Task<T>> operation, CancellationToken ct)
    {
        try
        {
            return await operation();
        }
        catch (Exception exception)
        {
            throw Rethrow(exception, ct);
        }
    }

    private async Task<int> RequestWriterGateAsync(CancellationToken ct)
    {
        var connection = db.Database.GetDbConnection();
        await using var command = connection.CreateCommand();
        command.Transaction = db.Database.CurrentTransaction!.GetDbTransaction();
        command.CommandTimeout = 30;
        command.CommandText = """
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock
                @Resource = @resource,
                @LockMode = N'Exclusive',
                @LockOwner = N'Transaction',
                @LockTimeout = 5000,
                @DbPrincipal = N'public';
            SELECT @result;
            """;
        var resource = command.CreateParameter();
        resource.ParameterName = "@resource";
        resource.Value = WriterGate;
        command.Parameters.Add(resource);
        var scalar = await command.ExecuteScalarAsync(ct);
        return scalar is null or DBNull ? -999 : Convert.ToInt32(scalar);
    }

    private async Task ReleaseAsync(IDbContextTransaction? transaction)
    {
        if (transaction is not null)
        {
            try
            {
                await transaction.RollbackAsync(CancellationToken.None);
            }
            catch (Exception)
            {
                // The provider may already have aborted the transaction.
            }

            await transaction.DisposeAsync();
        }

        if (db.Database.GetDbConnection().State == ConnectionState.Open)
            await db.Database.CloseConnectionAsync();

        db.ChangeTracker.Clear();
    }

    private static Exception GateFailure(int result, CancellationToken ct)
    {
        if (ct.IsCancellationRequested)
            return new OperationCanceledException(ct);

        if (result is -1 or -3)
            return new CatalogException("storage_busy");

        return new InvalidOperationException("The catalog writer gate could not be acquired.");
    }

    private static Exception Rethrow(Exception exception, CancellationToken ct)
    {
        var mapped = Map(exception, ct);
        return ReferenceEquals(mapped, exception) ? exception : mapped;
    }

    private static Exception Map(Exception exception, CancellationToken ct)
    {
        if (ct.IsCancellationRequested)
            return new OperationCanceledException(ct);

        if (exception is CatalogException or OperationCanceledException)
            return exception;

        foreach (var current in Walk(exception))
        {
            if (current is not SqlException sql)
                continue;

            if (sql.Number is Deadlock or LockTimeout)
                return new CatalogException("storage_busy", exception);

            if (sql.Number == DuplicateName)
                return new CatalogException("duplicate_name", exception);

            if (sql.Number == DuplicateClassCode)
                return new CatalogException("duplicate_class_code", exception);

            if (sql.Number == ForeignKeyConflict && IsParentClassroomReference(exception, sql))
                return new CatalogException("resource_in_use", exception);
        }

        return exception;
    }

    private static bool IsParentClassroomReference(Exception exception, SqlException sql) =>
        (sql.Message.Contains("FK_Classrooms_AcademicYears_AcademicYearId", StringComparison.Ordinal) ||
         sql.Message.Contains("FK_Classrooms_Divisions_DivisionId", StringComparison.Ordinal)) &&
        Walk(exception).OfType<DbUpdateException>().Any(update => update.Entries.Any(entry =>
            entry.State == EntityState.Deleted && entry.Entity is AcademicYear or Division));

    private static IEnumerable<Exception> Walk(Exception exception)
    {
        var seen = new HashSet<Exception>();
        var pending = new Stack<Exception>();
        pending.Push(exception);
        while (pending.Count > 0)
        {
            var current = pending.Pop();
            if (!seen.Add(current))
                continue;

            yield return current;
            if (current is AggregateException aggregate)
            {
                for (var index = aggregate.InnerExceptions.Count - 1; index >= 0; index--)
                    pending.Push(aggregate.InnerExceptions[index]);
            }
            else if (current.InnerException is not null)
            {
                pending.Push(current.InnerException);
            }
        }
    }

    private sealed class WriteTransaction(CatalogDbContext db, IDbContextTransaction transaction) : IWriteTransaction
    {
        private bool committed;

        public async Task CommitAsync(CancellationToken ct)
        {
            try
            {
                ct.ThrowIfCancellationRequested();
                await transaction.CommitAsync(ct);
                committed = true;
            }
            catch (Exception exception)
            {
                throw Rethrow(exception, ct);
            }
        }

        public async ValueTask DisposeAsync()
        {
            try
            {
                await transaction.DisposeAsync();
            }
            finally
            {
                if (db.Database.GetDbConnection().State == ConnectionState.Open)
                    await db.Database.CloseConnectionAsync();

                if (!committed)
                    db.ChangeTracker.Clear();
            }
        }
    }
}
