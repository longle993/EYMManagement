using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetDivisionQuery(Guid Id) : IRequest<DivisionDto>;

internal sealed class GetDivisionHandler(ICatalogRepository<Division> divisions)
    : IRequestHandler<GetDivisionQuery, DivisionDto>
{
    private static readonly Expression<Func<Division, DivisionDto>> Projection =
        division => new DivisionDto(division.Id, division.Name);

    public async Task<DivisionDto> Handle(GetDivisionQuery query, CancellationToken ct) =>
        await divisions.FirstOrDefaultAsync(division => division.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");
}
