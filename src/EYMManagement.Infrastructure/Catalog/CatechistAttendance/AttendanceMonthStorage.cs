using System.Data;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EYMManagement.Infrastructure.Catalog.CatechistAttendance;

internal sealed class AttendanceMonthStorage(CatalogDbContext db)
{
    internal const int DdlVersion = 1;
    internal sealed record RegisteredMonth(string Month, string Table, int SchemaId, int TableObjectId);
    private const string Table = "CatechistAttendance";
    internal const string DuplicateConstraint = "UQ_CatechistAttendance_CheckInSecond";
    private const string CheckInSecond =
        "DATEDIFF_BIG(SECOND, CONVERT(datetime2(7), '0001-01-01T00:00:00', 126), [CheckedInAt])";
    private const string CheckInDate = "CONVERT(date, [CheckedInAt]) = [LessonDate]";

    internal async Task<string?> FindExistingAsync(AttendanceMonth month, CancellationToken ct) =>
        (await FindExistingRegistrationAsync(month, ct))?.Table;

    internal async Task<RegisteredMonth?> FindExistingRegistrationAsync(AttendanceMonth month, CancellationToken ct)
    {
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await RequireMetadataVisibilityAsync(ct);
            if (await FindRegisteredAsync(month, ct) is { } table)
                return table;

            // Registry and SQL metadata have distinct visibility rules while the creator is committing.
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            await AcquireGateAsync(month, "Shared", ct);
            var existing = await FindRegisteredAsync(month, ct);
            if (existing is null)
                await RequireUnusedSchemaAsync(month, ct);
            await transaction.CommitAsync(ct);
            return existing;
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }

    internal async Task<string> GetOrCreateAsync(AttendanceMonth month, CancellationToken ct)
    {
        await RequireMetadataVisibilityAsync(ct);
        if (await FindRegisteredAsync(month, ct) is { } existing)
            return existing.Table;

        await AcquireGateAsync(month, "Exclusive", ct);
        if (await FindRegisteredAsync(month, ct) is { } provisioned)
            return provisioned.Table;

        await RequireUnusedSchemaAsync(month, ct);
        var table = QualifiedName(month);
        await ExecuteAsync($"CREATE SCHEMA [{month}] AUTHORIZATION [dbo]", ct);
        await ExecuteAsync($"""
            CREATE TABLE {table} (
                [Id] uniqueidentifier NOT NULL,
                [CatechistId] uniqueidentifier NOT NULL,
                [ScheduleId] uniqueidentifier NOT NULL,
                [LessonDate] date NOT NULL,
                [CheckedInAt] datetime2(7) NOT NULL,
                [CreatedAt] datetime2(7) NOT NULL,
                [UpdatedAt] datetime2(7) NOT NULL,
                [CreatedBy] nvarchar(max) NOT NULL,
                [UpdatedBy] nvarchar(max) NOT NULL,
                [CheckInSecond] AS ({CheckInSecond}) PERSISTED,
                CONSTRAINT [PK_CatechistAttendance] PRIMARY KEY ([Id]),
                CONSTRAINT [{DuplicateConstraint}] UNIQUE ([CatechistId], [ScheduleId], [LessonDate], [CheckInSecond]),
                CONSTRAINT [FK_CatechistAttendance_AttendanceReferences]
                    FOREIGN KEY ([Id], [CatechistId], [ScheduleId], [LessonDate])
                    REFERENCES [dbo].[AttendanceReferences] ([Id], [CatechistId], [ScheduleId], [LessonDate])
                    ON DELETE NO ACTION ON UPDATE NO ACTION,
                CONSTRAINT [CK_CatechistAttendance_LessonMonth] CHECK ({LessonMonth(month)}),
                CONSTRAINT [CK_CatechistAttendance_CheckInDate] CHECK ({CheckInDate})
            );
            CREATE INDEX [IX_CatechistAttendance_Page]
                ON {table} ([LessonDate] DESC, [CheckedInAt] DESC, [Id] DESC);
            """, ct);

        await using var register = Command("""
            INSERT INTO [dbo].[AttendanceMonths] ([Month], [DdlVersion], [SchemaId], [TableObjectId])
            VALUES (@month, @version, SCHEMA_ID(@month), OBJECT_ID(@table, N'U'));
            SELECT @@ROWCOUNT;
            """, MonthParameter(month), new SqlParameter("@version", SqlDbType.Int) { Value = DdlVersion },
            NameParameter("@table", table));
        if (await register.ExecuteScalarAsync(ct) is not 1)
            throw InvalidMonthStorage();
        return (await FindRegisteredAsync(month, ct))?.Table ?? throw InvalidMonthStorage();
    }

    internal SqlCommand Command(string sql, params SqlParameter[] parameters)
    {
        var command = ((SqlConnection)db.Database.GetDbConnection()).CreateCommand();
        command.CommandText = sql;
        command.Transaction = (SqlTransaction?)db.Database.CurrentTransaction?.GetDbTransaction();
        command.Parameters.AddRange(parameters);
        return command;
    }

    private async Task ExecuteAsync(string sql, CancellationToken ct)
    {
        await using var command = Command(sql);
        await command.ExecuteNonQueryAsync(ct);
    }

    private async Task RequireMetadataVisibilityAsync(CancellationToken ct)
    {
        await using var command = Command("SELECT HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'VIEW DEFINITION');");
        if (await command.ExecuteScalarAsync(ct) is not 1)
            throw InvalidMonthStorage();
    }

    private async Task RequireUnusedSchemaAsync(AttendanceMonth month, CancellationToken ct)
    {
        await using var command = Command("SELECT SCHEMA_ID(@month);", MonthParameter(month));
        if (await command.ExecuteScalarAsync(ct) is not DBNull)
            throw InvalidMonthStorage();
    }

    private async Task AcquireGateAsync(AttendanceMonth month, string mode, CancellationToken ct)
    {
        await using var command = Command("""
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock
                @Resource = @resource, @LockMode = @mode, @LockOwner = N'Transaction',
                @LockTimeout = 5000, @DbPrincipal = N'public';
            SELECT @result;
            """, new SqlParameter("@resource", SqlDbType.NVarChar, 255)
            {
                Value = $"EYMManagement.Catalog.CatechistAttendance.Month.{month}"
            }, new SqlParameter("@mode", SqlDbType.NVarChar, 32) { Value = mode });
        var result = await command.ExecuteScalarAsync(ct);
        ct.ThrowIfCancellationRequested();
        if (result is -1 or -2 or -3)
            throw new CatalogException("storage_busy");
        if (result is not int value || value < 0)
            throw InvalidMonthStorage();
    }

    private async Task<RegisteredMonth?> FindRegisteredAsync(AttendanceMonth month, CancellationToken ct)
    {
        var table = QualifiedName(month);
        int schemaId;
        int objectId;
        await using (var command = Command("""
            SELECT [DdlVersion], [SchemaId], [TableObjectId], SCHEMA_ID(@month), OBJECT_ID(@table, N'U')
            FROM [dbo].[AttendanceMonths] WHERE [Month] = @month;
            """, MonthParameter(month), NameParameter("@table", table)))
        await using (var reader = await command.ExecuteReaderAsync(ct))
        {
            if (!await reader.ReadAsync(ct))
                return null;
            if (reader.GetInt32(0) != DdlVersion || reader.IsDBNull(3) || reader.IsDBNull(4)
                || reader.GetInt32(1) != reader.GetInt32(3) || reader.GetInt32(2) != reader.GetInt32(4))
                throw InvalidMonthStorage();
            schemaId = reader.GetInt32(1);
            objectId = reader.GetInt32(2);
        }

        await ValidateShapeAsync(month, objectId, ct);
        return new(month.ToString(), table, schemaId, objectId);
    }

    private async Task ValidateShapeAsync(AttendanceMonth month, int objectId, CancellationToken ct)
    {
        await using var command = Command("""
            SELECT computed.definition, lessonMonth.definition, checkInDate.definition
            FROM sys.computed_columns computed
            JOIN sys.check_constraints lessonMonth ON lessonMonth.parent_object_id = computed.object_id
                AND lessonMonth.name = N'CK_CatechistAttendance_LessonMonth'
                AND lessonMonth.is_disabled = 0 AND lessonMonth.is_not_trusted = 0
            JOIN sys.check_constraints checkInDate ON checkInDate.parent_object_id = computed.object_id
                AND checkInDate.name = N'CK_CatechistAttendance_CheckInDate'
                AND checkInDate.is_disabled = 0 AND checkInDate.is_not_trusted = 0
            WHERE computed.object_id = @objectId AND computed.name = N'CheckInSecond'
                AND computed.is_persisted = 1 AND computed.system_type_id = TYPE_ID(N'bigint')
                AND 6 = (
                    SELECT COUNT(*) FROM sys.objects
                    WHERE schema_id = SCHEMA_ID(@month) AND is_ms_shipped = 0
                )
                AND NOT EXISTS (SELECT 1 FROM sys.triggers WHERE parent_id = @objectId)
                AND 3 = (SELECT COUNT(*) FROM sys.indexes WHERE object_id = @objectId)
                AND 10 = (SELECT COUNT(*) FROM sys.columns WHERE object_id = @objectId)
                AND NOT EXISTS (
                    SELECT expected.name, expected.type, expected.length, expected.scale
                    FROM (VALUES
                        (N'Id', N'uniqueidentifier', 16, 0),
                        (N'CatechistId', N'uniqueidentifier', 16, 0),
                        (N'ScheduleId', N'uniqueidentifier', 16, 0),
                        (N'LessonDate', N'date', 3, 0),
                        (N'CheckedInAt', N'datetime2', 8, 7),
                        (N'CreatedAt', N'datetime2', 8, 7),
                        (N'UpdatedAt', N'datetime2', 8, 7),
                        (N'CreatedBy', N'nvarchar', -1, 0),
                        (N'UpdatedBy', N'nvarchar', -1, 0)
                    ) expected(name, type, length, scale)
                    EXCEPT
                    SELECT name, TYPE_NAME(user_type_id), max_length, scale
                    FROM sys.columns
                    WHERE object_id = @objectId AND is_nullable = 0 AND is_computed = 0
                )
                AND 3 = (
                    SELECT COUNT(*)
                    FROM sys.indexes i
                    CROSS APPLY (
                        SELECT STUFF((
                            SELECT N',' + c.name + CASE WHEN ic.is_descending_key = 1 THEN N' DESC' ELSE N'' END
                            FROM sys.index_columns ic
                            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                            WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.key_ordinal > 0
                            ORDER BY ic.key_ordinal
                            FOR XML PATH(''), TYPE
                        ).value('.', 'nvarchar(max)'), 1, 1, N'') AS key_columns
                    ) indexed
                    WHERE i.object_id = @objectId AND i.is_disabled = 0 AND i.has_filter = 0 AND i.ignore_dup_key = 0
                        AND (
                            (i.name = N'PK_CatechistAttendance' AND i.is_primary_key = 1
                                AND indexed.key_columns = N'Id')
                            OR (i.name = N'UQ_CatechistAttendance_CheckInSecond' AND i.is_unique_constraint = 1
                                AND indexed.key_columns = N'CatechistId,ScheduleId,LessonDate,CheckInSecond')
                            OR (i.name = N'IX_CatechistAttendance_Page' AND i.is_unique = 0
                                AND indexed.key_columns = N'LessonDate DESC,CheckedInAt DESC,Id DESC')
                        )
                )
                AND EXISTS (
                    SELECT 1 FROM sys.foreign_keys fk
                    CROSS APPLY (
                        SELECT STUFF((
                            SELECT N',' + m.name + N':' + r.name
                            FROM sys.foreign_key_columns k
                            JOIN sys.columns m ON m.object_id = k.parent_object_id AND m.column_id = k.parent_column_id
                            JOIN sys.columns r ON r.object_id = k.referenced_object_id AND r.column_id = k.referenced_column_id
                            WHERE k.constraint_object_id = fk.object_id
                            ORDER BY k.constraint_column_id
                            FOR XML PATH(''), TYPE
                        ).value('.', 'nvarchar(max)'), 1, 1, N'') AS column_pairs
                    ) mapped
                    WHERE fk.parent_object_id = @objectId AND fk.name = N'FK_CatechistAttendance_AttendanceReferences'
                        AND fk.referenced_object_id = OBJECT_ID(N'dbo.AttendanceReferences', N'U')
                        AND fk.is_disabled = 0 AND fk.is_not_trusted = 0
                        AND fk.delete_referential_action = 0 AND fk.update_referential_action = 0
                        AND mapped.column_pairs = N'Id:Id,CatechistId:CatechistId,ScheduleId:ScheduleId,LessonDate:LessonDate'
                );
            """, new SqlParameter("@objectId", SqlDbType.Int) { Value = objectId }, MonthParameter(month));
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)
            || !MatchesDefinition(reader, 0, CheckInSecond)
            || !MatchesDefinition(reader, 1, LessonMonth(month))
            || !MatchesDefinition(reader, 2, CheckInDate))
            throw InvalidMonthStorage();
    }

    private static bool MatchesDefinition(SqlDataReader reader, int ordinal, string expected) =>
        !reader.IsDBNull(ordinal) && CanonicalDefinition(reader.GetString(ordinal)) == CanonicalDefinition(expected);

    private static string CanonicalDefinition(string value) =>
        string.Concat(value.Where(c => !char.IsWhiteSpace(c) && c is not ('[' or ']' or '(' or ')'))).ToUpperInvariant();

    private static string LessonMonth(AttendanceMonth month) => FormattableString.Invariant(
        $"DATEPART(year, [LessonDate]) = {month.Year} AND DATEPART(month, [LessonDate]) = {month.Month}");

    private static string QualifiedName(AttendanceMonth month)
    {
        if (month.Year is < 1 or > 9999 || month.Month is < 1 or > 12)
            throw InvalidMonthStorage();
        return $"[{month}].[{Table}]";
    }

    private static SqlParameter MonthParameter(AttendanceMonth month) =>
        new("@month", SqlDbType.NVarChar, 6) { Value = month.ToString() };

    private static SqlParameter NameParameter(string name, string value) =>
        new(name, SqlDbType.NVarChar, 257) { Value = value };

    private static InvalidOperationException InvalidMonthStorage() =>
        new("The attendance month storage does not match the managed format.");
}
