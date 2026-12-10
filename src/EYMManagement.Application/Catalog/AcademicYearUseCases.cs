using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListAcademicYearsQuery : IRequest<IReadOnlyList<AcademicYearDto>>;
public sealed record GetAcademicYearQuery(Guid Id) : IRequest<AcademicYearDto>;
public sealed record CreateAcademicYearCommand(string? Name, DateOnly? StartDate, DateOnly? EndDate)
    : IRequest<AcademicYearDto>;
public sealed record UpdateAcademicYearCommand(Guid Id, string? Name, DateOnly? StartDate, DateOnly? EndDate)
    : IRequest<AcademicYearDto>;
public sealed record DeleteAcademicYearCommand(Guid Id) : IRequest;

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

internal sealed class AcademicYearUseCases(
    ICatalogRepository<AcademicYear> years, ICatalogRepository<Classroom> classrooms, IUnitOfWork unitOfWork)
    : IRequestHandler<ListAcademicYearsQuery, IReadOnlyList<AcademicYearDto>>,
      IRequestHandler<GetAcademicYearQuery, AcademicYearDto>,
      IRequestHandler<CreateAcademicYearCommand, AcademicYearDto>,
      IRequestHandler<UpdateAcademicYearCommand, AcademicYearDto>,
      IRequestHandler<DeleteAcademicYearCommand>
{
    private static readonly Expression<Func<AcademicYear, AcademicYearDto>> Projection =
        year => new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);

    public Task<IReadOnlyList<AcademicYearDto>> Handle(ListAcademicYearsQuery query, CancellationToken ct) =>
        years.ListAsync(year => true, year => year.NameKey, year => year.Id, year => year.Id, Projection, ct);

    public async Task<AcademicYearDto> Handle(GetAcademicYearQuery query, CancellationToken ct) =>
        await years.FirstOrDefaultAsync(year => year.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");

    public async Task<AcademicYearDto> Handle(CreateAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var year = new AcademicYear(command.Name!, command.StartDate!.Value, command.EndDate!.Value);
        await CheckConflictsAsync(year.Id, year.NameKey, year.StartDate, year.EndDate, ct);
        years.Add(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);
    }

    public async Task<AcademicYearDto> Handle(UpdateAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var year = await years.FirstOrDefaultForUpdateAsync(year => year.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        var startDate = command.StartDate!.Value;
        var endDate = command.EndDate!.Value;
        await CheckConflictsAsync(year.Id, CatalogText.Key(command.Name!), startDate, endDate, ct);
        year.Update(command.Name!, startDate, endDate);
        years.Update(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);
    }

    public async Task Handle(DeleteAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var year = await years.FirstOrDefaultForUpdateAsync(year => year.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        if (await classrooms.AnyAsync(room => room.AcademicYearId == year.Id, ct))
            throw new CatalogException("resource_in_use");

        years.Remove(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }

    private async Task CheckConflictsAsync(Guid id, string nameKey, DateOnly startDate, DateOnly endDate,
        CancellationToken ct)
    {
        if (await years.AnyAsync(other => other.Id != id && other.NameKey == nameKey, ct))
            throw new CatalogException("duplicate_name");

        if (await years.AnyAsync(other => other.Id != id && other.StartDate <= endDate && startDate <= other.EndDate, ct))
            throw new CatalogException("overlapping_academic_year");
    }
}
