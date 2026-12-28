using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListCatechistsQuery : IRequest<IReadOnlyList<CatechistDto>>;

public sealed record PageCatechistsQuery(
    int? Page,
    int? PageSize,
    string? Search = null,
    DateOnly? BornFrom = null,
    DateOnly? BornTo = null,
    CatechistSort? Sort = null) : IRequest<PageFiltered<CatechistDto>>;

internal sealed class PageCatechistsValidator : AbstractValidator<PageCatechistsQuery>
{
    public PageCatechistsValidator()
    {
        this.CatalogPage(x => x.Page, x => x.PageSize);
        RuleFor(x => x.BornFrom)
            .Must((query, from) => from is null || query.BornTo is null || from <= query.BornTo)
            .WithMessage("bornFrom must be on or before bornTo.");
    }
}

internal sealed class ListCatechistsHandler(ICatalogRepository<Catechist> catechists)
    : IRequestHandler<ListCatechistsQuery, IReadOnlyList<CatechistDto>>
{
    public Task<IReadOnlyList<CatechistDto>> Handle(ListCatechistsQuery query, CancellationToken ct) =>
        catechists.ListAsync(CatechistListing.Predicate, CatechistListing.Sort, CatechistListing.Tie,
            CatechistListing.Id, CatechistListing.Projection, ct);
}

internal sealed class PageCatechistsHandler(ICatalogRepository<Catechist> catechists)
    : IRequestHandler<PageCatechistsQuery, PageFiltered<CatechistDto>>
{
    public Task<PageFiltered<CatechistDto>> Handle(PageCatechistsQuery query, CancellationToken ct)
    {
        var page = CatalogPageValidation.Resolve(query.Page, query.PageSize);
        if (string.IsNullOrWhiteSpace(query.Search) &&
            query.BornFrom is null &&
            query.BornTo is null &&
            query.Sort is null)
        {
            return catechists.PageAsync(CatechistListing.Predicate, CatechistListing.Sort, CatechistListing.Tie,
                CatechistListing.Id, CatechistListing.Projection, page, ct);
        }

        return catechists.PageFilteredAsync<CatechistPageFilter, CatechistDto>(
            new CatechistPageFilter(query.Search, query.BornFrom, query.BornTo, query.Sort),
            page,
            ct);
    }
}

internal static class CatechistListing
{
    public static readonly Expression<Func<Catechist, bool>> Predicate = catechist => true;
    public static readonly Expression<Func<Catechist, string>> Sort = catechist => catechist.GivenName;
    public static readonly Expression<Func<Catechist, string>> Tie = catechist => catechist.SurnameAndMiddleName;
    public static readonly Expression<Func<Catechist, Guid>> Id = catechist => catechist.Id;
    public static readonly Expression<Func<Catechist, CatechistDto>> Projection = catechist => new CatechistDto(
        catechist.Id, catechist.SaintName, catechist.SurnameAndMiddleName, catechist.GivenName, catechist.DateOfBirth);
}
