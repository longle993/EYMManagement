using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record DeleteCatechistAssignmentCommand(Guid AcademicYearId, Guid ClassroomId, Guid CatechistId)
    : IRequest;

internal sealed class DeleteCatechistAssignmentHandler(
    ICatalogRepository<CatechistAssignment> assignments,
    ICatalogRepository<AcademicYear> years,
    ICatalogRepository<Classroom> classrooms,
    IUnitOfWork unitOfWork) : IRequestHandler<DeleteCatechistAssignmentCommand>
{
    public async Task Handle(DeleteCatechistAssignmentCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true, yearId: command.AcademicYearId);
        var yearId = command.AcademicYearId;
        var classroomId = command.ClassroomId;
        var catechistId = command.CatechistId;
        if (!await years.AnyAsync(year => year.Id == yearId, ct))
            throw new CatalogException("resource_not_found");

        if (!await classrooms.AnyAsync(room => room.Id == classroomId, ct))
            throw new CatalogException("resource_not_found");

        if (!await classrooms.AnyAsync(room => room.Id == classroomId && room.AcademicYearId == yearId, ct))
            throw CatalogException.Validation("classroomId", "The classroom belongs to a different academic year.");

        var assignment = await assignments.FirstOrDefaultForUpdateAsync(
            row => row.ClassroomId == classroomId && row.CatechistId == catechistId, ct)
            ?? throw new CatalogException("resource_not_found");
        assignments.Remove(assignment);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
