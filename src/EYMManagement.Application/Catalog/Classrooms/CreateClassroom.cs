using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateClassroomCommand(Guid? AcademicYearId, string? ClassCode, string? Name, Guid? DivisionId)
    : IRequest<ClassroomDto>;

internal sealed class CreateClassroomValidator : AbstractValidator<CreateClassroomCommand>
{
    public CreateClassroomValidator()
    {
        RuleFor(x => x.AcademicYearId).Must(id => id is { } value && value != Guid.Empty)
            .WithMessage("An academic year is required.");
        RuleFor(x => x.ClassCode).NotEmpty().WithMessage("A class code is required.");
        RuleFor(x => x.Name).NotEmpty().WithMessage("A classroom name is required.");
        RuleFor(x => x.DivisionId).Must(id => id is { } value && value != Guid.Empty)
            .WithMessage("A division is required.");
    }
}

internal sealed class CreateClassroomHandler(
    ICatalogRepository<Classroom> classrooms,
    ICatalogRepository<AcademicYear> years,
    ICatalogRepository<Division> divisions,
    IUnitOfWork unitOfWork) : IRequestHandler<CreateClassroomCommand, ClassroomDto>
{
    public async Task<ClassroomDto> Handle(CreateClassroomCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var yearId = command.AcademicYearId!.Value;
        var divisionId = command.DivisionId!.Value;
        if (!await years.AnyAsync(year => year.Id == yearId, ct))
            throw CatalogException.Validation("academicYearId", "The academic year does not exist.");
        await ClassroomRules.RequireDivisionAsync(divisions, divisionId, ct);

        var classroom = new Classroom(yearId, command.ClassCode!, command.Name!, divisionId);
        if (await classrooms.AnyAsync(room => room.AcademicYearId == yearId
            && room.ClassCodeKey == classroom.ClassCodeKey, ct))
            throw new CatalogException("duplicate_class_code");

        classrooms.Add(classroom);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new ClassroomDto(classroom.Id, classroom.AcademicYearId, classroom.ClassCode, classroom.Name,
            classroom.DivisionId);
    }
}
