using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListClassroomsQuery(Guid? AcademicYearId) : IRequest<IReadOnlyList<ClassroomDto>>;

internal sealed class ListClassroomsValidator : AbstractValidator<ListClassroomsQuery>
{
    public ListClassroomsValidator()
    {
        RuleFor(x => x.AcademicYearId).NotEqual(Guid.Empty)
            .WithMessage("The academic year filter must be a nonempty UUID.");
    }
}

internal sealed class ListClassroomsHandler(ICatalogRepository<Classroom> classrooms)
    : IRequestHandler<ListClassroomsQuery, IReadOnlyList<ClassroomDto>>
{
    private static readonly Expression<Func<Classroom, ClassroomDto>> Projection =
        room => new ClassroomDto(room.Id, room.AcademicYearId, room.ClassCode, room.Name, room.DivisionId);

    public Task<IReadOnlyList<ClassroomDto>> Handle(ListClassroomsQuery query, CancellationToken ct) =>
        classrooms.ListAsync(room => query.AcademicYearId == null || room.AcademicYearId == query.AcademicYearId,
            room => room.AcademicYearId, room => room.ClassCodeKey, room => room.Id, Projection, ct);
}
