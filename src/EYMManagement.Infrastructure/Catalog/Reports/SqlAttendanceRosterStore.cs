using System.Diagnostics;
using System.Text.Json;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Reports;

internal sealed class SqlAttendanceRosterStore(CatalogDbContext db, TimeProvider clock) : IAttendanceRosterStore
{
    public async Task ValidateSelectionAsync(Guid yearId, string mode, Guid[] ids, CancellationToken ct)
    {
        var rooms = db.Set<Classroom>().Where(room => room.AcademicYearId == yearId);
        var matched = mode switch
        {
            "classrooms" => await rooms.CountAsync(room => ids.Contains(room.Id), ct),
            "divisions" => await rooms.Select(room => room.DivisionId).Distinct().CountAsync(id => ids.Contains(id), ct),
            "catechists" => await db.Set<Catechist>().CountAsync(p => ids.Contains(p.Id), ct),
            _ => 0
        };
        if (matched != ids.Length)
            throw new CatalogException("resource_not_found");
    }

    public async Task SetSelectionAsync(Guid scheduleId, Guid yearId, string mode, Guid[] ids, CancellationToken ct)
    {
        var selections = db.Set<ScheduleRoster>();
        var current = await selections.AsNoTracking().SingleOrDefaultAsync(x => x.ScheduleId == scheduleId, ct);
        if (current is not null && current.AcademicYearId != yearId)
            throw new CatalogException("resource_in_use");

        var selection = new ScheduleRoster(scheduleId, yearId, mode, ids);
        if (current is null)
            selections.Add(selection);
        else
            selections.Update(selection);
        await db.SaveChangesAsync(ct);
    }

    public async Task RequireYearRangeAsync(Guid yearId, DateOnly? start, DateOnly? end, CancellationToken ct)
    {
        if (await (from roster in db.Set<ScheduleRoster>()
                   join schedule in db.Set<LessonSchedule>() on roster.ScheduleId equals schedule.Id
                   where roster.AcademicYearId == yearId && (start == null || end == null ||
                       schedule.StartDate < start || schedule.EndDate > end)
                   select roster).AnyAsync(ct))
            throw new CatalogException("resource_in_use");
    }

    public async Task RebuildAsync(Guid? scheduleId, DateTimeOffset now, CancellationToken ct, Guid? yearId = null)
    {
        var transaction = db.Database.CurrentTransaction!;
        const string savepoint = "BeforeRosterRebuild";
        await transaction.CreateSavepointAsync(savepoint, ct);
        var timer = Stopwatch.StartNew();
        while (true)
        {
            var earliestOpening = await ApplyUnopenedAsync(scheduleId, yearId, now, ct);
            if (earliestOpening is null && scheduleId is not null)
                throw new CatalogException("lesson_occurrence_started");
            var current = clock.GetUtcNow();
            if (earliestOpening is null || earliestOpening > current)
                return;
            if (timer.Elapsed >= TimeSpan.FromSeconds(5))
                throw new CatalogException("roster_cutoff_crossed");
            await transaction.RollbackToSavepointAsync(savepoint, ct);
            now = current.ToOffset(QrAttendanceWindow.VietnamOffset);
        }
    }

    private async Task<DateTimeOffset?> ApplyUnopenedAsync(Guid? scheduleId, Guid? yearId, DateTimeOffset now, CancellationToken ct)
    {
        var candidates = await (from roster in db.Set<ScheduleRoster>().AsNoTracking()
                                join schedule in db.Set<LessonSchedule>().AsNoTracking()
                                    on roster.ScheduleId equals schedule.Id
                                join lesson in db.Set<LessonScheduleLesson>().AsNoTracking()
                                    on schedule.Id equals lesson.ScheduleId
                                where schedule.Status == LessonScheduleStatus.Active &&
                                    (scheduleId == null || schedule.Id == scheduleId) &&
                                    (yearId == null || roster.AcademicYearId == yearId) &&
                                    lesson.LessonDate >= DateOnly.FromDateTime(now.DateTime)
                                orderby schedule.Id, lesson.LessonDate
                                select new { Roster = roster, Lesson = lesson, schedule.EarlyAttendanceMinutes, schedule.LateAttendanceMinutes })
            .ToListAsync(ct);

        DateTimeOffset? firstOpening = null;
        foreach (var group in candidates.GroupBy(x => x.Roster.ScheduleId))
        {
            var targets = group.Select(x => (x.Lesson.LessonDate, Opens: QrAttendanceWindow.ComputeBounds(
                    x.Lesson.LessonDate, x.Lesson.StartTime, x.Lesson.EndTime,
                    x.EarlyAttendanceMinutes, x.LateAttendanceMinutes).CheckInOpensAt))
                .Where(x => x.Opens > now).ToArray();
            if (targets.Length == 0)
                continue;
            var opens = targets.Min(x => x.Opens);
            if (firstOpening is null || opens < firstOpening)
                firstOpening = opens;

            var selection = group.First().Roster;
            await ApplySnapshotsAsync(selection, targets.Select(x => x.LessonDate), ct);
        }

        return firstOpening;
    }

    private Task<int> ApplySnapshotsAsync(ScheduleRoster selection, IEnumerable<DateOnly> dates, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => db.Database.ExecuteSqlInterpolatedAsync($"""
            DECLARE @schedule uniqueidentifier = {selection.ScheduleId}, @year uniqueidentifier = {selection.AcademicYearId},
                @mode nvarchar(24) = {selection.Mode};
            DECLARE @targets TABLE (LessonDate date PRIMARY KEY);
            INSERT @targets SELECT CONVERT(date, [value]) FROM OPENJSON({JsonSerializer.Serialize(dates)});
            DECLARE @selected TABLE (Id uniqueidentifier PRIMARY KEY);
            INSERT @selected SELECT CONVERT(uniqueidentifier, [value]) FROM OPENJSON({JsonSerializer.Serialize(selection.Ids)});

            DECLARE @people TABLE (CatechistId uniqueidentifier PRIMARY KEY, DisplayName nvarchar(max));
            INSERT @people
            SELECT c.Id, c.SurnameAndMiddleName + N' ' + c.GivenName
            FROM dbo.Catechists c
            WHERE (@mode = 'catechists' AND EXISTS (SELECT 1 FROM @selected WHERE Id = c.Id))
                OR (@mode <> 'catechists' AND EXISTS (
                    SELECT 1 FROM dbo.CatechistAssignments a
                    JOIN dbo.Classrooms r ON r.Id = a.ClassroomId AND r.AcademicYearId = @year
                    WHERE a.CatechistId = c.Id AND (@mode = 'all-assigned' OR EXISTS (
                        SELECT 1 FROM @selected WHERE Id = CASE WHEN @mode = 'classrooms' THEN r.Id ELSE r.DivisionId END))));

            DECLARE @memberships TABLE (
                CatechistId uniqueidentifier, ClassroomId uniqueidentifier, ClassroomLabel nvarchar(max),
                DivisionId uniqueidentifier, DivisionLabel nvarchar(max), PRIMARY KEY (CatechistId, ClassroomId)
            );
            INSERT @memberships
            SELECT p.CatechistId, r.Id, r.Name, d.Id, d.Name
            FROM @people p JOIN dbo.CatechistAssignments a ON a.CatechistId = p.CatechistId
            JOIN dbo.Classrooms r ON r.Id = a.ClassroomId AND r.AcademicYearId = @year
            JOIN dbo.Divisions d ON d.Id = r.DivisionId;

            INSERT dbo.OccurrenceRosters (ScheduleId, LessonDate, AcademicYearId)
            SELECT @schedule, t.LessonDate, @year FROM @targets t
            WHERE NOT EXISTS (SELECT 1 FROM dbo.OccurrenceRosters r WHERE r.ScheduleId = @schedule AND r.LessonDate = t.LessonDate);

            DELETE e FROM dbo.ExpectedCatechists e JOIN @targets t ON t.LessonDate = e.LessonDate
            WHERE e.ScheduleId = @schedule AND NOT EXISTS (SELECT 1 FROM @people p WHERE p.CatechistId = e.CatechistId);

            UPDATE e SET DisplayName = p.DisplayName
            FROM dbo.ExpectedCatechists e JOIN @targets t ON t.LessonDate = e.LessonDate
            JOIN @people p ON p.CatechistId = e.CatechistId
            WHERE e.ScheduleId = @schedule AND e.DisplayName COLLATE Latin1_General_100_BIN2 <> p.DisplayName;

            INSERT dbo.ExpectedCatechists (ScheduleId, LessonDate, CatechistId, DisplayName)
            SELECT @schedule, t.LessonDate, p.CatechistId, p.DisplayName FROM @targets t CROSS JOIN @people p
            WHERE NOT EXISTS (SELECT 1 FROM dbo.ExpectedCatechists e
                WHERE e.ScheduleId = @schedule AND e.LessonDate = t.LessonDate AND e.CatechistId = p.CatechistId);

            DELETE m FROM dbo.RosterMemberships m JOIN @targets t ON t.LessonDate = m.LessonDate
            WHERE m.ScheduleId = @schedule AND NOT EXISTS (SELECT 1 FROM @memberships c
                WHERE c.CatechistId = m.CatechistId AND c.ClassroomId = m.ClassroomId);

            UPDATE m SET ClassroomLabel = c.ClassroomLabel, DivisionId = c.DivisionId, DivisionLabel = c.DivisionLabel
            FROM dbo.RosterMemberships m JOIN @targets t ON t.LessonDate = m.LessonDate
            JOIN @memberships c ON c.CatechistId = m.CatechistId AND c.ClassroomId = m.ClassroomId
            WHERE m.ScheduleId = @schedule AND (m.DivisionId <> c.DivisionId
                OR m.ClassroomLabel COLLATE Latin1_General_100_BIN2 <> c.ClassroomLabel
                OR m.DivisionLabel COLLATE Latin1_General_100_BIN2 <> c.DivisionLabel);

            INSERT dbo.RosterMemberships (ScheduleId, LessonDate, CatechistId, ClassroomId, ClassroomLabel, DivisionId, DivisionLabel)
            SELECT @schedule, t.LessonDate, c.CatechistId, c.ClassroomId, c.ClassroomLabel, c.DivisionId, c.DivisionLabel
            FROM @targets t CROSS JOIN @memberships c
            WHERE NOT EXISTS (SELECT 1 FROM dbo.RosterMemberships m WHERE m.ScheduleId = @schedule
                AND m.LessonDate = t.LessonDate AND m.CatechistId = c.CatechistId AND m.ClassroomId = c.ClassroomId);
            """, ct), ct);
}
