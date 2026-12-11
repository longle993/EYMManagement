using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateAcademicYearCommand(string? Name, DateOnly? StartDate, DateOnly? EndDate)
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

internal sealed class CreateAcademicYearHandler(ICatalogRepository<AcademicYear> years, IUnitOfWork unitOfWork)
    : IRequestHandler<CreateAcademicYearCommand, AcademicYearDto>
{
    public async Task<AcademicYearDto> Handle(CreateAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var year = new AcademicYear(command.Name!, command.StartDate!.Value, command.EndDate!.Value);
        await AcademicYearRules.RejectConflictsAsync(years, year.Id, year.NameKey, year.StartDate, year.EndDate, ct);
        years.Add(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);
    }
}
