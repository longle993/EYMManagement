using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListAcademicYearsQuery : IRequest<IReadOnlyList<AcademicYearDto>>;

public sealed record PageAcademicYearsQuery(int? Page, int? PageSize) : IRequest<PageFiltered<AcademicYearDto>>;

internal sealed class PageAcademicYearsValidator : AbstractValidator<PageAcademicYearsQuery>
{
    public PageAcademicYearsValidator() => this.CatalogPage(x => x.Page, x => x.PageSize);
}

internal sealed class ListAcademicYearsHandler(ICatalogRepository<AcademicYear> years)
    : IRequestHandler<ListAcademicYearsQuery, IReadOnlyList<AcademicYearDto>>
{
    public Task<IReadOnlyList<AcademicYearDto>> Handle(ListAcademicYearsQuery query, CancellationToken ct) =>
        years.ListAsync(AcademicYearListing.Predicate, AcademicYearListing.Sort, AcademicYearListing.Tie,
            AcademicYearListing.Id, AcademicYearListing.Projection, ct);
}

internal sealed class PageAcademicYearsHandler(ICatalogRepository<AcademicYear> years)
    : IRequestHandler<PageAcademicYearsQuery, PageFiltered<AcademicYearDto>>
{
    public Task<PageFiltered<AcademicYearDto>> Handle(PageAcademicYearsQuery query, CancellationToken ct) =>
        years.PageAsync(AcademicYearListing.Predicate, AcademicYearListing.Sort, AcademicYearListing.Tie,
            AcademicYearListing.Id, AcademicYearListing.Projection, CatalogPageValidation.Resolve(query.Page, query.PageSize), ct);
}

internal static class AcademicYearListing
{
    public static readonly Expression<Func<AcademicYear, bool>> Predicate = year => true;
    public static readonly Expression<Func<AcademicYear, string>> Sort = year => year.NameKey;
    public static readonly Expression<Func<AcademicYear, Guid>> Tie = year => year.Id;
    public static readonly Expression<Func<AcademicYear, Guid>> Id = year => year.Id;
    public static readonly Expression<Func<AcademicYear, AcademicYearDto>> Projection =
        year => new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);
}
