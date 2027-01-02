using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record LessonRosterSelection(Guid? AcademicYearId, string? Mode, Guid[]? Ids);

public sealed record UpdateLessonRosterCommand(Guid Id, LessonRosterSelection Selection) : IRequest<LessonScheduleDetail>;

public interface IAttendanceRosterStore
{
    Task ValidateSelectionAsync(Guid yearId, string mode, Guid[] ids, CancellationToken ct);
    Task SetSelectionAsync(Guid scheduleId, Guid yearId, string mode, Guid[] ids, CancellationToken ct);
    Task RebuildAsync(Guid? scheduleId, DateTimeOffset now, CancellationToken ct, Guid? yearId = null);
    Task RequireYearRangeAsync(Guid yearId, DateOnly? start, DateOnly? end, CancellationToken ct);
}

public sealed class AttendanceRoster(
    ICurrentActor actor, IAccessPolicyReader access, IYearReadScope scope, ICatalogRepository<AcademicYear> years,
    IAttendanceRosterStore store)
{
    internal async Task<LessonScheduleRegistrationContext> GetRegistrationContextAsync(CancellationToken ct) =>
        await years.FirstOrDefaultAsync(year => year.IsCurrent, year => new LessonScheduleRegistrationContext(year.Id), ct)
            ?? throw new CatalogException("current_academic_year_not_selected");

    public async Task<ScheduleRoster> ValidateAsync(LessonRosterSelection input, LessonSchedule schedule, CancellationToken ct)
    {
        var ids = input.Ids ?? [];
        if (input.Mode is not ("all-assigned" or "classrooms" or "divisions" or "catechists")
            || (input.Mode == "all-assigned" ? ids.Length != 0 : ids.Length == 0)
            || ids.Contains(Guid.Empty) || ids.Distinct().Count() != ids.Length)
            throw CatalogException.Validation("roster", "Choose one roster mode and supply its applicable selection.");
        if (!Guid.TryParse(actor.Id, out var accountId))
            throw new CatalogException("forbidden");

        var decision = await scope.ResolveAsync(ct);
        if (input.AcademicYearId is { } id && !decision.Allows(id))
            throw new CatalogException("resource_not_found");

        var year = await years.FirstOrDefaultAsync(
            year => input.AcademicYearId == null ? year.IsCurrent : year.Id == input.AcademicYearId,
            year => year, ct) ?? throw new CatalogException(input.AcademicYearId is null
                ? "current_academic_year_not_selected" : "resource_not_found");

        if (!await CanUseAsync(accountId, year.IsCurrent, input.Mode, ct))
            throw new CatalogException("forbidden");

        ValidateRange(year, schedule.StartDate, schedule.EndDate);

        await store.ValidateSelectionAsync(year.Id, input.Mode, ids, ct);
        return new ScheduleRoster(schedule.Id, year.Id, input.Mode, ids);

    }

    public async Task<LessonScheduleDetail> ScopeDetailAsync(LessonScheduleDetail detail, CancellationToken ct)
    {
        if (detail.Roster is not { AcademicYearId: { } yearId, Mode: { } mode })
            return detail;

        var year = await years.FirstOrDefaultAsync(y => y.Id == yearId, y => y, ct);
        if (year is not null && Guid.TryParse(actor.Id, out var accountId) &&
            await CanUseAsync(accountId, year.IsCurrent, mode, ct))
        {
            if (year.IsCurrent)
                return detail;
            try
            {
                if ((await scope.ResolveAsync(ct)).Allows(yearId))
                    return detail;
            }
            catch (CatalogException error) when (error.Code == "current_academic_year_not_selected") { }
        }
        return new(detail, detail.Lessons);
    }

    internal async Task ValidateExistingRangeAsync(Guid yearId, LessonRecurrence recurrence, CancellationToken ct)
    {
        var year = await years.FirstOrDefaultAsync(y => y.Id == yearId, y => y, ct)
            ?? throw new CatalogException("resource_not_found");
        ValidateRange(year, recurrence.StartDate, recurrence.EndDate);
    }

    private static void ValidateRange(AcademicYear year, DateOnly start, DateOnly end)
    {
        if (start < year.StartDate || end > year.EndDate)
            throw CatalogException.Validation("roster", "The schedule range must fit within the selected academic year.");
    }

    private async Task<bool> CanUseAsync(Guid accountId, bool isCurrent, string mode, CancellationToken ct)
    {
        return (isCurrent || await CanView(CatalogFunctions.AcademicYear)) &&
            await CanView(CatalogFunctions.Catechist) &&
            (mode == "catechists" || await CanView(CatalogFunctions.CatechistAssignment)) &&
            (mode != "classrooms" || await CanView(CatalogFunctions.Class)) &&
            (mode != "divisions" || await CanView(CatalogFunctions.Division));

        Task<bool> CanView(string function) => access.HasGrantAsync(accountId, function, CatalogActions.View, ct);
    }
}
