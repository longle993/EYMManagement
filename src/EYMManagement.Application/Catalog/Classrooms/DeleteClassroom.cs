using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record DeleteClassroomCommand(Guid Id) : IRequest;

internal sealed class DeleteClassroomHandler(
    ICatalogRepository<Classroom> classrooms,
    ICatalogRepository<CatechistAssignment> assignments,
    ICatalogRepository<ChildEnrollment> enrollments,
    IUnitOfWork unitOfWork) : IRequestHandler<DeleteClassroomCommand>
{
    public async Task Handle(DeleteClassroomCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true);
        var classroom = await classrooms.FirstOrDefaultForUpdateAsync(room => room.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        if (await assignments.AnyAsync(assignment => assignment.ClassroomId == command.Id, ct)
            || await enrollments.AnyAsync(enrollment => enrollment.ClassroomId == command.Id, ct))
            throw new CatalogException("resource_in_use");

        classrooms.Remove(classroom);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
