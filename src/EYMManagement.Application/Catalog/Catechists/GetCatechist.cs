using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetCatechistQuery(Guid Id) : IRequest<CatechistDto>;

internal sealed class GetCatechistHandler(ICatalogRepository<Catechist> catechists)
    : IRequestHandler<GetCatechistQuery, CatechistDto>
{
    private static readonly Expression<Func<Catechist, CatechistDto>> Projection = catechist => new CatechistDto(
        catechist.Id, catechist.SaintName, catechist.SurnameAndMiddleName, catechist.GivenName, catechist.DateOfBirth);

    public async Task<CatechistDto> Handle(GetCatechistQuery query, CancellationToken ct) =>
        await catechists.FirstOrDefaultAsync(catechist => catechist.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");
}
