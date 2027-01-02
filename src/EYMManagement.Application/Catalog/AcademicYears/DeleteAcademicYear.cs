using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record DeleteAcademicYearCommand(Guid Id) : IRequest;

internal sealed class DeleteAcademicYearHandler(
    ICatalogRepository<AcademicYear> years, ICatalogRepository<Classroom> classrooms, IUnitOfWork unitOfWork,
    IAttendanceRosterStore rosters)
    : IRequestHandler<DeleteAcademicYearCommand>
{
    public async Task Handle(DeleteAcademicYearCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct);
        var year = await years.FirstOrDefaultForUpdateAsync(candidate => candidate.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        if (year.IsCurrent)
            throw new CatalogException("current_academic_year_requires_replacement");
        if (await classrooms.AnyAsync(room => room.AcademicYearId == year.Id, ct))
            throw new CatalogException("resource_in_use");

        await rosters.RequireYearRangeAsync(year.Id, null, null, ct);
        years.Remove(year);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
