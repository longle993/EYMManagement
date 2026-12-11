using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListDivisionsQuery : IRequest<IReadOnlyList<DivisionDto>>;

internal sealed class ListDivisionsHandler(ICatalogRepository<Division> divisions)
    : IRequestHandler<ListDivisionsQuery, IReadOnlyList<DivisionDto>>
{
    private static readonly Expression<Func<Division, DivisionDto>> Projection =
        division => new DivisionDto(division.Id, division.Name);

    public Task<IReadOnlyList<DivisionDto>> Handle(ListDivisionsQuery query, CancellationToken ct) =>
        divisions.ListAsync(division => true, division => division.NameKey, division => division.Id,
            division => division.Id, Projection, ct);
}
