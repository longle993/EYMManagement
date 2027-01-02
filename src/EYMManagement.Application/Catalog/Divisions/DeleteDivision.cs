using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record DeleteDivisionCommand(Guid Id) : IRequest;

internal sealed class DeleteDivisionHandler(
    ICatalogRepository<Division> divisions, ICatalogRepository<Classroom> classrooms, IUnitOfWork unitOfWork)
    : IRequestHandler<DeleteDivisionCommand>
{
    public async Task Handle(DeleteDivisionCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true);
        var division = await divisions.FirstOrDefaultForUpdateAsync(candidate => candidate.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        if (await classrooms.AnyAsync(room => room.DivisionId == division.Id, ct))
            throw new CatalogException("resource_in_use");

        divisions.Remove(division);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
