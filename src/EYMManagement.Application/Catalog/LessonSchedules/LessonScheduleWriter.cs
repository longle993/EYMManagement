using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

internal sealed class LessonScheduleWriter(ILessonScheduleStore store, TimeProvider clock)
    : IRequestHandler<CreateLessonScheduleCommand, LessonScheduleDetail>,
      IRequestHandler<UpdateLessonScheduleCommand, LessonScheduleDetail>,
      IRequestHandler<UpdateLessonOccurrenceCommand, LessonScheduleDetail>,
      IRequestHandler<CancelLessonScheduleCommand>
{
    public Task<LessonScheduleDetail> Handle(CreateLessonScheduleCommand command, CancellationToken ct) =>
        SaveAsync(null, command.Input, ct);

    public Task<LessonScheduleDetail> Handle(UpdateLessonScheduleCommand command, CancellationToken ct) =>
        SaveAsync(command.Id, command.Input, ct);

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

        RequireOccurrenceFuture(currentBounds, proposedBounds);
        await write.CommitAsync(ct);
        return result;
    }

    public async Task Handle(CancelLessonScheduleCommand command, CancellationToken ct)
    {
        await using var write = await store.BeginWriteAsync(ct);
        var current = await LoadActiveAsync(write, command.Id, ct);
        await RequireNoAttendanceAsync(write, command.Id, ct);
        RequireFuture(current, null, CatalogVietnamTime.Now(clock));

        current.Schedule.Cancel();
        await write.SaveAsync(current.Schedule, null, ct);

        RequireFuture(current, null, CatalogVietnamTime.Now(clock));
        await write.CommitAsync(ct);
    }

    private async Task<LessonScheduleDetail> SaveAsync(Guid? id, LessonScheduleInput input, CancellationToken ct)
    {
        var recurrence = new LessonRecurrence(input.StartDate!.Value, input.EndDate!.Value,
            LessonRecurrence.GetWeekdayMask(input.Weekdays), input.StartTime!.Value, input.EndTime!.Value);
        var proposedFirst = recurrence.First() ??
            throw CatalogException.Validation("weekdays", "The date range contains no selected weekday.");

        await using var write = await store.BeginWriteAsync(ct);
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
        if (schedule is null)
            schedule = new LessonSchedule(input.Name!, input.Note, recurrence, earlyMinutes, lateMinutes);
        else
            schedule.Update(input.Name!, input.Note, recurrence, earlyMinutes, lateMinutes);

        await write.SaveAsync(schedule, replaceLessons ? recurrence.Lessons() : null, ct);
        var result = await write.GetAsync(schedule.Id, ct) ??
            throw new InvalidOperationException("The saved schedule could not be loaded.");

        RequireFuture(current, replacementFirst, CatalogVietnamTime.Now(clock));
        await write.CommitAsync(ct);
        return result;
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

    private void RequireOccurrenceFuture(QrWindowBounds current, QrWindowBounds proposed)
    {
        var now = QrAttendanceWindow.ToVietnamOffset(CatalogVietnamTime.Now(clock));
        if (now >= current.CheckInOpensAt || now >= proposed.CheckInOpensAt)
            throw new CatalogException("lesson_occurrence_started");
    }

    private static void RequireFuture(ScheduleAndFirstLesson? current, LessonWindow? proposed, DateTime now)
    {
        if (current is not null && current.FirstLesson.StartsAt() <= now)
            throw new CatalogException("lesson_schedule_started");

        if (proposed is { } first && first.StartsAt() <= now)
            throw CatalogException.Validation("startDate", "The proposed first lesson must start in the future.");
    }
}
