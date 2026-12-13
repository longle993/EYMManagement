using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListCatechistsQuery : IRequest<IReadOnlyList<CatechistDto>>;

internal sealed class ListCatechistsHandler(ICatalogRepository<Catechist> catechists)
    : IRequestHandler<ListCatechistsQuery, IReadOnlyList<CatechistDto>>
{
    private static readonly Expression<Func<Catechist, CatechistDto>> Projection = catechist => new CatechistDto(
        catechist.Id, catechist.SaintName, catechist.SurnameAndMiddleName, catechist.GivenName, catechist.DateOfBirth);

    public Task<IReadOnlyList<CatechistDto>> Handle(ListCatechistsQuery query, CancellationToken ct) =>
        catechists.ListAsync(catechist => true, catechist => catechist.GivenName,
            catechist => catechist.SurnameAndMiddleName, catechist => catechist.Id, Projection, ct);
}
