using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateCatechistAssignmentCommand(Guid AcademicYearId, Guid? ClassroomId, Guid? CatechistId)
    : IRequest;

internal sealed class CreateCatechistAssignmentValidator : AbstractValidator<CreateCatechistAssignmentCommand>
{
    public CreateCatechistAssignmentValidator()
    {
        RuleFor(x => x.ClassroomId).Must(id => id is { } value && value != Guid.Empty)
            .WithMessage("A classroom is required.");
        RuleFor(x => x.CatechistId).Must(id => id is { } value && value != Guid.Empty)
            .WithMessage("A catechist is required.");
    }
}

internal sealed class CreateCatechistAssignmentHandler(
    ICatalogRepository<CatechistAssignment> assignments,
    ICatalogRepository<AcademicYear> years,
    ICatalogRepository<Classroom> classrooms,
    ICatalogRepository<Catechist> catechists,
    IUnitOfWork unitOfWork) : IRequestHandler<CreateCatechistAssignmentCommand>
{
    public async Task Handle(CreateCatechistAssignmentCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true, yearId: command.AcademicYearId);
        var yearId = command.AcademicYearId;
        var classroomId = command.ClassroomId!.Value;
        var catechistId = command.CatechistId!.Value;
        if (!await years.AnyAsync(year => year.Id == yearId, ct))
            throw new CatalogException("resource_not_found");

        if (!await classrooms.AnyAsync(room => room.Id == classroomId, ct))
            throw CatalogException.Validation("classroomId", "The classroom does not exist.");

        if (!await classrooms.AnyAsync(room => room.Id == classroomId && room.AcademicYearId == yearId, ct))
            throw CatalogException.Validation("classroomId", "The classroom belongs to a different academic year.");

        if (!await catechists.AnyAsync(catechist => catechist.Id == catechistId, ct))
            throw CatalogException.Validation("catechistId", "The catechist does not exist.");

        if (await assignments.AnyAsync(
                assignment => assignment.ClassroomId == classroomId && assignment.CatechistId == catechistId, ct))
            throw new CatalogException("duplicate_assignment");

        assignments.Add(new CatechistAssignment(classroomId, catechistId));
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
