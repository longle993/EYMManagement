using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public enum CurrentAcademicYearUpdateMode
{
    Keep,
    Select,
    RequireNonCurrent
}

public sealed record UpdateAcademicYearCommand(
    Guid Id,
    string? Name,
    DateOnly? StartDate,
    DateOnly? EndDate,
    CurrentAcademicYearUpdateMode CurrentSelection = CurrentAcademicYearUpdateMode.Keep)
    : IRequest<AcademicYearDto>;

internal sealed class UpdateAcademicYearValidator : AbstractValidator<UpdateAcademicYearCommand>
{
    public UpdateAcademicYearValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("An academic year name is required.");
        RuleFor(x => x.StartDate).NotNull().WithMessage("A start date is required.");
        RuleFor(x => x.EndDate).NotNull().WithMessage("An end date is required.")
            .Must((x, endDate) => endDate is null || x.StartDate is null || endDate >= x.StartDate)
            .WithMessage("The end date must be on or after the start date.");
    }
}

internal sealed class UpdateAcademicYearHandler(
    ICatalogRepository<AcademicYear> years,
    IUnitOfWork unitOfWork,
    ICurrentActor actor,
    IAccessPolicyReader access,
    IAttendanceRosterStore rosters)
    : IRequestHandler<UpdateAcademicYearCommand, AcademicYearDto>
{
    public async Task<AcademicYearDto> Handle(UpdateAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        if (command.CurrentSelection == CurrentAcademicYearUpdateMode.Select)
        {
            await AcademicYearRules.RequireGrantsAsync(
                actor, access, ct, CatalogActions.Update);
        }

        var year = await years.FirstOrDefaultForUpdateAsync(candidate => candidate.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        var startDate = command.StartDate!.Value;
        var endDate = command.EndDate!.Value;
        await AcademicYearRules.RejectConflictsAsync(years, year.Id, CatalogText.Key(command.Name!), startDate, endDate, ct);

        if (command.CurrentSelection == CurrentAcademicYearUpdateMode.RequireNonCurrent && year.IsCurrent)
            throw new CatalogException("current_academic_year_requires_replacement");

        if (command.CurrentSelection == CurrentAcademicYearUpdateMode.Select && !year.IsCurrent)
            await AcademicYearRules.ClearDifferentCurrentAsync(years, unitOfWork, year.Id, ct);

        await rosters.RequireYearRangeAsync(year.Id, startDate, endDate, ct);
        year.Update(command.Name!, startDate, endDate);
        if (command.CurrentSelection == CurrentAcademicYearUpdateMode.Select)
            year.MarkCurrent();

        years.Update(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return AcademicYearDto.From(year);
    }
}
