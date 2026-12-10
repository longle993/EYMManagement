using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListClassroomsQuery(Guid? AcademicYearId) : IRequest<IReadOnlyList<ClassroomDto>>;
public sealed record GetClassroomQuery(Guid Id) : IRequest<ClassroomDto>;
public sealed record CreateClassroomCommand(Guid? AcademicYearId, string? ClassCode, string? Name, Guid? DivisionId)
    : IRequest<ClassroomDto>;
public sealed record UpdateClassroomCommand(Guid Id, string? Name, Guid? DivisionId) : IRequest<ClassroomDto>;
public sealed record DeleteClassroomCommand(Guid Id) : IRequest;

internal sealed class ListClassroomsValidator : AbstractValidator<ListClassroomsQuery>
{
    public ListClassroomsValidator()
    {
        RuleFor(x => x.AcademicYearId).NotEqual(Guid.Empty)
            .WithMessage("The academic year filter must be a nonempty UUID.");
    }
}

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

internal sealed class UpdateClassroomValidator : AbstractValidator<UpdateClassroomCommand>
{
    public UpdateClassroomValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("A classroom name is required.");
        RuleFor(x => x.DivisionId).Must(id => id is { } value && value != Guid.Empty)
            .WithMessage("A division is required.");
    }
}

internal sealed class ClassroomUseCases(
    ICatalogRepository<Classroom> classrooms, ICatalogRepository<AcademicYear> years,
    ICatalogRepository<Division> divisions, IUnitOfWork unitOfWork)
    : IRequestHandler<ListClassroomsQuery, IReadOnlyList<ClassroomDto>>,
      IRequestHandler<GetClassroomQuery, ClassroomDto>,
      IRequestHandler<CreateClassroomCommand, ClassroomDto>,
      IRequestHandler<UpdateClassroomCommand, ClassroomDto>,
      IRequestHandler<DeleteClassroomCommand>
{
    private static readonly Expression<Func<Classroom, ClassroomDto>> Projection =
        room => new ClassroomDto(room.Id, room.AcademicYearId, room.ClassCode, room.Name, room.DivisionId);

    public Task<IReadOnlyList<ClassroomDto>> Handle(ListClassroomsQuery query, CancellationToken ct) =>
        classrooms.ListAsync(room => query.AcademicYearId == null || room.AcademicYearId == query.AcademicYearId,
            room => room.AcademicYearId, room => room.ClassCodeKey, room => room.Id, Projection, ct);

    public async Task<ClassroomDto> Handle(GetClassroomQuery query, CancellationToken ct) =>
        await classrooms.FirstOrDefaultAsync(room => room.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");

    public async Task<ClassroomDto> Handle(CreateClassroomCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var yearId = command.AcademicYearId!.Value;
        var divisionId = command.DivisionId!.Value;
        if (!await years.AnyAsync(year => year.Id == yearId, ct))
            throw CatalogException.Validation("academicYearId", "The academic year does not exist.");
        await CheckDivisionAsync(divisionId, ct);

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

    public async Task<ClassroomDto> Handle(UpdateClassroomCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var classroom = await classrooms.FirstOrDefaultForUpdateAsync(room => room.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");
        var divisionId = command.DivisionId!.Value;
        await CheckDivisionAsync(divisionId, ct);
        classroom.Update(command.Name!, divisionId);
        classrooms.Update(classroom);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new ClassroomDto(classroom.Id, classroom.AcademicYearId, classroom.ClassCode, classroom.Name,
            classroom.DivisionId);
    }

    public async Task Handle(DeleteClassroomCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var classroom = await classrooms.FirstOrDefaultForUpdateAsync(room => room.Id == command.Id, ct)
            ?? throw new CatalogException("resource_not_found");

        classrooms.Remove(classroom);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }

    private async Task CheckDivisionAsync(Guid divisionId, CancellationToken ct)
    {
        if (!await divisions.AnyAsync(division => division.Id == divisionId, ct))
            throw CatalogException.Validation("divisionId", "The division does not exist.");
    }
}
