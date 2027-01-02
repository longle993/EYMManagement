using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

internal sealed class LessonScheduleWriter(ILessonScheduleStore store, TimeProvider clock,
    AttendanceRoster roster, IAttendanceRosterStore rosterStore)
    : IRequestHandler<CreateLessonScheduleCommand, LessonScheduleDetail>,
      IRequestHandler<UpdateLessonScheduleCommand, LessonScheduleDetail>,
      IRequestHandler<UpdateLessonOccurrenceCommand, LessonScheduleDetail>,
      IRequestHandler<UpdateLessonRosterCommand, LessonScheduleDetail>,
      IRequestHandler<CancelLessonScheduleCommand>
{
    public Task<LessonScheduleDetail> Handle(CreateLessonScheduleCommand command, CancellationToken ct) =>
        SaveAsync(null, command.Input, ct);

    public Task<LessonScheduleDetail> Handle(UpdateLessonScheduleCommand command, CancellationToken ct) =>
        SaveAsync(command.Id, command.Input, ct);

    public async Task<LessonScheduleDetail> Handle(UpdateLessonRosterCommand command, CancellationToken ct)
    {
        await using var write = await store.BeginWriteAsync(ct);
        var current = await LoadActiveAsync(write, command.Id, ct);
        var selection = await roster.ValidateAsync(command.Selection, current.Schedule, ct);
        await rosterStore.SetSelectionAsync(selection.ScheduleId, selection.AcademicYearId, selection.Mode, selection.Ids, ct);
        var result = await write.GetAsync(command.Id, ct) ??
            throw new InvalidOperationException("The saved schedule could not be loaded.");
        await rosterStore.RebuildAsync(command.Id, VietnamNow(), ct);
        await write.CommitAsync(ct);
        return result;
    }

    public async Task<LessonScheduleDetail> Handle(UpdateLessonOccurrenceCommand command, CancellationToken ct)
    {
        await using var write = await store.BeginWriteAsync(ct);
        var active = await LoadActiveAsync(write, command.Id, ct);
        var occurrence = await write.LoadOccurrenceAsync(command.Id, command.LessonDate, ct)
            ?? throw new CatalogException("resource_not_found");
        if (await write.HasAttendanceAsync(command.Id, command.LessonDate, ct))
            throw new CatalogException("resource_in_use");

        var current = new LessonWindow(occurrence.LessonDate, occurrence.StartTime, occurrence.EndTime);
        var proposed = new LessonWindow(command.LessonDate, command.StartTime!.Value, command.EndTime!.Value);
        if (await write.FindOccurrenceOverlapAsync(command.Id, proposed, ct) is { } conflict)
            throw CatalogException.LessonOverlap(conflict);

        var currentBounds = QrAttendanceWindow.ComputeBounds(current.Date, current.StartTime, current.EndTime,
            active.Schedule.EarlyAttendanceMinutes, active.Schedule.LateAttendanceMinutes);
        var proposedBounds = QrAttendanceWindow.ComputeBounds(proposed.Date, proposed.StartTime, proposed.EndTime,
            active.Schedule.EarlyAttendanceMinutes, active.Schedule.LateAttendanceMinutes);
        RequireOccurrenceFuture(currentBounds, proposedBounds);
        occurrence.SetTimes(proposed.StartTime, proposed.EndTime);
        await write.SaveOccurrenceAsync(ct);
        var result = await write.GetAsync(command.Id, ct) ??
            throw new InvalidOperationException("The saved schedule could not be loaded.");

        var scoped = await roster.ScopeDetailAsync(result, ct);
        RequireOccurrenceFuture(currentBounds, proposedBounds);
        await write.CommitAsync(ct);
        return scoped;
    }

    public async Task Handle(CancelLessonScheduleCommand command, CancellationToken ct)
    {
        await using var write = await store.BeginWriteAsync(ct);
        var current = await LoadActiveAsync(write, command.Id, ct);
        await RequireNoAttendanceAsync(write, command.Id, ct);
        var last = await write.LoadLastLessonAsync(command.Id, ct);
        RequireNotEnded(last);

        current.Schedule.Cancel();
        await write.SaveAsync(current.Schedule, null, ct);

        RequireNotEnded(last);
        await write.CommitAsync(ct);
    }

    private async Task<LessonScheduleDetail> SaveAsync(Guid? id, LessonScheduleInput input, CancellationToken ct)
    {
        if (id is not null && input.Roster is not null)
            throw CatalogException.Validation("roster", "Use the dedicated roster action to change a saved roster.");

        if (id is not null && input.ExpectedCurrentAcademicYearId is not null)
            throw CatalogException.Validation("expectedCurrentAcademicYearId", "Use registration context only when creating a schedule.");

        var recurrence = new LessonRecurrence(input.StartDate!.Value, input.EndDate!.Value,
            LessonRecurrence.GetWeekdayMask(input.Weekdays), input.StartTime!.Value, input.EndTime!.Value);
        var proposedFirst = recurrence.First() ??
            throw CatalogException.Validation("weekdays", "The date range contains no selected weekday.");

        await using var write = id is null && input.Roster is null && input.ExpectedCurrentAcademicYearId is null
            ? await store.BeginUnrosteredCreateAsync(ct)
            : await store.BeginWriteAsync(ct);
        if (input.ExpectedCurrentAcademicYearId is { } expectedYear)
        {
            if ((await roster.GetRegistrationContextAsync(ct)).AcademicYearId != expectedYear)
                throw new CatalogException("current_academic_year_changed");
            if (input.Roster is { } requestedRoster && requestedRoster.AcademicYearId != expectedYear)
                throw CatalogException.Validation("roster", "The roster must use the current academic year.");
        }

        var current = id is { } key ? await LoadActiveAsync(write, key, ct) : null;
        var schedule = current?.Schedule;
        var replaceLessons = schedule is null || schedule.GetRecurrence() != recurrence;
        if (schedule is not null && replaceLessons)
            await RequireNoAttendanceAsync(write, schedule.Id, ct);
        LessonWindow? replacementFirst = replaceLessons ? proposedFirst : null;
        RequireFuture(current, replacementFirst, CatalogVietnamTime.Now(clock));

        if (replaceLessons && await write.FindOverlapAsync(recurrence, id, ct) is { } conflict)
            throw CatalogException.LessonOverlap(conflict);

        var earlyMinutes = input.EarlyAttendanceMinutes.Minutes ?? schedule?.EarlyAttendanceMinutes ?? 0;
        var lateMinutes = input.LateAttendanceMinutes.Minutes ?? schedule?.LateAttendanceMinutes ?? 0;
        var existing = schedule is null ? null : await write.GetAsync(schedule.Id, ct);
        var changedTiming = schedule is not null && (replaceLessons ||
            earlyMinutes != schedule.EarlyAttendanceMinutes || lateMinutes != schedule.LateAttendanceMinutes);
        DateTimeOffset? earliestOpening = null;
        if (existing?.Roster?.AcademicYearId is { } rosterYear && schedule is not null)
        {
            await roster.ValidateExistingRangeAsync(rosterYear, recurrence, ct);
            if (changedTiming)
            {
                earliestOpening = existing.Lessons.Select(x => Opens(x, schedule.EarlyAttendanceMinutes, schedule.LateAttendanceMinutes))
                    .Concat((replaceLessons ? recurrence.Lessons() : existing.Lessons).Select(x => Opens(x, earlyMinutes, lateMinutes))).Min();
                RequireBeforeOpening(earliestOpening);
            }
        }
        if (input.Roster is not null && schedule is null)
        {
            earliestOpening = recurrence.Lessons().Select(x => Opens(x, earlyMinutes, lateMinutes)).Min();
            RequireBeforeOpening(earliestOpening);
        }

        if (schedule is null)
            schedule = new LessonSchedule(input.Name!, input.Note, recurrence, earlyMinutes, lateMinutes);
        else
            schedule.Update(input.Name!, input.Note, recurrence, earlyMinutes, lateMinutes);

        var selection = input.Roster is { } requested
            ? await roster.ValidateAsync(requested, schedule, ct)
            : null;
        await write.SaveAsync(schedule, replaceLessons ? recurrence.Lessons() : null, ct);
        if (selection is not null)
        {
            await rosterStore.SetSelectionAsync(schedule.Id, selection.AcademicYearId, selection.Mode, selection.Ids, ct);
            await rosterStore.RebuildAsync(schedule.Id, VietnamNow(), ct);
        }
        else if (existing?.Roster is not null && replaceLessons)
        {
            await rosterStore.RebuildAsync(schedule.Id, VietnamNow(), ct);
        }
        var result = await write.GetAsync(schedule.Id, ct) ??
            throw new InvalidOperationException("The saved schedule could not be loaded.");

        var scoped = selection is null ? await roster.ScopeDetailAsync(result, ct) : result;
        RequireFuture(current, replacementFirst, CatalogVietnamTime.Now(clock));
        RequireBeforeOpening(earliestOpening);
        await write.CommitAsync(ct);
        return scoped;
    }

    private static async Task<ScheduleAndFirstLesson> LoadActiveAsync(
        ILessonScheduleWrite write, Guid id, CancellationToken ct)
    {
        var current = await write.LoadAsync(id, ct) ?? throw new CatalogException("resource_not_found");
        if (current.Schedule.Status == LessonScheduleStatus.Cancelled)
            throw new CatalogException("lesson_schedule_cancelled");

        return current;
    }

    private static async Task RequireNoAttendanceAsync(ILessonScheduleWrite write, Guid scheduleId, CancellationToken ct)
    {
        if (await write.HasAttendanceAsync(scheduleId, date: null, ct))
            throw new CatalogException("resource_in_use");
    }

    private DateTimeOffset VietnamNow() => QrAttendanceWindow.ToVietnamOffset(CatalogVietnamTime.Now(clock));

    private static DateTimeOffset Opens(LessonWindow window, long early, long late) =>
        QrAttendanceWindow.ComputeBounds(window.Date, window.StartTime, window.EndTime, early, late).CheckInOpensAt;

    private void RequireBeforeOpening(DateTimeOffset? opening)
    {
        if (opening <= VietnamNow())
            throw new CatalogException("lesson_occurrence_started");
    }

    private void RequireOccurrenceFuture(QrWindowBounds current, QrWindowBounds proposed)
    {
        var now = QrAttendanceWindow.ToVietnamOffset(CatalogVietnamTime.Now(clock));
        if (now >= current.CheckInOpensAt || now >= proposed.CheckInOpensAt)
            throw new CatalogException("lesson_occurrence_started");
    }

    private void RequireNotEnded(LessonWindow? last)
    {
        if (last is not { } lesson || lesson.Date.ToDateTime(lesson.EndTime) <= CatalogVietnamTime.Now(clock))
            throw new CatalogException("lesson_schedule_ended");
    }

    private static void RequireFuture(ScheduleAndFirstLesson? current, LessonWindow? proposed, DateTime now)
    {
        if (current is { } existing && (existing.FirstLesson is not { } firstLesson || firstLesson.StartsAt() <= now))
            throw new CatalogException("lesson_schedule_started");

        if (proposed is { } first && first.StartsAt() <= now)
            throw CatalogException.Validation("startDate", "The proposed first lesson must start in the future.");
    }
}
