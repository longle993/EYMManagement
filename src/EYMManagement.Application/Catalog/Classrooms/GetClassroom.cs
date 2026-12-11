using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetClassroomQuery(Guid Id) : IRequest<ClassroomDto>;

internal sealed class GetClassroomHandler(ICatalogRepository<Classroom> classrooms)
    : IRequestHandler<GetClassroomQuery, ClassroomDto>
{
    private static readonly Expression<Func<Classroom, ClassroomDto>> Projection =
        room => new ClassroomDto(room.Id, room.AcademicYearId, room.ClassCode, room.Name, room.DivisionId);

    public async Task<ClassroomDto> Handle(GetClassroomQuery query, CancellationToken ct) =>
        await classrooms.FirstOrDefaultAsync(room => room.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");
}
