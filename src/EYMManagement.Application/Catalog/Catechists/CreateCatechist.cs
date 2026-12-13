using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateCatechistCommand(
    string? SaintName, string? SurnameAndMiddleName, string? GivenName, DateOnly? DateOfBirth)
    : IRequest<CatechistDto>;

internal sealed class CreateCatechistValidator : AbstractValidator<CreateCatechistCommand>
{
    public CreateCatechistValidator(TimeProvider clock)
    {
        RuleFor(x => x.SurnameAndMiddleName).RequiredName("A surname and middle name is required.");
        RuleFor(x => x.GivenName).RequiredName("A given name is required.");
        RuleFor(x => x.DateOfBirth).BirthDate(clock);
    }
}

internal sealed class CreateCatechistHandler(ICatalogRepository<Catechist> catechists, IUnitOfWork unitOfWork)
    : IRequestHandler<CreateCatechistCommand, CatechistDto>
{
    public async Task<CatechistDto> Handle(CreateCatechistCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var catechist = new Catechist(command.SaintName, command.SurnameAndMiddleName!, command.GivenName!,
            command.DateOfBirth!.Value);
        catechists.Add(catechist);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new CatechistDto(catechist.Id, catechist.SaintName, catechist.SurnameAndMiddleName,
            catechist.GivenName, catechist.DateOfBirth);
    }
}
