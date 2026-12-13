using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListChildrenQuery : IRequest<IReadOnlyList<ChildDto>>;

internal sealed class ListChildrenHandler(ICatalogRepository<Child> children)
    : IRequestHandler<ListChildrenQuery, IReadOnlyList<ChildDto>>
{
    private static readonly Expression<Func<Child, ChildDto>> Projection = child => new ChildDto(
        child.Id, child.SaintName, child.SurnameAndMiddleName, child.GivenName, child.DateOfBirth, child.ParentPhone);

    public Task<IReadOnlyList<ChildDto>> Handle(ListChildrenQuery query, CancellationToken ct) =>
        children.ListAsync(child => true, child => child.GivenName, child => child.SurnameAndMiddleName,
            child => child.Id, Projection, ct);
}
