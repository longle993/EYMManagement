using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListChildrenQuery : IRequest<IReadOnlyList<ChildDto>>;

public sealed record PageChildrenQuery(int? Page, int? PageSize) : IRequest<PageFiltered<ChildDto>>;

internal sealed class PageChildrenValidator : AbstractValidator<PageChildrenQuery>
{
    public PageChildrenValidator() => this.CatalogPage(x => x.Page, x => x.PageSize);
}

internal sealed class ListChildrenHandler(ICatalogRepository<Child> children)
    : IRequestHandler<ListChildrenQuery, IReadOnlyList<ChildDto>>
{
    public Task<IReadOnlyList<ChildDto>> Handle(ListChildrenQuery query, CancellationToken ct) =>
        children.ListAsync(ChildListing.Predicate, ChildListing.Sort, ChildListing.Tie,
            ChildListing.Id, ChildListing.Projection, ct);
}

internal sealed class PageChildrenHandler(ICatalogRepository<Child> children)
    : IRequestHandler<PageChildrenQuery, PageFiltered<ChildDto>>
{
    public Task<PageFiltered<ChildDto>> Handle(PageChildrenQuery query, CancellationToken ct) =>
        children.PageAsync(ChildListing.Predicate, ChildListing.Sort, ChildListing.Tie, ChildListing.Id,
            ChildListing.Projection, CatalogPageValidation.Resolve(query.Page, query.PageSize), ct);
}

internal static class ChildListing
{
    public static readonly Expression<Func<Child, bool>> Predicate = child => true;
    public static readonly Expression<Func<Child, string>> Sort = child => child.GivenName;
    public static readonly Expression<Func<Child, string>> Tie = child => child.SurnameAndMiddleName;
    public static readonly Expression<Func<Child, Guid>> Id = child => child.Id;
    public static readonly Expression<Func<Child, ChildDto>> Projection = child => new ChildDto(
        child.Id, child.SaintName, child.SurnameAndMiddleName, child.GivenName, child.DateOfBirth, child.ParentPhone);
}
