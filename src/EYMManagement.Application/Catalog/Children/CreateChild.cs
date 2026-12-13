using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateChildCommand(
    string? SaintName, string? SurnameAndMiddleName, string? GivenName, DateOnly? DateOfBirth, string? ParentPhone)
    : IRequest<ChildDto>;

internal sealed class CreateChildValidator : AbstractValidator<CreateChildCommand>
{
    public CreateChildValidator(TimeProvider clock)
    {
        RuleFor(x => x.SurnameAndMiddleName).RequiredName("A surname and middle name is required.");
        RuleFor(x => x.GivenName).RequiredName("A given name is required.");
        RuleFor(x => x.DateOfBirth).BirthDate(clock);
        RuleFor(x => x.ParentPhone).ParentPhone();
    }
}

internal sealed class CreateChildHandler(ICatalogRepository<Child> children, IUnitOfWork unitOfWork)
    : IRequestHandler<CreateChildCommand, ChildDto>
{
    public async Task<ChildDto> Handle(CreateChildCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var child = new Child(command.SaintName, command.SurnameAndMiddleName!, command.GivenName!,
            command.DateOfBirth!.Value, command.ParentPhone);
        children.Add(child);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new ChildDto(child.Id, child.SaintName, child.SurnameAndMiddleName, child.GivenName,
            child.DateOfBirth, child.ParentPhone);
    }
}
