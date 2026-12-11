using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record UpdateAcademicYearCommand(Guid Id, string? Name, DateOnly? StartDate, DateOnly? EndDate)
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

internal sealed class UpdateAcademicYearHandler(ICatalogRepository<AcademicYear> years, IUnitOfWork unitOfWork)
    : IRequestHandler<UpdateAcademicYearCommand, AcademicYearDto>
{
    public async Task<AcademicYearDto> Handle(UpdateAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var year = await years.FirstOrDefaultForUpdateAsync(candidate => candidate.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        var startDate = command.StartDate!.Value;
        var endDate = command.EndDate!.Value;
        await AcademicYearRules.RejectConflictsAsync(years, year.Id, CatalogText.Key(command.Name!), startDate, endDate, ct);
        year.Update(command.Name!, startDate, endDate);
        years.Update(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);
    }
}
