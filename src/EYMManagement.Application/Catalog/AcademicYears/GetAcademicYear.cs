using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetAcademicYearQuery(Guid Id) : IRequest<AcademicYearDto>;

internal sealed class GetAcademicYearHandler(ICatalogRepository<AcademicYear> years)
    : IRequestHandler<GetAcademicYearQuery, AcademicYearDto>
{
    private static readonly Expression<Func<AcademicYear, AcademicYearDto>> Projection =
        year => new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);

    public async Task<AcademicYearDto> Handle(GetAcademicYearQuery query, CancellationToken ct) =>
        await years.FirstOrDefaultAsync(year => year.Id == query.Id, Projection, ct)
            ?? throw new CatalogException("resource_not_found");
}
