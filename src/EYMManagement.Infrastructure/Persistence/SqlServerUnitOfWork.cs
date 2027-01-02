using System.Data;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Access;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class SqlServerUnitOfWork(CatalogDbContext db, IAttendanceRosterStore rosters, TimeProvider clock) : IUnitOfWork
{
    private const int Deadlock = 1205;
    private const int LockTimeout = 1222;
    private const int ForeignKeyConflict = 547;
    private const int DuplicateKey = 2627;
    private const string AssignmentKey = "PK_CatechistAssignments";
    private const string AssignmentClassroomKey = "FK_CatechistAssignments_Classrooms_ClassroomId";
    private const string AssignmentCatechistKey = "FK_CatechistAssignments_Catechists_CatechistId";
    private const string EnrollmentChildYearKey = "AK_ChildEnrollments_ChildId_AcademicYearId";
    private const string EnrollmentChildKey = "FK_ChildEnrollments_Children_ChildId";
    private const string EnrollmentClassroomKey = "FK_ChildEnrollments_Classrooms_ClassroomId_AcademicYearId";
    private const string CatalogGate = "EYMManagement.Catalog.Write";
    private const string LessonScheduleGate = "EYMManagement.Catalog.LessonSchedules.Write";
    private const int DuplicateName = 51001;
    private const int DuplicateClassCode = 51002;
    public Task<IWriteTransaction> BeginWriteAsync(CancellationToken ct) =>
        BeginWriteAsync(CatalogGate, 5000, 30, ct);

    public Task<IWriteTransaction> BeginRosterWriteAsync(CancellationToken ct, bool rebuild = false, Guid? yearId = null) =>
        BeginWriteAsync(CatalogGate, 5000, 30, ct, scheduleGate: true, rebuild: rebuild, yearId: yearId);

    internal Task<IWriteTransaction> BeginLessonScheduleWriteAsync(CancellationToken ct) =>
        BeginWriteAsync(LessonScheduleGate, -1, 0, ct);

    internal Task<IWriteTransaction> BeginAttendanceScheduleWriteAsync(CancellationToken ct) =>
        BeginWriteAsync(LessonScheduleGate, -1, 0, ct, shared: true);

    private async Task<IWriteTransaction> BeginWriteAsync(
        string resource, int lockTimeout, int commandTimeout, CancellationToken ct, bool shared = false, bool scheduleGate = false,
        bool rebuild = false, Guid? yearId = null)
    {
        ct.ThrowIfCancellationRequested();
        IDbContextTransaction? transaction = null;
        try
        {
            transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            // One database-scoped gate before any lookup that decides the write.
            var result = await RequestWriterGateAsync(resource, lockTimeout, commandTimeout, shared, ct);
            if (result < 0)
                throw GateFailure(result, ct);

            if (scheduleGate)
            {
                result = await RequestWriterGateAsync(LessonScheduleGate, -1, 0, false, ct);
                if (result < 0)
                    throw GateFailure(result, ct);
            }

            return new WriteTransaction(db, transaction, rebuild ? token => RebuildRostersAsync(yearId, token) : null);
        }
        catch (Exception exception)
        {
            await ReleaseAsync(transaction);
            throw Rethrow(exception, ct);
        }
    }

    private Task RebuildRostersAsync(Guid? rosterYearId, CancellationToken ct) =>
        rosters.RebuildAsync(null, QrAttendanceWindow.ToVietnamOffset(QrAttendanceWindow.NowVietnam(clock)), ct, rosterYearId);

    public Task<int> SaveChangesAsync(CancellationToken ct) =>
        MapAsync(() => db.SaveChangesAsync(ct), ct, DatabaseName());

    private string? DatabaseName() => db.Database.GetDbConnection().Database;

    internal static async Task<T> MapAsync<T>(Func<Task<T>> operation, CancellationToken ct, string? database = null)
    {
        try
        {
            return await operation();
        }
        catch (Exception exception)
        {
            throw Rethrow(exception, ct, database);
        }
    }

    private async Task<int> RequestWriterGateAsync(
        string resource, int lockTimeout, int commandTimeout, bool shared, CancellationToken ct)
    {
        var connection = db.Database.GetDbConnection();
        await using var command = connection.CreateCommand();
        command.Transaction = db.Database.CurrentTransaction!.GetDbTransaction();
        command.CommandTimeout = commandTimeout;
        // Parameter-free batch with fixed literals: the catalog write session diagnostics are
        // always English so constraint identity can be read from the native message grammar.
        // A parameterized batch would run in sp_executesql and restore SET LANGUAGE on return.
        var lockMode = shared ? "Shared" : "Exclusive";
        command.CommandText = $"""
            SET LANGUAGE us_english;
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock
                @Resource = N'{resource}',
                @LockMode = N'{lockMode}',
                @LockOwner = N'Transaction',
                @LockTimeout = {lockTimeout},
                @DbPrincipal = N'public';
            SELECT @result;
            """;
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

        if (result is -1 or -2 or -3)
            return new CatalogException("storage_busy");

        return new InvalidOperationException("The catalog writer gate could not be acquired.");
    }

    private static Exception Rethrow(Exception exception, CancellationToken ct, string? database = null)
    {
        var mapped = Map(exception, ct, database);
        return ReferenceEquals(mapped, exception) ? exception : mapped;
    }

    private static Exception Map(Exception exception, CancellationToken ct, string? database)
    {
        if (ct.IsCancellationRequested)
            return new OperationCanceledException(ct);

        if (exception is CatalogException or OperationCanceledException)
            return exception;

        if (Walk(exception).OfType<DbUpdateConcurrencyException>().Any(IsDisappearedRow))
            return new CatalogException("resource_not_found", exception);

        foreach (var current in Walk(exception))
        {
            if (current is not SqlException sql)
                continue;

            // Each SqlError carries its own number and message; SqlException.Message concatenates them.
            foreach (SqlError error in sql.Errors)
            {
                if (error.Number is Deadlock or LockTimeout)
                    return new CatalogException("storage_busy", exception);

                if (error.Number == DuplicateName)
                    return new CatalogException("duplicate_name", exception);

                if (error.Number == DuplicateClassCode)
                    return new CatalogException("duplicate_class_code", exception);

                if (error.Number == DuplicateKey)
                {
                    var key = UniqueConstraintName(error.Message);
                    if (key == AssignmentKey
                        && HasEntry(exception, EntityState.Added, entity => entity is CatechistAssignment))
                        return new CatalogException("duplicate_assignment", exception);

                    if (key == EnrollmentChildYearKey
                        && HasEntry(exception, EntityState.Added, entity => entity is ChildEnrollment))
                        return new CatalogException("resource_in_use", exception);

                    if (key is AccountCatechistLink.PrimaryKey or AccountCatechistLink.CatechistKey
                        && HasEntry(exception, EntityState.Added, entity => entity is AccountCatechistLink))
                        return new CatalogException("account_catechist_link_conflict", exception);
                }

                if (error.Number != ForeignKeyConflict)
                    continue;

                if (IsParentReference(exception, ForeignKeyName(error.Message, database, deleting: true)))
                    return new CatalogException("resource_in_use", exception);

                var insertKey = ForeignKeyName(error.Message, database, deleting: false);
                if (insertKey is AccountCatechistLink.AccountForeignKey or AccountCatechistLink.CatechistForeignKey
                    && HasEntry(exception, EntityState.Added, entity => entity is AccountCatechistLink))
                    return new CatalogException("resource_not_found", exception);

                if (insertKey is EnrollmentChildKey or EnrollmentClassroomKey
                    && HasEntry(exception, EntityState.Added, entity => entity is ChildEnrollment))
                    return new CatalogException("resource_not_found", exception);

                if (AssignmentInsertField(exception, insertKey) is { } field)
                    return CatalogException.Validation(field, field == "classroomId"
                        ? "The classroom does not exist."
                        : "The catechist does not exist.");
            }
        }

        return exception;
    }

    private static bool IsDisappearedRow(DbUpdateConcurrencyException exception) =>
        exception.Entries.Any(entry =>
            (entry.Entity is Child or Catechist or CatechistAssignment
                && entry.State is EntityState.Modified or EntityState.Deleted)
            || (entry.Entity is Classroom or ChildEnrollment && entry.State == EntityState.Deleted));

    private static bool IsParentReference(Exception exception, string? name) =>
        name switch
        {
            AssignmentClassroomKey or EnrollmentClassroomKey =>
                HasEntry(exception, EntityState.Deleted, entity => entity is Classroom),
            EnrollmentChildKey => HasEntry(exception, EntityState.Deleted, entity => entity is Child),
            AssignmentCatechistKey or AccountCatechistLink.CatechistForeignKey or "FK_AttendanceReferences_Catechists_CatechistId" =>
                HasEntry(exception, EntityState.Deleted, entity => entity is Catechist),
            "FK_Classrooms_AcademicYears_AcademicYearId" =>
                HasEntry(exception, EntityState.Deleted, entity => entity is AcademicYear),
            "FK_Classrooms_Divisions_DivisionId" =>
                HasEntry(exception, EntityState.Deleted, entity => entity is Division),
            _ => false
        };

    private static string? AssignmentInsertField(Exception exception, string? name)
    {
        if (name is null || !HasEntry(exception, EntityState.Added, entity => entity is CatechistAssignment))
            return null;

        return name switch
        {
            AssignmentClassroomKey => "classroomId",
            AssignmentCatechistKey => "catechistId",
            _ => null
        };
    }

    private static bool HasEntry(Exception exception, EntityState state, Func<object, bool> entity) =>
        Walk(exception).OfType<DbUpdateException>().Any(update =>
            update.Entries.Any(entry => entry.State == state && entity(entry.Entity)));

    // The catalog write session runs in us_english (see RequestWriterGateAsync), so the native grammar is:
    //   2627: Violation of PRIMARY KEY|UNIQUE KEY constraint 'NAME'. Cannot insert duplicate key in object '...
    //   547:  The INSERT statement conflicted with the FOREIGN KEY constraint "NAME". The conflict occurred
    //         in database "DB", table "...   (DELETE ... REFERENCE for parent deletes)
    // Identifiers are not escaped in the text, so a legal name (up to 128 characters) can contain quotes
    // and the whole delimiter. The name is accepted only when the full boundary occurs exactly once
    // within the first 128 characters after the fixed prefix; anything else is treated as unknown.
    private const int MaxIdentifierLength = 128;

    internal static string? UniqueConstraintName(string message)
    {
        const string boundary = "'. Cannot insert duplicate key in object '";
        return NameBefore(message, "Violation of PRIMARY KEY constraint '", boundary)
            ?? NameBefore(message, "Violation of UNIQUE KEY constraint '", boundary);
    }

    internal static string? ForeignKeyName(string message, string? database, bool deleting)
    {
        if (string.IsNullOrEmpty(database))
            return null;

        var boundary = "\". The conflict occurred in database \"" + database + "\", table \"";
        return deleting
            ? NameBefore(message, "The DELETE statement conflicted with the REFERENCE constraint \"", boundary)
            : NameBefore(message, "The INSERT statement conflicted with the FOREIGN KEY constraint \"", boundary);
    }

    private static string? NameBefore(string message, string prefix, string boundary)
    {
        if (!message.StartsWith(prefix, StringComparison.Ordinal))
            return null;

        var rest = message.AsSpan(prefix.Length);
        var found = -1;
        var from = 0;
        while (from <= rest.Length - boundary.Length)
        {
            var offset = rest[from..].IndexOf(boundary.AsSpan(), StringComparison.Ordinal);
            if (offset < 0)
                break;

            var index = from + offset;
            if (index > MaxIdentifierLength)
                break;

            if (found >= 0)
                return null; // ambiguous: more than one candidate boundary inside the identifier span

            found = index;
            from = index + 1;
        }

        return found > 0 ? rest[..found].ToString() : null;
    }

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

    private sealed class WriteTransaction(CatalogDbContext db, IDbContextTransaction transaction,
        Func<CancellationToken, Task>? beforeCommit) : IWriteTransaction
    {
        private bool committed;

        public async Task CommitAsync(CancellationToken ct)
        {
            try
            {
                ct.ThrowIfCancellationRequested();
                if (beforeCommit is not null)
                    await beforeCommit(ct);
                await transaction.CommitAsync(ct);
                committed = true;
            }
            catch (Exception exception)
            {
                throw Rethrow(exception, ct);
            }
        }

        public Task RollbackAsync(CancellationToken ct) =>
            transaction.RollbackAsync(ct);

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
