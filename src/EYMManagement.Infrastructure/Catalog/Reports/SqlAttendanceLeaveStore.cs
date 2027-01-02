using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Reports;

internal sealed class SqlAttendanceLeaveStore(CatalogDbContext db) : IAttendanceLeaveStore
{
    public Task<AttendanceLeaveOccurrence?> FindOccurrenceAsync(AttendanceLeaveKey key, CancellationToken ct) =>
        (from roster in db.Set<OccurrenceRoster>()
         join year in db.Set<AcademicYear>() on roster.AcademicYearId equals year.Id
         join schedule in db.Set<LessonSchedule>() on roster.ScheduleId equals schedule.Id
         where roster.ScheduleId == key.ScheduleId && roster.LessonDate == key.LessonDate
         select new AttendanceLeaveOccurrence(year.Id, year.IsCurrent, schedule.Status == LessonScheduleStatus.Active,
             db.Set<ExpectedCatechist>().Any(p => p.ScheduleId == key.ScheduleId &&
                 p.LessonDate == key.LessonDate && p.CatechistId == key.CatechistId)))
        .SingleOrDefaultAsync(ct);

    public Task<AttendanceLeaveDto?> FindStateAsync(AttendanceLeaveKey key, CancellationToken ct) =>
        db.Set<AttendanceLeave>().Where(x =>
                x.ScheduleId == key.ScheduleId && x.LessonDate == key.LessonDate && x.CatechistId == key.CatechistId)
            .Select(x => new AttendanceLeaveDto(x.Version, x.Active))
            .SingleOrDefaultAsync(ct);

    public Task<AttendanceLeave?> FindAsync(AttendanceLeaveKey key, CancellationToken ct) =>
        db.Set<AttendanceLeave>().AsNoTracking().SingleOrDefaultAsync(x =>
            x.ScheduleId == key.ScheduleId && x.LessonDate == key.LessonDate && x.CatechistId == key.CatechistId, ct);

    public async Task<IReadOnlyList<AttendanceLeaveAudit>> HistoryAsync(AttendanceLeaveKey key, CancellationToken ct) =>
        await db.Set<AttendanceLeaveChange>().Where(x => x.ScheduleId == key.ScheduleId &&
                x.LessonDate == key.LessonDate && x.CatechistId == key.CatechistId)
            .OrderBy(x => x.Version)
            .Select(x => new AttendanceLeaveAudit(x.Version, x.ActorId, x.ChangedAt, x.Action, x.Reason))
            .ToListAsync(ct);

    public void Stage(bool isNew, AttendanceLeaveChange change, bool active)
    {
        var leave = new AttendanceLeave(change.ScheduleId, change.LessonDate, change.CatechistId,
            change.Version, active, change.Reason);
        if (isNew)
            db.Add(leave);
        else
            db.Update(leave);
        db.Add(change);
    }
}
