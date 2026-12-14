using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListDivisionsQuery : IRequest<IReadOnlyList<DivisionDto>>;

public sealed record PageDivisionsQuery(int? Page, int? PageSize) : IRequest<PageFiltered<DivisionDto>>;

internal sealed class PageDivisionsValidator : AbstractValidator<PageDivisionsQuery>
{
    public PageDivisionsValidator() => this.CatalogPage(x => x.Page, x => x.PageSize);
}

internal sealed class ListDivisionsHandler(ICatalogRepository<Division> divisions)
    : IRequestHandler<ListDivisionsQuery, IReadOnlyList<DivisionDto>>
{
    public Task<IReadOnlyList<DivisionDto>> Handle(ListDivisionsQuery query, CancellationToken ct) =>
        divisions.ListAsync(DivisionListing.Predicate, DivisionListing.Sort, DivisionListing.Tie,
            DivisionListing.Id, DivisionListing.Projection, ct);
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
