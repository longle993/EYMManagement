using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record UpdateCatechistCommand(
    Guid Id, string? SaintName, string? SurnameAndMiddleName, string? GivenName, DateOnly? DateOfBirth)
    : IRequest<CatechistDto>;

internal sealed class UpdateCatechistValidator : AbstractValidator<UpdateCatechistCommand>
{
    public UpdateCatechistValidator(TimeProvider clock)
    {
        RuleFor(x => x.SurnameAndMiddleName).RequiredName("A surname and middle name is required.");
        RuleFor(x => x.GivenName).RequiredName("A given name is required.");
        RuleFor(x => x.DateOfBirth).BirthDate(clock);
    }
}

internal sealed class UpdateCatechistHandler(ICatalogRepository<Catechist> catechists, IUnitOfWork unitOfWork)
    : IRequestHandler<UpdateCatechistCommand, CatechistDto>
{
    public async Task<CatechistDto> Handle(UpdateCatechistCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true);
        var catechist = await catechists.FirstOrDefaultForUpdateAsync(row => row.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        catechist.Update(command.SaintName, command.SurnameAndMiddleName!, command.GivenName!,
            command.DateOfBirth!.Value);
        catechists.Update(catechist);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new CatechistDto(catechist.Id, catechist.SaintName, catechist.SurnameAndMiddleName,
            catechist.GivenName, catechist.DateOfBirth);
    }
}
