using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListDivisionsQuery(Guid? AcademicYearId = null) : IRequest<IReadOnlyList<DivisionDto>>;

public sealed record PageDivisionsQuery(int? Page, int? PageSize) : IRequest<PageFiltered<DivisionDto>>;

internal sealed class PageDivisionsValidator : AbstractValidator<PageDivisionsQuery>
{
    public PageDivisionsValidator() => this.CatalogPage(x => x.Page, x => x.PageSize);
}

internal sealed class ListDivisionsValidator : AbstractValidator<ListDivisionsQuery>
{
    public ListDivisionsValidator() =>
        RuleFor(query => query.AcademicYearId).NotEqual(Guid.Empty)
            .WithMessage("The academic year filter must be a nonempty UUID.");
}

internal sealed class ListDivisionsHandler(
    ICatalogRepository<Division> divisions, ICatalogRepository<Classroom> classrooms, IYearReadScope yearReadScope)
    : IRequestHandler<ListDivisionsQuery, IReadOnlyList<DivisionDto>>
{
    public async Task<IReadOnlyList<DivisionDto>> Handle(ListDivisionsQuery query, CancellationToken ct)
    {
        var predicate = DivisionListing.Predicate;
        if (query.AcademicYearId is { } yearId)
        {
            if (!(await yearReadScope.ResolveAsync(ct)).Allows(yearId))
                return [];

            var ids = (await classrooms.ListAsync(room => room.AcademicYearId == yearId,
                ClassroomListing.Sort, ClassroomListing.Tie, ClassroomListing.Id, room => room.DivisionId, ct))
                .Distinct().ToArray();
            if (ids.Length == 0)
                return [];
            predicate = division => ids.Contains(division.Id);
        }
        return await divisions.ListAsync(predicate, DivisionListing.Sort, DivisionListing.Tie,
            DivisionListing.Id, DivisionListing.Projection, ct);
    }
}

internal sealed class PageDivisionsHandler(ICatalogRepository<Division> divisions)
    : IRequestHandler<PageDivisionsQuery, PageFiltered<DivisionDto>>
{
    public Task<PageFiltered<DivisionDto>> Handle(PageDivisionsQuery query, CancellationToken ct) =>
        divisions.PageAsync(DivisionListing.Predicate, DivisionListing.Sort, DivisionListing.Tie,
            DivisionListing.Id, DivisionListing.Projection, CatalogPageValidation.Resolve(query.Page, query.PageSize), ct);
}

internal static class DivisionListing
{
    public static readonly Expression<Func<Division, bool>> Predicate = division => true;
    public static readonly Expression<Func<Division, string>> Sort = division => division.NameKey;
    public static readonly Expression<Func<Division, Guid>> Tie = division => division.Id;
    public static readonly Expression<Func<Division, Guid>> Id = division => division.Id;
    public static readonly Expression<Func<Division, DivisionDto>> Projection =
        division => new DivisionDto(division.Id, division.Name);
}
