using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListClassroomsQuery(Guid? AcademicYearId) : IRequest<IReadOnlyList<ClassroomDto>>;

public sealed record PageClassroomsQuery(
    Guid? AcademicYearId,
    int? Page,
    int? PageSize,
    Guid? DivisionId = null,
    string? Search = null,
    ClassroomSort? Sort = null)
    : IRequest<PageFiltered<ClassroomDto>>;

internal sealed class ListClassroomsValidator : AbstractValidator<ListClassroomsQuery>
{
    public ListClassroomsValidator() =>
        RuleFor(x => x.AcademicYearId).NotEqual(Guid.Empty)
            .WithMessage("The academic year filter must be a nonempty UUID.");
}

internal sealed class PageClassroomsValidator : AbstractValidator<PageClassroomsQuery>
{
    public PageClassroomsValidator()
    {
        RuleFor(x => x.AcademicYearId).NotEqual(Guid.Empty)
            .WithMessage("The academic year filter must be a nonempty UUID.");
        RuleFor(x => x.DivisionId).NotEqual(Guid.Empty)
            .WithMessage("The division filter must be a nonempty UUID.");
        this.CatalogPage(x => x.Page, x => x.PageSize);
    }
}

internal sealed class ListClassroomsHandler(
    ICatalogRepository<Classroom> classrooms,
    IYearReadScope yearReadScope)
    : IRequestHandler<ListClassroomsQuery, IReadOnlyList<ClassroomDto>>
{
    public async Task<IReadOnlyList<ClassroomDto>> Handle(ListClassroomsQuery query, CancellationToken ct)
    {
        var scope = await yearReadScope.ResolveAsync(ct);
        var yearFilter = scope.ApplyOptionalFilter(query.AcademicYearId);
        if (yearFilter.IsEmpty)
            return Array.Empty<ClassroomDto>();

        return await classrooms.ListAsync(ClassroomListing.Predicate(yearFilter.AcademicYearId), ClassroomListing.Sort,
            ClassroomListing.Tie, ClassroomListing.Id, ClassroomListing.Projection, ct);
    }
}

internal sealed class PageClassroomsHandler(
    ICatalogRepository<Classroom> classrooms,
    IYearReadScope yearReadScope)
    : IRequestHandler<PageClassroomsQuery, PageFiltered<ClassroomDto>>
{
    public async Task<PageFiltered<ClassroomDto>> Handle(PageClassroomsQuery query, CancellationToken ct)
    {
        var page = CatalogPageValidation.Resolve(query.Page, query.PageSize);
        var scope = await yearReadScope.ResolveAsync(ct);
        var yearFilter = scope.ApplyOptionalFilter(query.AcademicYearId);
        if (yearFilter.IsEmpty)
            return new PageFiltered<ClassroomDto>(Array.Empty<ClassroomDto>(), page.Number, page.Size, 0);

        if (query.DivisionId is null &&
            string.IsNullOrWhiteSpace(query.Search) &&
            query.Sort is null)
        {
            return await classrooms.PageAsync(ClassroomListing.Predicate(yearFilter.AcademicYearId), ClassroomListing.Sort,
                ClassroomListing.Tie, ClassroomListing.Id, ClassroomListing.Projection, page, ct);
        }

        return await classrooms.PageFilteredAsync<ClassroomPageFilter, ClassroomDto>(
            new ClassroomPageFilter(yearFilter.AcademicYearId, query.DivisionId, query.Search, query.Sort),
            page,
            ct);
    }
}

internal static class ClassroomListing
{
    public static Expression<Func<Classroom, bool>> Predicate(Guid? academicYearId) =>
        room => academicYearId == null || room.AcademicYearId == academicYearId;

    public static readonly Expression<Func<Classroom, Guid>> Sort = room => room.AcademicYearId;
    public static readonly Expression<Func<Classroom, string>> Tie = room => room.ClassCodeKey;
    public static readonly Expression<Func<Classroom, Guid>> Id = room => room.Id;
    public static readonly Expression<Func<Classroom, ClassroomDto>> Projection =
        room => new ClassroomDto(room.Id, room.AcademicYearId, room.ClassCode, room.Name, room.DivisionId);
}
