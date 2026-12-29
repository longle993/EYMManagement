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

internal sealed class ListAcademicYearsHandler(
    ICatalogRepository<AcademicYear> years,
    IYearReadScope yearReadScope)
    : IRequestHandler<ListAcademicYearsQuery, IReadOnlyList<AcademicYearDto>>
{
    public async Task<IReadOnlyList<AcademicYearDto>> Handle(ListAcademicYearsQuery query, CancellationToken ct)
    {
        var scope = await yearReadScope.ResolveAsync(ct);
        return await years.ListAsync(AcademicYearListing.Predicate(scope), AcademicYearListing.Sort,
            AcademicYearListing.Tie, AcademicYearListing.Id, AcademicYearDto.Projection, ct);
    }
}

internal sealed class PageAcademicYearsHandler(
    ICatalogRepository<AcademicYear> years,
    IYearReadScope yearReadScope)
    : IRequestHandler<PageAcademicYearsQuery, PageFiltered<AcademicYearDto>>
{
    public async Task<PageFiltered<AcademicYearDto>> Handle(PageAcademicYearsQuery query, CancellationToken ct)
    {
        var page = CatalogPageValidation.Resolve(query.Page, query.PageSize);
        var scope = await yearReadScope.ResolveAsync(ct);
        return await years.PageAsync(AcademicYearListing.Predicate(scope), AcademicYearListing.Sort,
            AcademicYearListing.Tie, AcademicYearListing.Id, AcademicYearDto.Projection, page, ct);
    }
}

internal static class AcademicYearListing
{
    public static Expression<Func<AcademicYear, bool>> Predicate(YearReadDecision scope) => scope switch
    {
        YearReadDecision.AllYears => year => true,
        YearReadDecision.CurrentOnly current => year => year.Id == current.AcademicYearId,
        _ => year => false
    };

    public static readonly Expression<Func<AcademicYear, string>> Sort = year => year.NameKey;
    public static readonly Expression<Func<AcademicYear, Guid>> Tie = year => year.Id;
    public static readonly Expression<Func<AcademicYear, Guid>> Id = year => year.Id;
}
