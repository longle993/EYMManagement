using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetChildQuery(Guid Id) : IRequest<ChildDto>;

internal sealed class GetChildHandler(ICatalogRepository<Child> children) : IRequestHandler<GetChildQuery, ChildDto>
{
    private static readonly Expression<Func<Child, ChildDto>> Projection = child => new ChildDto(
        child.Id, child.SaintName, child.SurnameAndMiddleName, child.GivenName, child.DateOfBirth, child.ParentPhone);

    public async Task<ChildDto> Handle(GetChildQuery query, CancellationToken ct) =>
        await children.FirstOrDefaultAsync(child => child.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");
}
