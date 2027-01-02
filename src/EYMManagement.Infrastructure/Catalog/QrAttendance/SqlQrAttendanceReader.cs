using System.Data;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Catalog.CatechistAttendance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.QrAttendance;

internal sealed class SqlQrAttendanceReader(CatalogDbContext db, TimeProvider clock) : IQrAttendanceReader
{
    private readonly AttendanceMonthStorage storage = new(db);

    public Task<QrAttendanceLessonsResponse> ListLessonsAsync(CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var vietnamNow = QrAttendanceWindow.NowVietnam(clock);
            var serverNow = QrAttendanceWindow.ToVietnamOffset(vietnamNow);
            var today = DateOnly.FromDateTime(vietnamNow);
            var endDate = QrAttendanceWindow.HorizonEnd(today);

            var rows = new List<(QrLesson Lesson, bool Started, DateOnly Date, TimeOnly Start, TimeOnly End)>();

            await db.Database.OpenConnectionAsync(ct);
            try
            {
                await using var command = storage.Command("""
                    SELECT
                        l.[ScheduleId],
                        l.[LessonDate],
                        s.[Name],
                        l.[StartTime],
                        l.[EndTime],
                        s.[EarlyAttendanceMinutes],
                        s.[LateAttendanceMinutes]
                    FROM [dbo].[LessonScheduleLessons] l
                    JOIN [dbo].[LessonSchedules] s ON s.[Id] = l.[ScheduleId]
                    WHERE s.[Status] = @active
                      AND l.[LessonDate] >= @today
                      AND l.[LessonDate] <= @endDate;
                    """,
                    new SqlParameter("@active", SqlDbType.Int) { Value = (int)LessonScheduleStatus.Active },
                    new SqlParameter("@today", SqlDbType.Date) { Value = today },
                    new SqlParameter("@endDate", SqlDbType.Date) { Value = endDate });

                await using var reader = await command.ExecuteReaderAsync(ct);
                while (await reader.ReadAsync(ct))
                {
                    var scheduleId = reader.GetGuid(0);
                    var lessonDate = DateOnly.FromDateTime(reader.GetDateTime(1));
                    var name = reader.GetString(2);
                    var startTime = TimeOnly.FromTimeSpan(reader.GetTimeSpan(3));
                    var endTime = TimeOnly.FromTimeSpan(reader.GetTimeSpan(4));
                    var early = reader.GetInt64(5);
                    var late = reader.GetInt64(6);

                    var eval = QrAttendanceWindow.Evaluate(
                        lessonDate, startTime, endTime, early, late, vietnamNow, out var bounds);
                    if (eval == QrWindowEvaluation.Unavailable)
                        continue;

                    var started = serverNow >= bounds.StartsAt;
                    var item = new QrLesson(
                        scheduleId,
                        lessonDate,
                        name,
                        bounds.StartsAt,
                        bounds.EndsAt,
                        bounds.CheckInOpensAt,
                        bounds.CheckInClosesAt,
                        QrAttendanceWindow.ToStatusString(eval));
                    rows.Add((item, started, lessonDate, startTime, endTime));
                }
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }

            var ordered = rows
                .OrderBy(r => r.Started ? 0 : 1)
                .ThenBy(r => r.Date)
                .ThenBy(r => r.Start)
                .ThenBy(r => r.End)
                .ThenBy(r => r.Lesson.ScheduleId)
                .Select(r => r.Lesson)
                .ToArray();

            return new QrAttendanceLessonsResponse(serverNow, ordered);
        }, ct);

    public Task<QrAttendanceSummary> ReadSummaryAsync(QrLessonKey lesson, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            await RequireOpenOccurrenceAsync(lesson, ct);

            var month = AttendanceMonth.FromDate(lesson.LessonDate);
            var table = await storage.FindExistingAsync(month, ct);

            await RequireOpenOccurrenceAsync(lesson, ct);

            if (table is null)
                return new QrAttendanceSummary(0, []);

            await db.Database.OpenConnectionAsync(ct);
            try
            {
                await using var command = storage.Command($"""
                    WITH [Grouped] AS (
                        SELECT a.[CatechistId], MAX(a.[CheckedInAt]) AS [LatestCheckedInAt]
                        FROM {table} a
                        WHERE a.[ScheduleId] = @scheduleId AND a.[LessonDate] = @lessonDate
                        GROUP BY a.[CatechistId]
                    )
                    SELECT
                        (SELECT COUNT(*) FROM [Grouped]) AS [Total],
                        top10.[DisplayName],
                        top10.[LatestCheckedInAt],
                        top10.[CatechistId]
                    FROM (SELECT 1 AS [Anchor]) anchor
                    OUTER APPLY (
                        SELECT TOP (10)
                            g.[CatechistId],
                            CONCAT(CASE WHEN NULLIF(c.[SaintName], N'') IS NOT NULL THEN c.[SaintName] + N' ' END, c.[SurnameAndMiddleName], N' ', c.[GivenName]) AS [DisplayName],
                            g.[LatestCheckedInAt]
                        FROM [Grouped] g
                        JOIN [dbo].[Catechists] c ON c.[Id] = g.[CatechistId]
                        ORDER BY g.[LatestCheckedInAt] DESC, g.[CatechistId] ASC
                    ) top10
                    ORDER BY top10.[LatestCheckedInAt] DESC, top10.[CatechistId] ASC;
                    """,
                    new SqlParameter("@scheduleId", SqlDbType.UniqueIdentifier) { Value = lesson.ScheduleId },
                    new SqlParameter("@lessonDate", SqlDbType.Date) { Value = lesson.LessonDate });

                await using var reader = await command.ExecuteReaderAsync(ct);
                var total = 0;
                var recent = new List<QrAttendanceRecentItem>(10);
                while (await reader.ReadAsync(ct))
                {
                    total = reader.GetInt32(0);
                    if (!reader.IsDBNull(1))
                    {
                        var displayName = reader.GetString(1);
                        var checkedInAt = QrAttendanceWindow.ToVietnamOffset(reader.GetDateTime(2));
                        recent.Add(new QrAttendanceRecentItem(displayName, checkedInAt));
                    }
                }

                return new QrAttendanceSummary(total, recent);
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }, ct);

    private async Task RequireOpenOccurrenceAsync(QrLessonKey lesson, CancellationToken ct)
    {
        var vietnamNow = QrAttendanceWindow.NowVietnam(clock);
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await using var command = storage.Command("""
                SELECT s.[Status], l.[StartTime], l.[EndTime], s.[EarlyAttendanceMinutes], s.[LateAttendanceMinutes]
                FROM [dbo].[LessonScheduleLessons] l
                JOIN [dbo].[LessonSchedules] s ON s.[Id] = l.[ScheduleId]
                WHERE l.[ScheduleId] = @scheduleId AND l.[LessonDate] = @lessonDate;
                """,
                new SqlParameter("@scheduleId", SqlDbType.UniqueIdentifier) { Value = lesson.ScheduleId },
                new SqlParameter("@lessonDate", SqlDbType.Date) { Value = lesson.LessonDate });

            await using var reader = await command.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct) || reader.GetInt32(0) != (int)LessonScheduleStatus.Active)
                throw new CatalogException("qr_lesson_unavailable");

            var startTime = TimeOnly.FromTimeSpan(reader.GetTimeSpan(1));
            var endTime = TimeOnly.FromTimeSpan(reader.GetTimeSpan(2));
            var early = reader.GetInt64(3);
            var late = reader.GetInt64(4);

            var eval = QrAttendanceWindow.Evaluate(
                lesson.LessonDate, startTime, endTime, early, late, vietnamNow, out _);
            QrAttendanceWindow.EnsureOpen(eval);
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }
}
