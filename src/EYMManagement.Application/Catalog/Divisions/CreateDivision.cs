using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateDivisionCommand(string? Name) : IRequest<DivisionDto>;

internal sealed class CreateDivisionValidator : AbstractValidator<CreateDivisionCommand>
{
    public CreateDivisionValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("A division name is required.");
    }
}

internal sealed class CreateDivisionHandler(ICatalogRepository<Division> divisions, IUnitOfWork unitOfWork)
    : IRequestHandler<CreateDivisionCommand, DivisionDto>
{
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
}
