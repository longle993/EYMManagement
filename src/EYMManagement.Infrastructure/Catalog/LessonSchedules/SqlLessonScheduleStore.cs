using System.Data;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Catalog.CatechistAttendance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.LessonSchedules;

internal sealed class SqlLessonScheduleStore(CatalogDbContext db, SqlServerUnitOfWork unitOfWork)
    : ILessonScheduleStore
{
    public Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var result = await db.Set<LessonSchedule>().AsNoTracking().AsSingleQuery()
                .Where(schedule => schedule.Id == id)
                .Select(schedule => new
                {
                    Schedule = schedule,
                    Lessons = db.Set<LessonScheduleLesson>()
                        .Where(lesson => lesson.ScheduleId == schedule.Id)
                        .OrderBy(lesson => lesson.LessonDate)
                        .Select(lesson => new LessonWindow(lesson.LessonDate, lesson.StartTime, lesson.EndTime))
                        .ToList()
                })
                .SingleOrDefaultAsync(ct);
            if (result is null)
                return null;

            var schedule = result.Schedule;
            var firstLesson = result.Lessons.Count > 0 ? result.Lessons[0] : (LessonWindow?)null;
            var roster = await db.Set<ScheduleRoster>().AsNoTracking()
                .SingleOrDefaultAsync(x => x.ScheduleId == id, ct);
            return new LessonScheduleDetail(
                new LessonScheduleSummary(schedule.Id, schedule.Name, schedule.Note, schedule.StartDate,
                    schedule.EndDate, LessonRecurrence.GetWeekdays(schedule.WeekdayMask), schedule.StartTime,
                    schedule.EndTime, schedule.EarlyAttendanceMinutes, schedule.LateAttendanceMinutes,
                    LessonScheduleSummary.StatusName(schedule.Status), result.Lessons.Count, firstLesson),
                result.Lessons, roster is null ? null : new LessonRosterSelection(roster.AcademicYearId, roster.Mode, roster.Ids));
        }, ct);

    public Task<PageFiltered<LessonScheduleSummary>> ListAsync(
        CatalogPage page, LessonSchedulePageFilter filter, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var pattern = BuildVietnameseSearchPattern(filter.Search);
            var (innerOrderBy, outerOrderBy) = filter.Sort switch
            {
                LessonScheduleSort.NameAsc => ("Name ASC, Id ASC", "page.Name ASC, page.Id ASC"),
                LessonScheduleSort.NameDesc => ("Name DESC, Id ASC", "page.Name DESC, page.Id ASC"),
                LessonScheduleSort.StartDateAsc => ("StartDate ASC, StartTime ASC, Id ASC", "page.StartDate ASC, page.StartTime ASC, page.Id ASC"),
                LessonScheduleSort.StartDateDesc => ("StartDate DESC, StartTime DESC, Id ASC", "page.StartDate DESC, page.StartTime DESC, page.Id ASC"),
                LessonScheduleSort.StatusAsc => ("Status ASC, StartDate ASC, StartTime ASC, Id ASC", "page.Status ASC, page.StartDate ASC, page.StartTime ASC, page.Id ASC"),
                LessonScheduleSort.StatusDesc => ("Status DESC, StartDate ASC, StartTime ASC, Id ASC", "page.Status DESC, page.StartDate ASC, page.StartTime ASC, page.Id ASC"),
                _ => ("StartDate ASC, StartTime ASC, Id ASC", "page.StartDate ASC, page.StartTime ASC, page.Id ASC")
            };

            var sql = $"""
                WITH filtered AS (
                    SELECT Id, Name, Note, StartDate, EndDate, WeekdayMask, StartTime, EndTime,
                        EarlyAttendanceMinutes, LateAttendanceMinutes, Status
                    FROM dbo.LessonSchedules
                    WHERE (@status IS NULL OR Status = @status)
                      AND (@pattern IS NULL
                           OR REPLACE(REPLACE(Name, N'đ', N'd'), N'Đ', N'D') COLLATE Latin1_General_100_CI_AI LIKE @pattern ESCAPE N'\'
                           OR (Note IS NOT NULL AND REPLACE(REPLACE(Note, N'đ', N'd'), N'Đ', N'D') COLLATE Latin1_General_100_CI_AI LIKE @pattern ESCAPE N'\'))
                )
                SELECT totals.TotalCount,
                    page.Id, page.Name, page.Note, page.StartDate, page.EndDate,
                    page.WeekdayMask, page.StartTime, page.EndTime,
                    page.EarlyAttendanceMinutes, page.LateAttendanceMinutes, page.Status,
                    COALESCE(stats.SessionCount, 0) AS SessionCount,
                    firstLesson.LessonDate AS FirstLessonDate,
                    firstLesson.StartTime AS FirstLessonStartTime,
                    firstLesson.EndTime AS FirstLessonEndTime,
                    lastLesson.LessonDate AS LastLessonDate,
                    lastLesson.EndTime AS LastLessonEndTime
                FROM (SELECT COUNT_BIG(*) AS TotalCount FROM filtered) AS totals
                OUTER APPLY (
                    SELECT Id, Name, Note, StartDate, EndDate, WeekdayMask, StartTime, EndTime,
                        EarlyAttendanceMinutes, LateAttendanceMinutes, Status
                    FROM filtered
                    ORDER BY {innerOrderBy}
                    OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
                ) AS page
                OUTER APPLY (
                    SELECT COUNT(*) AS SessionCount
                    FROM dbo.LessonScheduleLessons AS lesson
                    WHERE lesson.ScheduleId = page.Id
                ) AS stats
                OUTER APPLY (
                    SELECT TOP (1) lesson.LessonDate, lesson.StartTime, lesson.EndTime
                    FROM dbo.LessonScheduleLessons AS lesson
                    WHERE lesson.ScheduleId = page.Id
                    ORDER BY lesson.LessonDate
                ) AS firstLesson
                OUTER APPLY (
                    SELECT TOP (1) lesson.LessonDate, lesson.EndTime
                    FROM dbo.LessonScheduleLessons AS lesson
                    WHERE @canCancel = 1 AND page.Status = @activeStatus AND lesson.ScheduleId = page.Id
                      AND NOT EXISTS (SELECT 1 FROM dbo.AttendanceReferences AS reference WHERE reference.ScheduleId = page.Id)
                    ORDER BY lesson.LessonDate DESC
                ) AS lastLesson
                ORDER BY {outerOrderBy}
                """;

            var parameters = new object[]
            {
                new SqlParameter("@status", SqlDbType.Int)
                {
                    Value = filter.Status.HasValue ? (int)filter.Status.Value : DBNull.Value
                },
                new SqlParameter("@pattern", SqlDbType.NVarChar, 400)
                {
                    Value = (object?)pattern ?? DBNull.Value
                },
                new SqlParameter("@canCancel", SqlDbType.Bit) { Value = filter.CanCancel },
                new SqlParameter("@activeStatus", SqlDbType.Int) { Value = (int)LessonScheduleStatus.Active },
                new SqlParameter("@offset", SqlDbType.Int) { Value = page.Offset },
                new SqlParameter("@pageSize", SqlDbType.Int) { Value = page.Size }
            };

            var rows = await db.Database.SqlQueryRaw<PageRow>(sql, parameters).ToListAsync(ct);
            var summaries = rows.Where(row => row.Id.HasValue).Select(row => row.ToSummary()).ToArray();
            return new PageFiltered<LessonScheduleSummary>(summaries, page.Number, page.Size, rows[0].TotalCount);
        }, ct);

    public async Task<ILessonScheduleWrite> BeginUnrosteredCreateAsync(CancellationToken ct) =>
        new Write(this, db, unitOfWork, await unitOfWork.BeginLessonScheduleWriteAsync(ct));

    public async Task<ILessonScheduleWrite> BeginWriteAsync(CancellationToken ct) =>
        new Write(this, db, unitOfWork, await unitOfWork.BeginRosterWriteAsync(ct));

    private static string? BuildVietnameseSearchPattern(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        var normalized = raw.Trim()
            .Replace("đ", "d", StringComparison.Ordinal)
            .Replace("Đ", "D", StringComparison.Ordinal)
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal)
            .Replace("[", "\\[", StringComparison.Ordinal);
        return $"%{normalized}%";
    }

    private sealed record PageRow(long TotalCount, Guid? Id, string? Name, string? Note,
        DateOnly? StartDate, DateOnly? EndDate, int? WeekdayMask, TimeOnly? StartTime, TimeOnly? EndTime,
        long? EarlyAttendanceMinutes, long? LateAttendanceMinutes, int? Status, int? SessionCount,
        DateOnly? FirstLessonDate, TimeOnly? FirstLessonStartTime, TimeOnly? FirstLessonEndTime,
        DateOnly? LastLessonDate, TimeOnly? LastLessonEndTime)
    {
        public LessonScheduleSummary ToSummary() =>
            new(Id!.Value, Name!, Note, StartDate!.Value, EndDate!.Value, LessonRecurrence.GetWeekdays(WeekdayMask!.Value),
                StartTime!.Value, EndTime!.Value, EarlyAttendanceMinutes!.Value, LateAttendanceMinutes!.Value,
                LessonScheduleSummary.StatusName((LessonScheduleStatus)Status!.Value),
                SessionCount ?? 0,
                FirstLessonDate.HasValue
                    ? new LessonWindow(FirstLessonDate.Value, FirstLessonStartTime!.Value, FirstLessonEndTime!.Value)
                    : null)
            {
                CancellationDeadline = LastLessonDate is { } date && LastLessonEndTime is { } endTime
                    ? QrAttendanceWindow.ToVietnamOffset(date.ToDateTime(endTime))
                    : null
            };
    }

    private sealed class Write(SqlLessonScheduleStore store, CatalogDbContext db,
        SqlServerUnitOfWork unitOfWork, IWriteTransaction transaction) : ILessonScheduleWrite
    {
        private const int DetailBatchSize = 256;

        public Task<ScheduleAndFirstLesson?> LoadAsync(Guid id, CancellationToken ct) =>
            SqlServerUnitOfWork.MapAsync(async () =>
            {
                var schedule = await db.Set<LessonSchedule>().FindAsync([id], ct);
                if (schedule is null)
                    return null;

                var first = await db.Set<LessonScheduleLesson>().AsNoTracking()
                    .Where(lesson => lesson.ScheduleId == id)
                    .OrderBy(lesson => lesson.LessonDate)
                    .Select(lesson => (LessonWindow?)new LessonWindow(lesson.LessonDate, lesson.StartTime, lesson.EndTime))
                    .FirstOrDefaultAsync(ct);
                return new ScheduleAndFirstLesson(schedule, first);
            }, ct);

        public Task<LessonWindow?> LoadLastLessonAsync(Guid scheduleId, CancellationToken ct) =>
            SqlServerUnitOfWork.MapAsync(() => db.Set<LessonScheduleLesson>().AsNoTracking()
                .Where(lesson => lesson.ScheduleId == scheduleId)
                .OrderByDescending(lesson => lesson.LessonDate)
                .Select(lesson => (LessonWindow?)new LessonWindow(lesson.LessonDate, lesson.StartTime, lesson.EndTime))
                .FirstOrDefaultAsync(ct), ct);

        public Task<LessonScheduleLesson?> LoadOccurrenceAsync(Guid scheduleId, DateOnly date, CancellationToken ct) =>
            SqlServerUnitOfWork.MapAsync(() =>
                db.Set<LessonScheduleLesson>().FindAsync([scheduleId, date], ct).AsTask(), ct);

        public Task<bool> HasAttendanceAsync(Guid scheduleId, DateOnly? date, CancellationToken ct) =>
            SqlServerUnitOfWork.MapAsync(() => db.Set<AttendanceReference>()
                .AnyAsync(reference => reference.ScheduleId == scheduleId &&
                    (date == null || reference.LessonDate == date), ct), ct);

        public Task<LessonWindow?> FindOccurrenceOverlapAsync(Guid scheduleId, LessonWindow proposed, CancellationToken ct) =>
            SqlServerUnitOfWork.MapAsync<LessonWindow?>(async () =>
            {
                var overlapping = await (
                    from lesson in db.Set<LessonScheduleLesson>().AsNoTracking()
                    join schedule in db.Set<LessonSchedule>().AsNoTracking() on lesson.ScheduleId equals schedule.Id
                    where lesson.LessonDate == proposed.Date && lesson.ScheduleId != scheduleId &&
                        schedule.Status == LessonScheduleStatus.Active &&
                        lesson.StartTime < proposed.EndTime && proposed.StartTime < lesson.EndTime
                    orderby lesson.StartTime, lesson.EndTime, lesson.ScheduleId
                    select lesson).FirstOrDefaultAsync(ct);
                return overlapping is null
                    ? null
                    : new LessonWindow(overlapping.LessonDate, overlapping.StartTime, overlapping.EndTime);
            }, ct);

        public Task<LessonWindow?> FindOverlapAsync(LessonRecurrence proposed, Guid? excludedId, CancellationToken ct) =>
            SqlServerUnitOfWork.MapAsync<LessonWindow?>(async () =>
            {
                var excluded = new SqlParameter("@excludedId", SqlDbType.UniqueIdentifier)
                {
                    Value = (object?)excludedId ?? DBNull.Value
                };
                var matches = await db.Set<LessonScheduleLesson>().FromSqlInterpolated($"""
                    SELECT TOP (1) lesson.ScheduleId, lesson.LessonDate, lesson.StartTime, lesson.EndTime
                    FROM dbo.LessonScheduleLessons AS lesson
                    JOIN dbo.LessonSchedules AS schedule ON schedule.Id = lesson.ScheduleId
                    WHERE lesson.LessonDate BETWEEN {proposed.StartDate} AND {proposed.EndDate}
                        AND ({proposed.WeekdayMask} & CASE DATEDIFF(day, DATEFROMPARTS(1, 1, 1), lesson.LessonDate) % 7
                            WHEN 0 THEN 1 WHEN 1 THEN 2 WHEN 2 THEN 4 WHEN 3 THEN 8
                            WHEN 4 THEN 16 WHEN 5 THEN 32 ELSE 64 END) <> 0
                        AND lesson.StartTime < {proposed.EndTime} AND {proposed.StartTime} < lesson.EndTime
                        AND schedule.Status = {(int)LessonScheduleStatus.Active}
                        AND ({excluded} IS NULL OR lesson.ScheduleId <> @excludedId)
                    ORDER BY lesson.LessonDate, lesson.StartTime, lesson.EndTime, lesson.ScheduleId
                    """).AsNoTracking().ToListAsync(ct);
                var match = matches.SingleOrDefault();
                return match is null ? null : new LessonWindow(match.LessonDate, match.StartTime, match.EndTime);
            }, ct);

        public async Task SaveAsync(LessonSchedule schedule, IEnumerable<LessonWindow>? replacement, CancellationToken ct)
        {
            var creating = db.Entry(schedule).State == EntityState.Detached;
            if (creating)
                db.Add(schedule);
            await unitOfWork.SaveChangesAsync(ct);

            if (replacement is null)
                return;

            var lessons = db.Set<LessonScheduleLesson>();
            if (!creating)
            {
                if (await db.Set<AttendanceLeave>().AnyAsync(x => x.ScheduleId == schedule.Id, ct))
                    throw new CatalogException("resource_in_use");
                try
                {
                    await SqlServerUnitOfWork.MapAsync(
                        () => lessons.Where(lesson => lesson.ScheduleId == schedule.Id).ExecuteDeleteAsync(ct), ct);
                }
                catch (SqlException exception) when (exception.Errors.Cast<SqlError>().Any(error =>
                    error.Number == 547 && SqlServerUnitOfWork.ForeignKeyName(error.Message,
                        db.Database.GetDbConnection().Database, deleting: true) ==
                        "FK_AttendanceReferences_LessonScheduleLessons_ScheduleId_LessonDate"))
                {
                    throw new CatalogException("resource_in_use", exception);
                }
            }

            foreach (var batch in replacement.Chunk(DetailBatchSize))
            {
                var details = batch.Select(lesson => new LessonScheduleLesson(schedule.Id, lesson)).ToArray();
                lessons.AddRange(details);
                await unitOfWork.SaveChangesAsync(ct);
                foreach (var detail in details)
                    db.Entry(detail).State = EntityState.Detached;
            }
        }

        public Task SaveOccurrenceAsync(CancellationToken ct) => unitOfWork.SaveChangesAsync(ct);

        public Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct) => store.GetAsync(id, ct);

        public Task CommitAsync(CancellationToken ct) => transaction.CommitAsync(ct);

        public ValueTask DisposeAsync() => transaction.DisposeAsync();
    }
}
