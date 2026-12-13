using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record UpdateChildCommand(
    Guid Id, string? SaintName, string? SurnameAndMiddleName, string? GivenName, DateOnly? DateOfBirth,
    string? ParentPhone) : IRequest<ChildDto>;

internal sealed class UpdateChildValidator : AbstractValidator<UpdateChildCommand>
{
    public UpdateChildValidator(TimeProvider clock)
    {
        RuleFor(x => x.SurnameAndMiddleName).RequiredName("A surname and middle name is required.");
        RuleFor(x => x.GivenName).RequiredName("A given name is required.");
        RuleFor(x => x.DateOfBirth).BirthDate(clock);
        RuleFor(x => x.ParentPhone).ParentPhone();
    }
}

internal sealed class UpdateChildHandler(ICatalogRepository<Child> children, IUnitOfWork unitOfWork)
    : IRequestHandler<UpdateChildCommand, ChildDto>
{
    public async Task<ChildDto> Handle(UpdateChildCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var child = await children.FirstOrDefaultForUpdateAsync(row => row.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        child.Update(command.SaintName, command.SurnameAndMiddleName!, command.GivenName!,
            command.DateOfBirth!.Value, command.ParentPhone);
        children.Update(child);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new ChildDto(child.Id, child.SaintName, child.SurnameAndMiddleName, child.GivenName,
            child.DateOfBirth, child.ParentPhone);
    }
}
