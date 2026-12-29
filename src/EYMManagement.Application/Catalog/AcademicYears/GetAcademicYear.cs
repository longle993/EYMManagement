using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetAcademicYearQuery(Guid Id) : IRequest<AcademicYearDto>;

internal sealed class GetAcademicYearHandler(
    ICatalogRepository<AcademicYear> years,
    IYearReadScope yearReadScope)
    : IRequestHandler<GetAcademicYearQuery, AcademicYearDto>
{
    public async Task<AcademicYearDto> Handle(GetAcademicYearQuery query, CancellationToken ct)
    {
        var scope = await yearReadScope.ResolveAsync(ct);
        if (!scope.Allows(query.Id))
            throw new CatalogException("resource_not_found");

        return await years.FirstOrDefaultAsync(year => year.Id == query.Id, AcademicYearDto.Projection, ct)
            ?? throw new CatalogException("resource_not_found");
    }
}
