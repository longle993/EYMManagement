using System.Data;
using System.Security.Cryptography;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.CatechistAttendance;

internal sealed class SqlCatechistAttendanceStore(
    CatalogDbContext db,
    SqlServerUnitOfWork unitOfWork,
    TimeProvider clock,
    ICurrentActor actor,
    IAccessPolicyReader policy)
    : ICatechistAttendanceStore, ICatechistAttendanceReferences, IQrAttendanceStore
{
    private const string RecordColumns = "[Id], [CatechistId], [ScheduleId], [LessonDate], [CheckedInAt]";
    private readonly AttendanceMonthStorage storage = new(db);

    public Task<CatechistAttendanceDto> CreateAsync(CatechistAttendanceCreate create, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            await using var transaction = await unitOfWork.BeginAttendanceScheduleWriteAsync(ct);
            await ConfigureWriteSessionAsync(ct);
            if (!await LockCatechistAsync(create.CatechistId, ct))
                throw MissingCatechist();
            await RequireLessonAsync(create.ScheduleId, create.LessonDate, ct);

            var utcNow = clock.GetUtcNow();
            AttendanceTimeRules.Validate(create.LessonDate, create.CheckedInAt, utcNow);
            var month = AttendanceMonth.FromDate(create.LessonDate);
            var table = await storage.GetOrCreateAsync(month, ct);
            var id = await InsertAttendancePairAsync(table, create, utcNow, ct);
            await transaction.CommitAsync(ct);
            return new CatechistAttendanceDto(id, month.ToString(), create.CatechistId, create.ScheduleId,
                create.LessonDate, create.CheckedInAt);
        }, ct);

    public Task<QrAttendanceReceipt> ScanAsync(QrLessonKey lesson, QrToken token, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            if (!Guid.TryParse(actor.Id, out var actorAccountId))
                throw new CatalogException("forbidden");

            await using var transaction = await unitOfWork.BeginAttendanceScheduleWriteAsync(ct);
            await ConfigureWriteSessionAsync(ct);

            var candidateId = await FindCatechistByDigestAsync(token.Digest, ct)
                ?? throw new CatalogException("qr_code_unusable");

            if (!await LockCatechistAsync(candidateId, ct))
                throw new CatalogException("qr_code_unusable");

            var displayName = await VerifyCurrentDigestAndNameAsync(candidateId, token.Digest, ct)
                ?? throw new CatalogException("qr_code_unusable");

            var occurrence = await ReadOccurrenceForScanAsync(lesson, ct)
                ?? throw new CatalogException("qr_lesson_unavailable");

            QrAttendanceWindow.EnsureOpen(QrAttendanceWindow.Evaluate(
                lesson.LessonDate, occurrence.StartTime, occurrence.EndTime,
                occurrence.EarlyMinutes, occurrence.LateMinutes, QrAttendanceWindow.NowVietnam(clock), out _));

            if (await HasLessonAttendanceAsync(candidateId, lesson, ct))
                throw new CatalogException("qr_already_checked_in");

            var month = AttendanceMonth.FromDate(lesson.LessonDate);
            var table = await storage.GetOrCreateAsync(month, ct);

            if (!await policy.HasGrantAsync(actorAccountId, CatalogFunctions.QrAttendance, CatalogActions.Scan, ct))
                throw new CatalogException("forbidden");

            var utcNow = clock.GetUtcNow();
            var vietnamNow = QrAttendanceWindow.FromUtcToVietnam(utcNow);
            QrAttendanceWindow.EnsureOpen(QrAttendanceWindow.Evaluate(
                lesson.LessonDate, occurrence.StartTime, occurrence.EndTime,
                occurrence.EarlyMinutes, occurrence.LateMinutes, vietnamNow, out _));

            var create = new CatechistAttendanceCreate(candidateId, lesson.ScheduleId, lesson.LessonDate, vietnamNow);
            await InsertAttendancePairAsync(table, create, utcNow, ct);

            QrAttendanceWindow.EnsureOpen(QrAttendanceWindow.Evaluate(
                lesson.LessonDate, occurrence.StartTime, occurrence.EndTime,
                occurrence.EarlyMinutes, occurrence.LateMinutes, QrAttendanceWindow.NowVietnam(clock), out _));

            try
            {
                await transaction.CommitAsync(ct);
            }
            catch (Exception error) when (!ct.IsCancellationRequested && error is not CatalogException)
            {
                throw new CatalogException("qr_write_unconfirmed", error);
            }

            return new QrAttendanceReceipt(displayName, QrAttendanceWindow.ToVietnamOffset(vietnamNow));
        }, ct);

    public Task<CatechistAttendanceDto> UpdateAsync(
        AttendanceMonth month, Guid id, DateTime checkedInAt, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var table = await storage.FindExistingAsync(month, ct);
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            await ConfigureWriteSessionAsync(ct);

            var record = table is null ? null : await ReadRecordAsync(table, month, id, forUpdate: true, ct);
            if (record is null)
                throw await MissingRecordAsync(month, id, ct);

            var utcNow = clock.GetUtcNow();
            AttendanceTimeRules.Validate(record.LessonDate, checkedInAt, utcNow);

            await using var update = storage.Command($"""
                UPDATE {table}
                SET [CheckedInAt] = @checkedInAt, [UpdatedAt] = @utcNow, [UpdatedBy] = @actor
                WHERE [Id] = @id;
                SELECT @@ROWCOUNT;
                """, GuidParameter("@id", id), TimestampParameter("@checkedInAt", checkedInAt),
                TimestampParameter("@utcNow", utcNow.UtcDateTime), ActorParameter(actor.Id));
            await WriteOneAsync(update, mapAttendanceDuplicate: true, ct);
            await transaction.CommitAsync(ct);
            return record with { CheckedInAt = checkedInAt };
        }, ct);

    public async Task DeleteAsync(AttendanceMonth month, Guid id, CancellationToken ct) =>
        await SqlServerUnitOfWork.MapAsync(async () =>
        {
            var table = await storage.FindExistingAsync(month, ct);
            await using var transaction = await unitOfWork.BeginAttendanceScheduleWriteAsync(ct);
            await ConfigureWriteSessionAsync(ct);
            var reference = await ReadReferenceAsync(id, forUpdate: false, ct);
            if (reference is null || !month.Contains(reference.LessonDate))
                throw await CheckMissingPairAsync(table, month, id, ct);
            if (table is null)
                throw InvalidReference();

            var parentExists = await LockCatechistAsync(reference.CatechistId, ct);
            var locked = await ReadReferenceAsync(id, forUpdate: true, ct);
            if (locked is null)
                throw await CheckMissingPairAsync(table, month, id, ct);
            if (!parentExists || locked != reference)
                throw InvalidReference();

            await using (var deleteMonthly = storage.Command($"""
                DELETE FROM {table} WHERE [Id] = @id;
                SELECT @@ROWCOUNT;
                """, GuidParameter("@id", id)))
                await WriteOneAsync(deleteMonthly, mapAttendanceDuplicate: false, ct);
            await using (var deleteReference = storage.Command("""
                DELETE FROM [dbo].[AttendanceReferences] WHERE [Id] = @id;
                SELECT @@ROWCOUNT;
                """, GuidParameter("@id", id)))
                await WriteOneAsync(deleteReference, mapAttendanceDuplicate: false, ct);

            await transaction.CommitAsync(ct);
            return true;
        }, ct);

    public Task<CatechistAttendanceDto?> GetAsync(AttendanceMonth month, Guid id, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var table = await storage.FindExistingAsync(month, ct);
            if (table is null)
                return null;

            await db.Database.OpenConnectionAsync(ct);
            try
            {
                return await ReadRecordAsync(table, month, id, forUpdate: false, ct);
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }, ct);

    public Task<PageFiltered<CatechistAttendanceDto>> ListAsync(
        AttendanceMonth month, CatechistAttendanceFilters filters, CatalogPage page, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var table = await storage.FindExistingAsync(month, ct);
            if (table is null || (filters.LessonDate is { } date && !month.Contains(date)))
                return new PageFiltered<CatechistAttendanceDto>([], page.Number, page.Size, 0);

            await db.Database.OpenConnectionAsync(ct);
            try
            {
                await using var command = storage.Command($"""
                    WITH [Filtered] AS (
                        SELECT {RecordColumns}
                        FROM {table}
                        WHERE (@catechistId IS NULL OR [CatechistId] = @catechistId)
                          AND (@scheduleId IS NULL OR [ScheduleId] = @scheduleId)
                          AND (@lessonDate IS NULL OR [LessonDate] = @lessonDate)
                    )
                    SELECT [page].*, totals.[TotalCount]
                    FROM (SELECT COUNT_BIG(*) AS [TotalCount] FROM [Filtered]) totals
                    OUTER APPLY (
                        SELECT {RecordColumns} FROM [Filtered]
                        ORDER BY [LessonDate] DESC, [CheckedInAt] DESC, [Id] DESC
                        OFFSET @offset ROWS FETCH NEXT @size ROWS ONLY
                    ) [page]
                    ORDER BY [page].[LessonDate] DESC, [page].[CheckedInAt] DESC, [page].[Id] DESC;
                    """, GuidParameter("@catechistId", filters.CatechistId),
                    GuidParameter("@scheduleId", filters.ScheduleId), DateParameter("@lessonDate", filters.LessonDate),
                    new SqlParameter("@offset", SqlDbType.Int) { Value = page.Offset },
                    new SqlParameter("@size", SqlDbType.Int) { Value = page.Size });
                await using var reader = await command.ExecuteReaderAsync(ct);
                var items = new List<CatechistAttendanceDto>();
                long total = 0;
                while (await reader.ReadAsync(ct))
                {
                    total = reader.GetInt64(5);
                    if (!reader.IsDBNull(0))
                        items.Add(ReadRecord(reader, month));
                }

                return new PageFiltered<CatechistAttendanceDto>(items, page.Number, page.Size, total);
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }, ct);

    public Task<bool> LockCatechistAsync(Guid catechistId, CancellationToken ct) =>
        ExistsAsync("""
            SELECT 1 FROM [dbo].[Catechists] WITH (UPDLOCK, HOLDLOCK, INDEX(PK_Catechists)) WHERE [Id] = @id;
            """, catechistId, ct);

    public Task<bool> HasCatechistAttendanceAsync(Guid catechistId, CancellationToken ct) =>
        ExistsAsync("""
            SELECT TOP (1) 1 FROM [dbo].[AttendanceReferences] WHERE [CatechistId] = @id;
            """, catechistId, ct);

    private Task<bool> ExistsAsync(string sql, Guid id, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            await using var command = storage.Command(sql, GuidParameter("@id", id));
            return await command.ExecuteScalarAsync(ct) is 1;
        }, ct);

    private async Task ConfigureWriteSessionAsync(CancellationToken ct)
    {
        // The unique key uses a persisted computed column. SQL Server requires these settings for its DML and DDL.
        await using var command = storage.Command("""
            SET ANSI_NULLS ON;
            SET ANSI_PADDING ON;
            SET ANSI_WARNINGS ON;
            SET ARITHABORT ON;
            SET CONCAT_NULL_YIELDS_NULL ON;
            SET QUOTED_IDENTIFIER ON;
            SET NUMERIC_ROUNDABORT OFF;
            SET LANGUAGE us_english;
            """);
        await command.ExecuteNonQueryAsync(ct);
    }

    private async Task RequireLessonAsync(Guid scheduleId, DateOnly lessonDate, CancellationToken ct)
    {
        await using var command = storage.Command("""
            SELECT [Status],
                CAST(CASE WHEN EXISTS (
                    SELECT 1 FROM [dbo].[LessonScheduleLessons]
                    WHERE [ScheduleId] = @id AND [LessonDate] = @lessonDate
                ) THEN 1 ELSE 0 END AS bit)
            FROM [dbo].[LessonSchedules] WHERE [Id] = @id;
            """, GuidParameter("@id", scheduleId), DateParameter("@lessonDate", lessonDate));
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
            throw CatalogException.Validation("scheduleId", "The lesson schedule does not exist.");
        if (reader.GetInt32(0) != (int)LessonScheduleStatus.Active)
            throw new CatalogException("lesson_schedule_cancelled");
        if (!reader.GetBoolean(1))
            throw MissingLesson();
    }

    private async Task InsertReferenceAsync(Guid id, CatechistAttendanceCreate create, CancellationToken ct)
    {
        await using var command = storage.Command("""
            INSERT INTO [dbo].[AttendanceReferences] ([Id], [CatechistId], [ScheduleId], [LessonDate])
            VALUES (@id, @catechistId, @scheduleId, @lessonDate);
            SELECT @@ROWCOUNT;
            """, GuidParameter("@id", id), GuidParameter("@catechistId", create.CatechistId),
            GuidParameter("@scheduleId", create.ScheduleId), DateParameter("@lessonDate", create.LessonDate));
        try
        {
            await WriteOneAsync(command, mapAttendanceDuplicate: false, ct);
        }
        catch (SqlException exception) when (HasForeignKey(exception, "FK_AttendanceReferences_Catechists_CatechistId"))
        {
            throw MissingCatechist();
        }
        catch (SqlException exception) when (HasForeignKey(exception, "FK_AttendanceReferences_LessonScheduleLessons_ScheduleId_LessonDate"))
        {
            throw MissingLesson();
        }
    }

    private bool HasForeignKey(SqlException exception, string name) =>
        exception.Errors.Cast<SqlError>().Any(error => error.Number == 547
            && SqlServerUnitOfWork.ForeignKeyName(error.Message, db.Database.GetDbConnection().Database, deleting: false) == name);

    private static async Task WriteOneAsync(SqlCommand command, bool mapAttendanceDuplicate, CancellationToken ct)
    {
        try
        {
            if (await command.ExecuteScalarAsync(ct) is not 1)
                throw InvalidReference();
        }
        catch (SqlException exception) when (mapAttendanceDuplicate && exception.Errors.Cast<SqlError>().Any(error =>
            error.Number == 2627
            && SqlServerUnitOfWork.UniqueConstraintName(error.Message) == AttendanceMonthStorage.DuplicateConstraint))
        {
            throw new CatalogException("duplicate_attendance", exception);
        }
    }

    private async Task<CatechistAttendanceDto?> ReadRecordAsync(
        string table, AttendanceMonth month, Guid id, bool forUpdate, CancellationToken ct)
    {
        var hints = forUpdate ? " WITH (UPDLOCK)" : "";
        await using var command = storage.Command($"""
            SELECT {RecordColumns} FROM {table}{hints} WHERE [Id] = @id;
            """, GuidParameter("@id", id));
        await using var reader = await command.ExecuteReaderAsync(ct);
        return await reader.ReadAsync(ct) ? ReadRecord(reader, month) : null;
    }

    private static CatechistAttendanceDto ReadRecord(SqlDataReader reader, AttendanceMonth month) =>
        new(reader.GetGuid(0), month.ToString(), reader.GetGuid(1), reader.GetGuid(2),
            DateOnly.FromDateTime(reader.GetDateTime(3)), reader.GetDateTime(4));

    private async Task<AttendanceReference?> ReadReferenceAsync(Guid id, bool forUpdate, CancellationToken ct)
    {
        var hints = forUpdate ? " WITH (UPDLOCK, HOLDLOCK)" : "";
        await using var command = storage.Command($"""
            SELECT [CatechistId], [LessonDate] FROM [dbo].[AttendanceReferences]{hints} WHERE [Id] = @id;
            """, GuidParameter("@id", id));
        await using var reader = await command.ExecuteReaderAsync(ct);
        return await reader.ReadAsync(ct)
            ? new AttendanceReference(reader.GetGuid(0), DateOnly.FromDateTime(reader.GetDateTime(1)))
            : null;
    }

    private async Task<Exception> CheckMissingPairAsync(
        string? table, AttendanceMonth month, Guid id, CancellationToken ct)
    {
        if (table is not null && await ReadRecordAsync(table, month, id, forUpdate: false, ct) is not null)
            return InvalidReference();
        return await MissingRecordAsync(month, id, ct);
    }

    private async Task<Exception> MissingRecordAsync(AttendanceMonth month, Guid id, CancellationToken ct)
    {
        var reference = await ReadReferenceAsync(id, forUpdate: false, ct);
        return reference is not null && month.Contains(reference.LessonDate)
            ? InvalidReference()
            : new CatalogException("resource_not_found");
    }

    private static SqlParameter GuidParameter(string name, Guid? value) =>
        new(name, SqlDbType.UniqueIdentifier) { Value = (object?)value ?? DBNull.Value };

    private static SqlParameter DateParameter(string name, DateOnly? value) =>
        new(name, SqlDbType.Date) { Value = (object?)value ?? DBNull.Value };

    private static SqlParameter TimestampParameter(string name, DateTime value) =>
        new(name, SqlDbType.DateTime2) { Scale = 7, Value = value };

    private static SqlParameter ActorParameter(string value) =>
        new("@actor", SqlDbType.NVarChar, -1) { Value = value };

    private static CatalogException MissingCatechist() =>
        CatalogException.Validation("catechistId", "The catechist does not exist.");

    private static CatalogException MissingLesson() =>
        CatalogException.Validation("lessonDate", "The schedule has no lesson on this date.");

    private static InvalidOperationException InvalidReference() =>
        new("The attendance record and its reference do not match.");

    private async Task<Guid> InsertAttendancePairAsync(
        string table, CatechistAttendanceCreate create, DateTimeOffset utcNow, CancellationToken ct)
    {
        var id = Guid.NewGuid();
        await InsertReferenceAsync(id, create, ct);

        await using var insert = storage.Command($"""
            INSERT INTO {table}
                ([Id], [CatechistId], [ScheduleId], [LessonDate], [CheckedInAt],
                    [CreatedAt], [UpdatedAt], [CreatedBy], [UpdatedBy])
            VALUES (@id, @catechistId, @scheduleId, @lessonDate, @checkedInAt, @utcNow, @utcNow, @actor, @actor);
            SELECT @@ROWCOUNT;
            """, GuidParameter("@id", id), GuidParameter("@catechistId", create.CatechistId),
            GuidParameter("@scheduleId", create.ScheduleId), DateParameter("@lessonDate", create.LessonDate),
            TimestampParameter("@checkedInAt", create.CheckedInAt), TimestampParameter("@utcNow", utcNow.UtcDateTime),
            ActorParameter(actor.Id));
        await WriteOneAsync(insert, mapAttendanceDuplicate: true, ct);
        return id;
    }

    private async Task<Guid?> FindCatechistByDigestAsync(byte[] digest, CancellationToken ct)
    {
        await using var command = storage.Command("""
            SELECT [CatechistId] FROM [dbo].[CatechistQrCodes] WHERE [TokenDigest] = @digest;
            """, new SqlParameter("@digest", SqlDbType.Binary, 32) { Value = digest });
        var result = await command.ExecuteScalarAsync(ct);
        return result is Guid id ? id : null;
    }

    private async Task<string?> VerifyCurrentDigestAndNameAsync(Guid catechistId, byte[] expectedDigest, CancellationToken ct)
    {
        await using var command = storage.Command("""
            SELECT q.[TokenDigest],
                CONCAT(CASE WHEN NULLIF(c.[SaintName], N'') IS NOT NULL THEN c.[SaintName] + N' ' END, c.[SurnameAndMiddleName], N' ', c.[GivenName])
            FROM [dbo].[CatechistQrCodes] q
            JOIN [dbo].[Catechists] c ON c.[Id] = q.[CatechistId]
            WHERE q.[CatechistId] = @catechistId;
            """, GuidParameter("@catechistId", catechistId));
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
            return null;

        var currentDigest = (byte[])reader.GetValue(0);
        if (!CryptographicOperations.FixedTimeEquals(currentDigest, expectedDigest))
            return null;

        return reader.GetString(1);
    }

    private async Task<ScanOccurrence?> ReadOccurrenceForScanAsync(QrLessonKey lesson, CancellationToken ct)
    {
        await using var command = storage.Command("""
            SELECT s.[Status], l.[StartTime], l.[EndTime], s.[EarlyAttendanceMinutes], s.[LateAttendanceMinutes]
            FROM [dbo].[LessonScheduleLessons] l
            JOIN [dbo].[LessonSchedules] s ON s.[Id] = l.[ScheduleId]
            WHERE l.[ScheduleId] = @scheduleId AND l.[LessonDate] = @lessonDate;
            """, GuidParameter("@scheduleId", lesson.ScheduleId), DateParameter("@lessonDate", lesson.LessonDate));
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct) || reader.GetInt32(0) != (int)LessonScheduleStatus.Active)
            return null;

        return new ScanOccurrence(
            TimeOnly.FromTimeSpan(reader.GetTimeSpan(1)),
            TimeOnly.FromTimeSpan(reader.GetTimeSpan(2)),
            reader.GetInt64(3),
            reader.GetInt64(4));
    }

    private async Task<bool> HasLessonAttendanceAsync(Guid catechistId, QrLessonKey lesson, CancellationToken ct)
    {
        await using var command = storage.Command("""
            SELECT TOP (1) 1 FROM [dbo].[AttendanceReferences]
            WHERE [CatechistId] = @catechistId AND [ScheduleId] = @scheduleId AND [LessonDate] = @lessonDate;
            """,
            GuidParameter("@catechistId", catechistId),
            GuidParameter("@scheduleId", lesson.ScheduleId),
            DateParameter("@lessonDate", lesson.LessonDate));
        return await command.ExecuteScalarAsync(ct) is 1;
    }

    private sealed record AttendanceReference(Guid CatechistId, DateOnly LessonDate);
    private sealed record ScanOccurrence(TimeOnly StartTime, TimeOnly EndTime, long EarlyMinutes, long LateMinutes);
}
