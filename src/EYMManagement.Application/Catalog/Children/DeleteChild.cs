using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record DeleteChildCommand(Guid Id) : IRequest;

internal sealed class DeleteChildHandler(
    ICatalogRepository<Child> children,
    ICatalogRepository<ChildEnrollment> enrollments,
    IUnitOfWork unitOfWork)
    : IRequestHandler<DeleteChildCommand>
{
    public async Task Handle(DeleteChildCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var child = await children.FirstOrDefaultForUpdateAsync(row => row.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        if (await enrollments.AnyAsync(enrollment => enrollment.ChildId == command.Id, ct))
            throw new CatalogException("resource_in_use");

        children.Remove(child);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
