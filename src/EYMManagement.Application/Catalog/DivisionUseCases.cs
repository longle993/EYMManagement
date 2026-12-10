using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListDivisionsQuery : IRequest<IReadOnlyList<DivisionDto>>;
public sealed record GetDivisionQuery(Guid Id) : IRequest<DivisionDto>;
public sealed record CreateDivisionCommand(string? Name) : IRequest<DivisionDto>;
public sealed record UpdateDivisionCommand(Guid Id, string? Name) : IRequest<DivisionDto>;
public sealed record DeleteDivisionCommand(Guid Id) : IRequest;

internal sealed class CreateDivisionValidator : AbstractValidator<CreateDivisionCommand>
{
    public CreateDivisionValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("A division name is required.");
    }
}

internal sealed class UpdateDivisionValidator : AbstractValidator<UpdateDivisionCommand>
{
    public UpdateDivisionValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("A division name is required.");
    }
}

internal sealed class DivisionUseCases(
    ICatalogRepository<Division> divisions, ICatalogRepository<Classroom> classrooms, IUnitOfWork unitOfWork)
    : IRequestHandler<ListDivisionsQuery, IReadOnlyList<DivisionDto>>,
      IRequestHandler<GetDivisionQuery, DivisionDto>,
      IRequestHandler<CreateDivisionCommand, DivisionDto>,
      IRequestHandler<UpdateDivisionCommand, DivisionDto>,
      IRequestHandler<DeleteDivisionCommand>
{
    private static readonly Expression<Func<Division, DivisionDto>> Projection =
        division => new DivisionDto(division.Id, division.Name);

    public Task<IReadOnlyList<DivisionDto>> Handle(ListDivisionsQuery query, CancellationToken ct) =>
        divisions.ListAsync(division => true, division => division.NameKey, division => division.Id,
            division => division.Id, Projection, ct);

    public async Task<DivisionDto> Handle(GetDivisionQuery query, CancellationToken ct) =>
        await divisions.FirstOrDefaultAsync(division => division.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");

    public async Task<DivisionDto> Handle(CreateDivisionCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var division = new Division(command.Name!);
        if (await divisions.AnyAsync(other => other.NameKey == division.NameKey, ct))
            throw new CatalogException("duplicate_name");

        divisions.Add(division);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new DivisionDto(division.Id, division.Name);
    }

    public async Task<DivisionDto> Handle(UpdateDivisionCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var division = await divisions.FirstOrDefaultForUpdateAsync(division => division.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        var nameKey = CatalogText.Key(command.Name!);
        if (await divisions.AnyAsync(other => other.Id != division.Id && other.NameKey == nameKey, ct))
            throw new CatalogException("duplicate_name");

        division.Rename(command.Name!);
        divisions.Update(division);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new DivisionDto(division.Id, division.Name);
    }

    public async Task Handle(DeleteDivisionCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var division = await divisions.FirstOrDefaultForUpdateAsync(division => division.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        if (await classrooms.AnyAsync(room => room.DivisionId == division.Id, ct))
            throw new CatalogException("resource_in_use");

        divisions.Remove(division);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
