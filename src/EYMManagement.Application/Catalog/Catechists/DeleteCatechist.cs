using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record DeleteCatechistCommand(Guid Id) : IRequest;

internal sealed class DeleteCatechistHandler(
    ICatalogRepository<Catechist> catechists,
    ICatalogRepository<CatechistAssignment> assignments,
    ICatechistAccountLinkReader accountLinks,
    IUnitOfWork unitOfWork,
    ICatechistAttendanceReferences attendance) : IRequestHandler<DeleteCatechistCommand>
{
    public async Task Handle(DeleteCatechistCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true);
        if (!await attendance.LockCatechistAsync(command.Id, ct))
            throw new CatalogException("resource_not_found");
        var catechist = await catechists.FirstOrDefaultForUpdateAsync(row => row.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        if (await assignments.AnyAsync(assignment => assignment.CatechistId == command.Id, ct)
            || await accountLinks.IsLinkedAsync(command.Id, ct)
            || await attendance.HasCatechistAttendanceAsync(command.Id, ct))
            throw new CatalogException("resource_in_use");

        catechists.Remove(catechist);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
