using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record UpdateClassroomCommand(Guid Id, string? Name, Guid? DivisionId) : IRequest<ClassroomDto>;

internal sealed class UpdateClassroomValidator : AbstractValidator<UpdateClassroomCommand>
{
    public UpdateClassroomValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("A classroom name is required.");
        RuleFor(x => x.DivisionId).Must(id => id is { } value && value != Guid.Empty)
            .WithMessage("A division is required.");
    }
}

internal sealed class UpdateClassroomHandler(
    ICatalogRepository<Classroom> classrooms,
    ICatalogRepository<Division> divisions,
    IUnitOfWork unitOfWork) : IRequestHandler<UpdateClassroomCommand, ClassroomDto>
{
    public async Task<ClassroomDto> Handle(UpdateClassroomCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true);
        var classroom = await classrooms.FirstOrDefaultForUpdateAsync(room => room.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        var divisionId = command.DivisionId!.Value;
        await ClassroomRules.RequireDivisionAsync(divisions, divisionId, ct);
        classroom.Update(command.Name!, divisionId);
        classrooms.Update(classroom);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new ClassroomDto(classroom.Id, classroom.AcademicYearId, classroom.ClassCode, classroom.Name,
            classroom.DivisionId);
    }
}
