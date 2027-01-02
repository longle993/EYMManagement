using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public readonly record struct LessonAttendanceAllowance(bool IsSpecified, long? Minutes, bool IsConflict = false)
{
    public bool IsValid => !IsConflict && (!IsSpecified || Minutes is >= 0);
}

public sealed record LessonScheduleInput(
    string? Name,
    string? Note,
    DateOnly? StartDate,
    DateOnly? EndDate,
    IReadOnlyList<string?>? Weekdays,
    TimeOnly? StartTime,
    TimeOnly? EndTime,
    LessonAttendanceAllowance EarlyAttendanceMinutes,
    LessonAttendanceAllowance LateAttendanceMinutes,
    LessonRosterSelection? Roster = null,
    Guid? ExpectedCurrentAcademicYearId = null);

public interface ILessonScheduleCommand : IRequest<LessonScheduleDetail>
{
    LessonScheduleInput Input { get; }
}

public sealed record CreateLessonScheduleCommand(LessonScheduleInput Input) : ILessonScheduleCommand;

public sealed record UpdateLessonScheduleCommand(Guid Id, LessonScheduleInput Input) : ILessonScheduleCommand;

public sealed record CancelLessonScheduleCommand(Guid Id) : IRequest;

public sealed record UpdateLessonOccurrenceCommand(Guid Id, DateOnly LessonDate, TimeOnly? StartTime, TimeOnly? EndTime)
    : IRequest<LessonScheduleDetail>;

internal sealed class UpdateLessonOccurrenceValidator : AbstractValidator<UpdateLessonOccurrenceCommand>
{
    public UpdateLessonOccurrenceValidator()
    {
        RuleFor(x => x.StartTime).NotNull().WithMessage("A start time is required.").OverridePropertyName("startTime");
        RuleFor(x => x.EndTime).Cascade(CascadeMode.Stop)
            .NotNull().WithMessage("An end time is required.")
            .Must((x, time) => x.StartTime is null || time > x.StartTime)
            .WithMessage("The end time must be later than the start time.")
            .OverridePropertyName("endTime");
    }
}

internal abstract class LessonScheduleInputValidator<T> : AbstractValidator<T> where T : ILessonScheduleCommand
{
    protected LessonScheduleInputValidator()
    {
        RuleFor(x => x.Input.Name).NotEmpty().WithMessage("A schedule name is required.").OverridePropertyName("name");
        RuleFor(x => x.Input.StartDate).NotNull().WithMessage("A start date is required.").OverridePropertyName("startDate");
        RuleFor(x => x.Input.EndDate).Cascade(CascadeMode.Stop)
            .NotNull().WithMessage("An end date is required.")
            .Must((x, date) => x.Input.StartDate is null || date >= x.Input.StartDate)
            .WithMessage("The end date must be on or after the start date.")
            .OverridePropertyName("endDate");

        RuleFor(x => x.Input.Weekdays).Must(days => LessonRecurrence.GetWeekdayMask(days) != 0)
            .WithMessage("Choose at least one weekday, using lowercase names from monday through sunday.")
            .OverridePropertyName("weekdays");

        RuleFor(x => x.Input.StartTime).NotNull().WithMessage("A start time is required.").OverridePropertyName("startTime");
        RuleFor(x => x.Input.EndTime).Cascade(CascadeMode.Stop)
            .NotNull().WithMessage("An end time is required.")
            .Must((x, time) => x.Input.StartTime is null || time > x.Input.StartTime)
            .WithMessage("The end time must be later than the start time.")
            .OverridePropertyName("endTime");

        RuleFor(x => x.Input.EarlyAttendanceMinutes).Cascade(CascadeMode.Stop)
            .Must(value => !value.IsConflict)
            .WithMessage("Specify either earlyAttendanceMinutes or earlyAttendanceMinutesText, not both.")
            .Must(value => value.IsValid)
            .WithMessage("Early attendance minutes must be a nonnegative whole number.")
            .OverridePropertyName("earlyAttendanceMinutes");
        RuleFor(x => x.Input.LateAttendanceMinutes).Cascade(CascadeMode.Stop)
            .Must(value => !value.IsConflict)
            .WithMessage("Specify either lateAttendanceMinutes or lateAttendanceMinutesText, not both.")
            .Must(value => value.IsValid)
            .WithMessage("Late attendance minutes must be a nonnegative whole number.")
            .OverridePropertyName("lateAttendanceMinutes");
    }
}

internal sealed class CreateLessonScheduleValidator : LessonScheduleInputValidator<CreateLessonScheduleCommand>
{
    public CreateLessonScheduleValidator() =>
        RuleFor(x => x.Input.ExpectedCurrentAcademicYearId).NotEqual(Guid.Empty)
            .WithMessage("The expected current academic year must be a nonempty UUID.")
            .OverridePropertyName("expectedCurrentAcademicYearId");
}
internal sealed class UpdateLessonScheduleValidator : LessonScheduleInputValidator<UpdateLessonScheduleCommand>;
