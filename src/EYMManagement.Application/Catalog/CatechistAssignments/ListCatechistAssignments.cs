using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListCatechistAssignmentsQuery(Guid AcademicYearId, Guid? ClassroomId, Guid? CatechistId)
    : IRequest<IReadOnlyList<CatechistAssignmentDto>>;

public sealed record PageCatechistAssignmentsQuery(
    Guid AcademicYearId, Guid? ClassroomId, Guid? CatechistId, int? Page, int? PageSize)
    : IRequest<PageFiltered<CatechistAssignmentDto>>;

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

internal sealed class PageCatechistAssignmentsValidator : AbstractValidator<PageCatechistAssignmentsQuery>
{
    public PageCatechistAssignmentsValidator()
    {
        RuleFor(x => x.ClassroomId).NotEqual(Guid.Empty)
            .WithMessage("The classroom filter must be a nonempty UUID.");
        RuleFor(x => x.CatechistId).NotEqual(Guid.Empty)
            .WithMessage("The catechist filter must be a nonempty UUID.");
        this.CatalogPage(x => x.Page, x => x.PageSize);
    }
}

internal sealed class ListCatechistAssignmentsHandler(
    ICatalogRepository<CatechistAssignment> assignments, ICatalogRepository<AcademicYear> years)
    : IRequestHandler<ListCatechistAssignmentsQuery, IReadOnlyList<CatechistAssignmentDto>>
{
    public Task<IReadOnlyList<CatechistAssignmentDto>> Handle(ListCatechistAssignmentsQuery query, CancellationToken ct) =>
        CatechistAssignmentListing.Read(years, query.AcademicYearId, query.ClassroomId, query.CatechistId,
            (predicate, token) => assignments.ListAsync(predicate, CatechistAssignmentListing.Sort,
                CatechistAssignmentListing.Tie, CatechistAssignmentListing.Id, CatechistAssignmentListing.Projection, token),
            ct);
}

internal sealed class PageCatechistAssignmentsHandler(
    ICatalogRepository<CatechistAssignment> assignments, ICatalogRepository<AcademicYear> years)
    : IRequestHandler<PageCatechistAssignmentsQuery, PageFiltered<CatechistAssignmentDto>>
{
    public Task<PageFiltered<CatechistAssignmentDto>> Handle(PageCatechistAssignmentsQuery query, CancellationToken ct)
    {
        var page = CatalogPageValidation.Resolve(query.Page, query.PageSize);
        return CatechistAssignmentListing.Read(years, query.AcademicYearId, query.ClassroomId, query.CatechistId,
            (predicate, token) => assignments.PageAsync(predicate, CatechistAssignmentListing.Sort,
                CatechistAssignmentListing.Tie, CatechistAssignmentListing.Id, CatechistAssignmentListing.Projection, page, token),
            ct);
    }
}

internal static class CatechistAssignmentListing
{
    public static async Task<TResult> Read<TResult>(
        ICatalogRepository<AcademicYear> years,
        Guid academicYearId,
        Guid? classroomId,
        Guid? catechistId,
        Func<Expression<Func<CatechistAssignment, bool>>, CancellationToken, Task<TResult>> query,
        CancellationToken ct)
    {
        if (!await years.AnyAsync(year => year.Id == academicYearId, ct))
            throw new CatalogException("resource_not_found");

        return await query(
            assignment => assignment.Classroom.AcademicYearId == academicYearId
                && (classroomId == null || assignment.ClassroomId == classroomId)
                && (catechistId == null || assignment.CatechistId == catechistId),
            ct);
    }

    public static readonly Expression<Func<CatechistAssignment, string>> Sort =
        assignment => assignment.Classroom.ClassCodeKey;
    public static readonly Expression<Func<CatechistAssignment, Guid>> Tie = assignment => assignment.ClassroomId;
    public static readonly Expression<Func<CatechistAssignment, Guid>> Id = assignment => assignment.CatechistId;
    public static readonly Expression<Func<CatechistAssignment, CatechistAssignmentDto>> Projection =
        assignment => new CatechistAssignmentDto(
            assignment.Classroom.AcademicYearId, assignment.ClassroomId, assignment.CatechistId);
}
