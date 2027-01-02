using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record UpdateDivisionCommand(Guid Id, string? Name) : IRequest<DivisionDto>;

internal sealed class UpdateDivisionValidator : AbstractValidator<UpdateDivisionCommand>
{
    public UpdateDivisionValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("A division name is required.");
    }
}

internal sealed class UpdateDivisionHandler(ICatalogRepository<Division> divisions, IUnitOfWork unitOfWork)
    : IRequestHandler<UpdateDivisionCommand, DivisionDto>
{
    public async Task<DivisionDto> Handle(UpdateDivisionCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true);
        var division = await divisions.FirstOrDefaultForUpdateAsync(candidate => candidate.Id == command.Id, ct)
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
}
