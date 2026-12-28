using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListChildrenQuery : IRequest<IReadOnlyList<ChildDto>>;

public sealed record PageChildrenQuery(
    int? Page,
    int? PageSize,
    string? Search = null,
    DateOnly? BornFrom = null,
    DateOnly? BornTo = null,
    ChildSort? Sort = null) : IRequest<PageFiltered<ChildDto>>;

internal sealed class PageChildrenValidator : AbstractValidator<PageChildrenQuery>
{
    public PageChildrenValidator()
    {
        this.CatalogPage(x => x.Page, x => x.PageSize);
        RuleFor(x => x.BornFrom)
            .Must((query, from) => from is null || query.BornTo is null || from <= query.BornTo)
            .WithMessage("bornFrom must be on or before bornTo.");
    }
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
    public Task<PageFiltered<ChildDto>> Handle(PageChildrenQuery query, CancellationToken ct)
    {
        var page = CatalogPageValidation.Resolve(query.Page, query.PageSize);
        if (string.IsNullOrWhiteSpace(query.Search) &&
            query.BornFrom is null &&
            query.BornTo is null &&
            query.Sort is null)
        {
            return children.PageAsync(ChildListing.Predicate, ChildListing.Sort, ChildListing.Tie, ChildListing.Id,
                ChildListing.Projection, page, ct);
        }

        return children.PageFilteredAsync<ChildPageFilter, ChildDto>(
            new ChildPageFilter(query.Search, query.BornFrom, query.BornTo, query.Sort),
            page,
            ct);
    }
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
