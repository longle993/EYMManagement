using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListCatechistAssignmentsQuery(Guid AcademicYearId, Guid? ClassroomId, Guid? CatechistId)
    : IRequest<IReadOnlyList<CatechistAssignmentDto>>;

internal sealed class ListCatechistAssignmentsValidator : AbstractValidator<ListCatechistAssignmentsQuery>
{
    public ListCatechistAssignmentsValidator()
    {
        RuleFor(x => x.ClassroomId).NotEqual(Guid.Empty)
            .WithMessage("The classroom filter must be a nonempty UUID.");
        RuleFor(x => x.CatechistId).NotEqual(Guid.Empty)
            .WithMessage("The catechist filter must be a nonempty UUID.");
    }
}

internal sealed class ListCatechistAssignmentsHandler(
    ICatalogRepository<CatechistAssignment> assignments, ICatalogRepository<AcademicYear> years)
    : IRequestHandler<ListCatechistAssignmentsQuery, IReadOnlyList<CatechistAssignmentDto>>
{
    private static readonly Expression<Func<CatechistAssignment, CatechistAssignmentDto>> Projection =
        assignment => new CatechistAssignmentDto(
            assignment.Classroom.AcademicYearId, assignment.ClassroomId, assignment.CatechistId);

    public async Task<IReadOnlyList<CatechistAssignmentDto>> Handle(
        ListCatechistAssignmentsQuery query, CancellationToken ct)
    {
        var yearId = query.AcademicYearId;
        if (!await years.AnyAsync(year => year.Id == yearId, ct))
            throw new CatalogException("resource_not_found");

        return await assignments.ListAsync(
            assignment => assignment.Classroom.AcademicYearId == yearId
                && (query.ClassroomId == null || assignment.ClassroomId == query.ClassroomId)
                && (query.CatechistId == null || assignment.CatechistId == query.CatechistId),
            assignment => assignment.Classroom.ClassCodeKey, assignment => assignment.ClassroomId,
            assignment => assignment.CatechistId, Projection, ct);
    }
}
