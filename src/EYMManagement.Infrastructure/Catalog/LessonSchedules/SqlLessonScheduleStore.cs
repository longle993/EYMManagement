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
            return new LessonScheduleDetail(
                new LessonScheduleSummary(schedule.Id, schedule.Name, schedule.Note, schedule.StartDate,
                    schedule.EndDate, LessonRecurrence.GetWeekdays(schedule.WeekdayMask), schedule.StartTime,
                    schedule.EndTime, schedule.EarlyAttendanceMinutes, schedule.LateAttendanceMinutes,
                    LessonScheduleSummary.StatusName(schedule.Status)),
                result.Lessons);
        }, ct);

    public Task<PageFiltered<LessonScheduleSummary>> ListAsync(CatalogPage page, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var rows = await db.Database.SqlQuery<PageRow>($"""
                SELECT totals.TotalCount, page.Id, page.Name, page.Note, page.StartDate, page.EndDate,
                    page.WeekdayMask, page.StartTime, page.EndTime, page.EarlyAttendanceMinutes,
                    page.LateAttendanceMinutes, page.Status
                FROM (SELECT COUNT_BIG(*) AS TotalCount FROM dbo.LessonSchedules) AS totals
                OUTER APPLY (
                    SELECT Id, Name, Note, StartDate, EndDate, WeekdayMask, StartTime, EndTime,
                        EarlyAttendanceMinutes, LateAttendanceMinutes, Status
                    FROM dbo.LessonSchedules
                    ORDER BY StartDate, StartTime, Id
                    OFFSET {page.Offset} ROWS FETCH NEXT {page.Size} ROWS ONLY
                ) AS page
                ORDER BY page.StartDate, page.StartTime, page.Id
                """).ToListAsync(ct);
            var summaries = rows.Where(row => row.Id.HasValue).Select(row => row.ToSummary()).ToArray();
            return new PageFiltered<LessonScheduleSummary>(summaries, page.Number, page.Size, rows[0].TotalCount);
        }, ct);

    public async Task<ILessonScheduleWrite> BeginWriteAsync(CancellationToken ct) =>
        new Write(this, db, unitOfWork, await unitOfWork.BeginLessonScheduleWriteAsync(ct));

    private sealed record PageRow(long TotalCount, Guid? Id, string? Name, string? Note,
        DateOnly? StartDate, DateOnly? EndDate, int? WeekdayMask, TimeOnly? StartTime, TimeOnly? EndTime,
        long? EarlyAttendanceMinutes, long? LateAttendanceMinutes, int? Status)
    {
        public LessonScheduleSummary ToSummary() =>
            new(Id!.Value, Name!, Note, StartDate!.Value, EndDate!.Value, LessonRecurrence.GetWeekdays(WeekdayMask!.Value),
                StartTime!.Value, EndTime!.Value, EarlyAttendanceMinutes!.Value, LateAttendanceMinutes!.Value,
                LessonScheduleSummary.StatusName((LessonScheduleStatus)Status!.Value));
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
                    .Select(lesson => new LessonWindow(lesson.LessonDate, lesson.StartTime, lesson.EndTime))
                    .FirstAsync(ct);
                return new ScheduleAndFirstLesson(schedule, first);
            }, ct);

        public Task<bool> HasAttendanceAsync(Guid scheduleId, CancellationToken ct) =>
            SqlServerUnitOfWork.MapAsync(() => db.Set<AttendanceReference>()
                .AnyAsync(reference => reference.ScheduleId == scheduleId, ct), ct);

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

        public Task<LessonScheduleDetail?> GetAsync(Guid id, CancellationToken ct) => store.GetAsync(id, ct);

        public Task CommitAsync(CancellationToken ct) => transaction.CommitAsync(ct);

        public ValueTask DisposeAsync() => transaction.DisposeAsync();
    }
}
