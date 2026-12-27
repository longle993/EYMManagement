using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateAcademicYearCommand(
    string? Name, DateOnly? StartDate, DateOnly? EndDate, bool SelectAsCurrent = false)
    : IRequest<AcademicYearDto>;

internal sealed class CreateAcademicYearValidator : AbstractValidator<CreateAcademicYearCommand>
{
    public CreateAcademicYearValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("An academic year name is required.");
        RuleFor(x => x.StartDate).NotNull().WithMessage("A start date is required.");
        RuleFor(x => x.EndDate).NotNull().WithMessage("An end date is required.")
            .Must((x, endDate) => endDate is null || x.StartDate is null || endDate >= x.StartDate)
            .WithMessage("The end date must be on or after the start date.");
    }
}

internal sealed class CreateAcademicYearHandler(
    ICatalogRepository<AcademicYear> years,
    IUnitOfWork unitOfWork,
    ICurrentActor actor,
    IAccessPolicyReader access)
    : IRequestHandler<CreateAcademicYearCommand, AcademicYearDto>
{
    public async Task<AcademicYearDto> Handle(CreateAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        if (command.SelectAsCurrent)
        {
            await AcademicYearRules.RequireGrantsAsync(
                actor, access, ct, CatalogActions.Create, CatalogActions.Update);
        }

        var year = new AcademicYear(command.Name!, command.StartDate!.Value, command.EndDate!.Value);
        await AcademicYearRules.RejectConflictsAsync(years, year.Id, year.NameKey, year.StartDate, year.EndDate, ct);
        if (command.SelectAsCurrent)
        {
            await AcademicYearRules.ClearDifferentCurrentAsync(years, unitOfWork, year.Id, ct);
            year.MarkCurrent();
        }

        years.Add(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return AcademicYearDto.From(year);
    }
}
